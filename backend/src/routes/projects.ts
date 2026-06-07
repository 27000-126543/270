import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import db from '../database';
import { authenticateToken, requireRole, AuthRequest } from '../middleware/auth';
import { createNotification } from '../services/notificationService';

const router = Router();

function calculateBudgetSuggestion(category: string, region: string, targetAmount: number): number {
  const historicalData = db.prepare(`
    SELECT average_budget, success_rate, sample_count 
    FROM historical_project_data 
    WHERE category = ? AND region = ?
  `).get(category, region) as any;

  let adjustment = 1.0;
  
  if (historicalData && historicalData.sample_count > 5) {
    const avgBudget = historicalData.average_budget;
    const successRate = historicalData.success_rate || 0.5;
    
    if (targetAmount > avgBudget * 1.5) {
      adjustment = 0.85;
    } else if (targetAmount < avgBudget * 0.5) {
      adjustment = 1.15;
    }
    
    adjustment *= (0.7 + successRate * 0.6);
  }

  const regionalNeed = db.prepare(`
    SELECT demand_level, population_impact 
    FROM regional_needs 
    WHERE region = ? AND category = ?
  `).get(region, category) as any;

  if (regionalNeed) {
    adjustment += (regionalNeed.demand_level - 3) * 0.05;
  }

  return Math.round(targetAmount * adjustment * 100) / 100;
}

function calculateSustainabilityScore(category: string, region: string, targetAmount: number): number {
  let score = 50;

  const categories: Record<string, number> = {
    'education': 15,
    'healthcare': 12,
    'disaster_relief': 8,
    'poverty_alleviation': 10,
    'environment': 18,
    'community_development': 12
  };

  score += categories[category] || 10;

  const regionalNeed = db.prepare(`
    SELECT demand_level, population_impact 
    FROM regional_needs 
    WHERE region = ? AND category = ?
  `).get(region, category) as any;

  if (regionalNeed) {
    score += Math.min(regionalNeed.demand_level * 2, 15);
    score += Math.min(regionalNeed.population_impact / 1000, 10);
  }

  if (targetAmount < 100000) {
    score += 10;
  } else if (targetAmount > 1000000) {
    score -= 5;
  }

  return Math.min(Math.max(Math.round(score), 0), 100);
}

router.get('/', authenticateToken, async (req: AuthRequest, res) => {
  const { status, category, region, manager_id } = req.query;
  let query = 'SELECT p.*, u.name as manager_name FROM projects p LEFT JOIN users u ON p.manager_id = u.id WHERE 1=1';
  const params: any[] = [];

  if (status) {
    query += ' AND p.status = ?';
    params.push(status);
  }
  if (category) {
    query += ' AND p.category = ?';
    params.push(category);
  }
  if (region) {
    query += ' AND p.region = ?';
    params.push(region);
  }
  if (manager_id) {
    query += ' AND p.manager_id = ?';
    params.push(manager_id);
  }

  query += ' ORDER BY p.created_at DESC';

  const projects = db.prepare(query).all(...params);
  res.json({ projects });
});

router.get('/:id', authenticateToken, (req: AuthRequest, res) => {
  const project = db.prepare(`
    SELECT p.*, u.name as manager_name, u.email as manager_email
    FROM projects p 
    LEFT JOIN users u ON p.manager_id = u.id 
    WHERE p.id = ?
  `).get(req.params.id);

  if (!project) {
    return res.status(404).json({ error: '项目不存在' });
  }

  const milestones = db.prepare('SELECT * FROM project_milestones WHERE project_id = ? ORDER BY percentage').all(req.params.id);
  const photos = db.prepare(`
    SELECT pp.*, u.name as uploader_name 
    FROM project_photos pp 
    LEFT JOIN users u ON pp.uploaded_by = u.id 
    WHERE pp.project_id = ? 
    ORDER BY pp.created_at DESC
  `).all(req.params.id);

  res.json({ project, milestones, photos });
});

router.post('/', authenticateToken, requireRole('project_manager', 'admin'), (req: AuthRequest, res) => {
  const { title, description, category, region, target_amount, start_date, end_date, milestones } = req.body;
  const managerId = req.user!.id;

  if (!title || !description || !category || !region || !target_amount) {
    return res.status(400).json({ error: '请填写所有必填字段' });
  }

  const budgetSuggestion = calculateBudgetSuggestion(category, region, target_amount);
  const sustainabilityScore = calculateSustainabilityScore(category, region, target_amount);

  const projectId = uuidv4();

  db.prepare(`
    INSERT INTO projects (id, title, description, category, region, target_amount, budget_suggestion, sustainability_score, manager_id, start_date, end_date)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(projectId, title, description, category, region, target_amount, budgetSuggestion, sustainabilityScore, managerId, start_date, end_date);

  if (milestones && milestones.length > 0) {
    const milestoneStmt = db.prepare(`
      INSERT INTO project_milestones (id, project_id, title, description, percentage, amount, due_date)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    for (const milestone of milestones) {
      milestoneStmt.run(uuidv4(), projectId, milestone.title, milestone.description, milestone.percentage, milestone.amount, milestone.due_date);
    }
  }

  db.prepare(`
    INSERT INTO disbursement_rules (id, project_id, milestone_percentage, require_beneficiary_confirmation, require_execution_report, max_budget_deviation)
    VALUES (?, ?, 100, 1, 1, 10)
  `).run(uuidv4(), projectId);

  res.status(201).json({
    project_id: projectId,
    budget_suggestion: budgetSuggestion,
    sustainability_score: sustainabilityScore
  });
});

