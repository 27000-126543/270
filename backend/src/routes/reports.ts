import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import db from '../database';
import { authenticateToken, requireRole, AuthRequest } from '../middleware/auth';
import { createNotification } from '../services/notificationService';

const router = Router();

function calculateBudgetExecutionRate(projectId: string): number {
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId) as any;
  if (!project || project.target_amount === 0) return 0;

  const disbursed = db.prepare(`
    SELECT COALESCE(SUM(amount), 0) as total 
    FROM disbursements 
    WHERE project_id = ? AND status IN ('approved', 'completed')
  `).get(projectId) as any;

  return Math.round((disbursed.total / project.target_amount) * 10000) / 100;
}

function calculateFundEfficiency(projectId: string): number {
  const milestones = db.prepare(`
    SELECT COUNT(*) as total, SUM(CASE WHEN status = 'completed' OR status = 'approved' THEN 1 ELSE 0 END) as completed
    FROM project_milestones 
    WHERE project_id = ?
  `).get(projectId) as any;

  if (!milestones || milestones.total === 0) return 70;

  const completionRate = (milestones.completed / milestones.total) * 100;
  
  const disbursements = db.prepare(`
    SELECT AVG(ABS(budget_deviation)) as avg_deviation 
    FROM disbursements 
    WHERE project_id = ? AND status IN ('approved', 'completed')
  `).get(projectId) as any;

  const avgDeviation = disbursements?.avg_deviation || 0;
  const deviationScore = Math.max(0, 100 - avgDeviation * 5);

  return Math.round((completionRate * 0.6 + deviationScore * 0.4) * 100) / 100;
}

function calculateBeneficiarySatisfaction(projectId: string): number {
  const beneficiaries = db.prepare(`
    SELECT COUNT(*) as total, 
           SUM(CASE WHEN status = 'active' OR status = 'completed' THEN 1 ELSE 0 END) as satisfied
    FROM beneficiaries 
    WHERE project_id = ?
  `).get(projectId) as any;

  if (!beneficiaries || beneficiaries.total === 0) return 75;

  return Math.round((beneficiaries.satisfied / beneficiaries.total) * 10000) / 100;
}

router.get('/monthly', authenticateToken, (req: AuthRequest, res) => {
  const { month, project_id } = req.query;
  let query = `
    SELECT mr.*, p.title as project_title
    FROM monthly_reports mr
    LEFT JOIN projects p ON mr.project_id = p.id
    WHERE 1=1
  `;
  const params: any[] = [];

  if (month) {
    query += ' AND mr.month = ?';
    params.push(month);
  }
  if (project_id) {
    query += ' AND mr.project_id = ?';
    params.push(project_id);
  }

  query += ' ORDER BY mr.generated_at DESC';

  const reports = db.prepare(query).all(...params);
  res.json({ reports });
});

router.get('/:projectId/metrics', authenticateToken, (req: AuthRequest, res) => {
  const projectId = req.params.projectId;

  const budgetExecutionRate = calculateBudgetExecutionRate(projectId);
  const fundEfficiency = calculateFundEfficiency(projectId);
  const beneficiarySatisfaction = calculateBeneficiarySatisfaction(projectId);

  res.json({
    budget_execution_rate: budgetExecutionRate,
    fund_efficiency_score: fundEfficiency,
    beneficiary_satisfaction: beneficiarySatisfaction
  });
});

router.post('/generate-monthly', authenticateToken, requireRole('admin', 'finance'), async (req: AuthRequest, res) => {
  const { month } = req.body;
  const targetMonth = month || new Date().toISOString().slice(0, 7);

  const activeProjects = db.prepare(`
    SELECT id, title FROM projects 
    WHERE status IN ('active', 'approved')
  `).all() as any[];

  const generatedReports: string[] = [];

  for (const project of activeProjects) {
    const budgetExecutionRate = calculateBudgetExecutionRate(project.id);
    const fundEfficiency = calculateFundEfficiency(project.id);
    const beneficiarySatisfaction = calculateBeneficiarySatisfaction(project.id);

    const existing = db.prepare('SELECT id FROM monthly_reports WHERE month = ? AND project_id = ?').get(targetMonth, project.id);

    if (existing) {
      db.prepare(`
        UPDATE monthly_reports SET
          budget_execution_rate = ?,
          fund_efficiency_score = ?,
          beneficiary_satisfaction = ?,
          generated_at = CURRENT_TIMESTAMP
        WHERE month = ? AND project_id = ?
      `).run(budgetExecutionRate, fundEfficiency, beneficiarySatisfaction, targetMonth, project.id);
    } else {
      db.prepare(`
        INSERT INTO monthly_reports (id, month, project_id, budget_execution_rate, fund_efficiency_score, beneficiary_satisfaction)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(uuidv4(), targetMonth, project.id, budgetExecutionRate, fundEfficiency, beneficiarySatisfaction);
    }

    generatedReports.push(project.id);

    const projectData = db.prepare('SELECT manager_id FROM projects WHERE id = ?').get(project.id) as any;
    if (projectData) {
      await createNotification(
        projectData.manager_id,
        'report',
        '月度报告已生成',
        `项目"${project.title}"的${targetMonth}月度报告已生成，请查看。`,
        project.id
      );
    }
  }

  const admins = db.prepare("SELECT id FROM users WHERE role = 'admin' OR role = 'finance'").all() as any[];
  for (const admin of admins) {
    await createNotification(
      admin.id,
      'report',
      '月度统计报表已生成',
      `${targetMonth}月度统计报表已生成，共${generatedReports.length}个项目。`,
      undefined
    );
  }

  res.json({
    message: `已生成${generatedReports.length}个项目的月度报告`,
    month: targetMonth,
    project_ids: generatedReports
  });
});

router.get('/comparison', authenticateToken, requireRole('admin', 'finance', 'auditor'), (req: AuthRequest, res) => {
  const { start_month, end_month } = req.query;

  let query = `
    SELECT mr.month, mr.project_id, p.title as project_title,
           mr.budget_execution_rate, mr.fund_efficiency_score, mr.beneficiary_satisfaction
    FROM monthly_reports mr
    LEFT JOIN projects p ON mr.project_id = p.id
    WHERE 1=1
  `;
  const params: any[] = [];

  if (start_month) {
    query += ' AND mr.month >= ?';
    params.push(start_month);
  }
  if (end_month) {
    query += ' AND mr.month <= ?';
    params.push(end_month);
  }

  query += ' ORDER BY mr.month DESC, mr.project_id';

  const reports = db.prepare(query).all(...params);

  const comparison: Record<string, any> = {};
  for (const report of reports as any[]) {
    if (!comparison[report.month]) {
      comparison[report.month] = [];
    }
    comparison[report.month].push(report);
  }

  res.json({ comparison });
});

export default router;
