import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import db from '../database';
import { authenticateToken, requireRole, AuthRequest } from '../middleware/auth';
import { createNotification } from '../services/notificationService';

const router = Router();

function checkBudgetDeviation(projectId: string, requestedAmount: number): number {
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId) as any;
  if (!project) return 0;

  const milestones = db.prepare('SELECT SUM(amount) as total FROM project_milestones WHERE project_id = ?').get(projectId) as any;
  const budgetTotal = milestones?.total || project.target_amount;
  
  if (budgetTotal === 0) return 0;
  
  const deviation = ((requestedAmount - budgetTotal) / budgetTotal) * 100;
  return Math.round(deviation * 100) / 100;
}

router.get('/', authenticateToken, (req: AuthRequest, res) => {
  const { status, project_id } = req.query;
  let query = `
    SELECT d.*, p.title as project_title, b.full_name as beneficiary_name
    FROM disbursements d
    LEFT JOIN projects p ON d.project_id = p.id
    LEFT JOIN beneficiaries b ON d.beneficiary_id = b.id
    WHERE 1=1
  `;
  const params: any[] = [];

  if (status) {
    query += ' AND d.status = ?';
    params.push(status);
  }
  if (project_id) {
    query += ' AND d.project_id = ?';
    params.push(project_id);
  }

  query += ' ORDER BY d.created_at DESC';

  const disbursements = db.prepare(query).all(...params);
  res.json({ disbursements });
});

router.get('/:id', authenticateToken, (req: AuthRequest, res) => {
  const disbursement = db.prepare(`
    SELECT d.*, p.title as project_title, p.manager_id as project_manager_id,
           b.full_name as beneficiary_name, b.user_id as beneficiary_user_id,
           m.title as milestone_title
    FROM disbursements d
    LEFT JOIN projects p ON d.project_id = p.id
    LEFT JOIN beneficiaries b ON d.beneficiary_id = b.id
    LEFT JOIN project_milestones m ON d.milestone_id = m.id
    WHERE d.id = ?
  `).get(req.params.id);

  if (!disbursement) {
    return res.status(404).json({ error: '拨款记录不存在' });
  }

  res.json({ disbursement });
});