router.put('/:id', authenticateToken, requireRole('project_manager', 'admin'), (req: AuthRequest, res) => {
  const { title, description, category, region, target_amount, status, start_date, end_date, milestones } = req.body;
  const projectId = req.params.id;
  const userId = req.user!.id;
  const userRole = req.user!.role;

  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId) as any;

  if (!project) {
    return res.status(404).json({ error: '项目不存在' });
  }

  if (userRole !== 'admin' && project.manager_id !== userId) {
    return res.status(403).json({ error: '无权限修改此项目' });
  }

  let budgetSuggestion = project.budget_suggestion;
  let sustainabilityScore = project.sustainability_score;

  if (category || region || target_amount) {
    budgetSuggestion = calculateBudgetSuggestion(
      category || project.category,
      region || project.region,
      target_amount || project.target_amount
    );
    sustainabilityScore = calculateSustainabilityScore(
      category || project.category,
      region || project.region,
      target_amount || project.target_amount
    );
  }

  db.prepare(`
    UPDATE projects SET
      title = COALESCE(?, title),
      description = COALESCE(?, description),
      category = COALESCE(?, category),
      region = COALESCE(?, region),
      target_amount = COALESCE(?, target_amount),
      status = COALESCE(?, status),
      start_date = COALESCE(?, start_date),
      end_date = COALESCE(?, end_date),
      budget_suggestion = ?,
      sustainability_score = ?,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(title, description, category, region, target_amount, status, start_date, end_date, budgetSuggestion, sustainabilityScore, projectId);

  if (milestones) {
    db.prepare('DELETE FROM project_milestones WHERE project_id = ?').run(projectId);
    
    const milestoneStmt = db.prepare(`
      INSERT INTO project_milestones (id, project_id, title, description, percentage, amount, due_date, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const milestone of milestones) {
      milestoneStmt.run(
        uuidv4(), 
        projectId, 
        milestone.title, 
        milestone.description, 
        milestone.percentage, 
        milestone.amount, 
        milestone.due_date,
        milestone.status || 'pending'
      );
    }
  }

  res.json({ message: '项目更新成功', budget_suggestion: budgetSuggestion, sustainability_score: sustainabilityScore });
});

router.post('/:id/approve', authenticateToken, requireRole('admin', 'finance'), async (req: AuthRequest, res) => {
  const projectId = req.params.id;

  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId) as any;

  if (!project) {
    return res.status(404).json({ error: '项目不存在' });
  }

  db.prepare('UPDATE projects SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run('active', projectId);

  await createNotification(
    project.manager_id,
    'project',
    '项目已批准',
    `您的项目"${project.title}"已获批准，现在可以开始执行。`,
    projectId
  );

  res.json({ message: '项目已批准' });
});

router.post('/:id/reject', authenticateToken, requireRole('admin', 'finance'), async (req: AuthRequest, res) => {
  const projectId = req.params.id;
  const { reason } = req.body;

  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId) as any;

  if (!project) {
    return res.status(404).json({ error: '项目不存在' });
  }

  db.prepare('UPDATE projects SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run('rejected', projectId);

  await createNotification(
    project.manager_id,
    'project',
    '项目被拒绝',
    `您的项目"${project.title}"被拒绝。原因：${reason || '未提供'}`,
    projectId
  );

  res.json({ message: '项目已拒绝' });
});

router.get('/:id/fund-flow', authenticateToken, (req: AuthRequest, res) => {
  const records = db.prepare(`
    SELECT * FROM fund_flow_records 
    WHERE project_id = ? 
    ORDER BY transaction_date DESC
  `).all(req.params.id);

  res.json({ fund_flow: records });
});

router.post('/:id/progress', authenticateToken, requireRole('project_manager'), (req: AuthRequest, res) => {
  const { progress } = req.body;
  const projectId = req.params.id;
  const userId = req.user!.id;

  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId) as any;

  if (!project) {
    return res.status(404).json({ error: '项目不存在' });
  }

  if (project.manager_id !== userId) {
    return res.status(403).json({ error: '无权限修改此项目' });
  }

  db.prepare('UPDATE projects SET progress = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(progress, projectId);

  res.json({ message: '进度更新成功' });
});

export default router;