router.post('/', authenticateToken, requireRole('finance', 'admin'), async (req: AuthRequest, res) => {
  const { project_id, milestone_id, beneficiary_id, amount, execution_report_url } = req.body;

  if (!project_id || !amount) {
    return res.status(400).json({ error: '请提供项目ID和拨款金额' });
  }

  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(project_id) as any;
  if (!project) {
    return res.status(404).json({ error: '项目不存在' });
  }

  const budgetDeviation = checkBudgetDeviation(project_id, amount);
  const rules = db.prepare('SELECT * FROM disbursement_rules WHERE project_id = ?').get(project_id) as any;
  const maxDeviation = rules?.max_budget_deviation || 10;

  const isLocked = Math.abs(budgetDeviation) > maxDeviation;
  const status = isLocked ? 'locked' : 'pending';

  const disbursementId = uuidv4();

  db.prepare(`
    INSERT INTO disbursements (
      id, project_id, milestone_id, beneficiary_id, amount, budget_deviation,
      execution_report_url, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    disbursementId, project_id, milestone_id, beneficiary_id, amount, budgetDeviation,
    execution_report_url, status
  );

  if (isLocked) {
    await createNotification(
      project.manager_id,
      'alert',
      '预算偏差预警',
      `项目"${project.title}"申请拨款¥${amount.toLocaleString()}，预算偏差${budgetDeviation}%，超过阈值${maxDeviation}%，拨款已锁定。`,
      disbursementId
    );

    const financeUsers = db.prepare("SELECT id FROM users WHERE role = 'finance' OR role = 'admin'").all() as any[];
    for (const user of financeUsers) {
      await createNotification(
        user.id,
        'alert',
        '预算偏差预警',
        `项目"${project.title}"拨款申请预算偏差${budgetDeviation}%，超过阈值，需要人工审核。`,
        disbursementId
      );
    }
  } else {
    await createNotification(
      project.manager_id,
      'disbursement',
      '拨款申请已提交',
      `项目"${project.title}"拨款申请¥${amount.toLocaleString()}已提交，等待受益人确认。`,
      disbursementId
    );
  }

  res.status(201).json({
    disbursement_id: disbursementId,
    budget_deviation: budgetDeviation,
    is_locked: isLocked
  });
});

router.post('/:id/beneficiary-confirm', authenticateToken, requireRole('beneficiary', 'admin'), async (req: AuthRequest, res) => {
  const disbursementId = req.params.id;
  const userId = req.user!.id;

  const disbursement = db.prepare(`
    SELECT d.*, b.user_id as beneficiary_user_id, p.title as project_title, p.manager_id
    FROM disbursements d
    LEFT JOIN beneficiaries b ON d.beneficiary_id = b.id
    LEFT JOIN projects p ON d.project_id = p.id
    WHERE d.id = ?
  `).get(disbursementId) as any;

  if (!disbursement) {
    return res.status(404).json({ error: '拨款记录不存在' });
  }

  if (disbursement.beneficiary_user_id !== userId && req.user!.role !== 'admin') {
    return res.status(403).json({ error: '无权限确认此拨款' });
  }

  if (disbursement.status === 'locked') {
    return res.status(400).json({ error: '此拨款已被锁定，需要财务主管解锁' });
  }

  db.prepare(`
    UPDATE disbursements SET status = 'beneficiary_confirmed', beneficiary_confirmation_date = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(disbursementId);

  await createNotification(
    disbursement.manager_id,
    'disbursement',
    '受益人已确认拨款',
    `项目"${disbursement.project_title}"的拨款申请已获受益人确认，等待财务审批。`,
    disbursementId
  );

  const financeUsers = db.prepare("SELECT id FROM users WHERE role = 'finance' OR role = 'admin'").all() as any[];
  for (const user of financeUsers) {
    await createNotification(
      user.id,
      'disbursement',
      '拨款待审批',
      `项目"${disbursement.project_title}"的拨款申请已获受益人确认，待您审批。`,
      disbursementId
    );
  }

  res.json({ message: '受益人确认成功' });
});

router.post('/:id/approve', authenticateToken, requireRole('finance', 'admin'), async (req: AuthRequest, res) => {
  const disbursementId = req.params.id;

  const disbursement = db.prepare(`
    SELECT d.*, p.title as project_title, p.manager_id, b.user_id as beneficiary_user_id
    FROM disbursements d
    LEFT JOIN projects p ON d.project_id = p.id
    LEFT JOIN beneficiaries b ON d.beneficiary_id = b.id
    WHERE d.id = ?
  `).get(disbursementId) as any;

  if (!disbursement) {
    return res.status(404).json({ error: '拨款记录不存在' });
  }

  db.prepare(`
    UPDATE disbursements SET status = 'approved', approved_date = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(disbursementId);

  db.prepare(`
    INSERT INTO fund_flow_records (id, project_id, from_entity, to_entity, amount, description)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    uuidv4(),
    disbursement.project_id,
    '基金会账户',
    '受益人/执行方',
    disbursement.amount,
    `拨款 #${disbursementId.slice(0, 8)}`
  );

  await createNotification(
    disbursement.manager_id,
    'disbursement',
    '拨款已批准',
    `项目"${disbursement.project_title}"的¥${disbursement.amount.toLocaleString()}拨款已批准。`,
    disbursementId
  );

  if (disbursement.beneficiary_user_id) {
    await createNotification(
      disbursement.beneficiary_user_id,
      'disbursement',
      '拨款已到账',
      `您的项目拨款¥${disbursement.amount.toLocaleString()}已批准并发放。`,
      disbursementId
    );
  }

  res.json({ message: '拨款已批准' });
});

router.post('/:id/unlock', authenticateToken, requireRole('finance', 'admin'), async (req: AuthRequest, res) => {
  const disbursementId = req.params.id;

  const disbursement = db.prepare(`
    SELECT d.*, p.title as project_title, p.manager_id
    FROM disbursements d
    LEFT JOIN projects p ON d.project_id = p.id
    WHERE d.id = ?
  `).get(disbursementId) as any;

  if (!disbursement) {
    return res.status(404).json({ error: '拨款记录不存在' });
  }

  db.prepare(`
    UPDATE disbursements SET status = 'pending', updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(disbursementId);

  await createNotification(
    disbursement.manager_id,
    'disbursement',
    '拨款已解锁',
    `项目"${disbursement.project_title}"的拨款申请已解锁，可继续流程。`,
    disbursementId
  );

  res.json({ message: '拨款已解锁' });
});

router.get('/rules/:projectId', authenticateToken, (req: AuthRequest, res) => {
  const rules = db.prepare('SELECT * FROM disbursement_rules WHERE project_id = ?').get(req.params.projectId);
  res.json({ rules });
});

router.put('/rules/:projectId', authenticateToken, requireRole('finance', 'admin'), (req: AuthRequest, res) => {
  const { milestone_percentage, require_beneficiary_confirmation, require_execution_report, max_budget_deviation } = req.body;
  const projectId = req.params.projectId;

  const existing = db.prepare('SELECT id FROM disbursement_rules WHERE project_id = ?').get(projectId);

  if (existing) {
    db.prepare(`
      UPDATE disbursement_rules SET
        milestone_percentage = COALESCE(?, milestone_percentage),
        require_beneficiary_confirmation = COALESCE(?, require_beneficiary_confirmation),
        require_execution_report = COALESCE(?, require_execution_report),
        max_budget_deviation = COALESCE(?, max_budget_deviation)
      WHERE project_id = ?
    `).run(milestone_percentage, require_beneficiary_confirmation, require_execution_report, max_budget_deviation, projectId);
  } else {
    db.prepare(`
      INSERT INTO disbursement_rules (id, project_id, milestone_percentage, require_beneficiary_confirmation, require_execution_report, max_budget_deviation)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(uuidv4(), projectId, milestone_percentage || 100, require_beneficiary_confirmation ?? 1, require_execution_report ?? 1, max_budget_deviation || 10);
  }

  res.json({ message: '拨款规则已更新' });
});

export default router;
