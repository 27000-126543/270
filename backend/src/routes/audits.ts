import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import db from '../database';
import { authenticateToken, requireRole, AuthRequest } from '../middleware/auth';
import { createNotification } from '../services/notificationService';

const router = Router();

const STANDARD_CHECKLIST = [
  { item: '项目资金使用是否符合预算', description: '核查各项支出是否在预算范围内' },
  { item: '采购流程是否规范', description: '检查采购单据、合同、审批流程' },
  { item: '受益人资格是否合规', description: '抽查受益人资料是否符合标准' },
  { item: '项目进度是否按计划执行', description: '对比实际进度与计划进度' },
  { item: '财务凭证是否完整', description: '检查发票、收据等原始凭证' },
  { item: '现场照片与报告是否一致', description: '比对现场照片与执行报告' },
  { item: '是否存在挪用资金情况', description: '核查资金流向与用途是否匹配' },
  { item: '项目文档是否齐全', description: '检查项目档案完整性' }
];

function selectRandomProjects(count: number = 3): string[] {
  const activeProjects = db.prepare(`
    SELECT id FROM projects 
    WHERE status IN ('active', 'approved')
    ORDER BY RANDOM() 
    LIMIT ?
  `).all(count) as any[];
  
  return activeProjects.map(p => p.id);
}

router.get('/', authenticateToken, (req: AuthRequest, res) => {
  const { status, auditor_id, project_id } = req.query;
  let query = `
    SELECT a.*, p.title as project_title, u.name as auditor_name
    FROM audits a
    LEFT JOIN projects p ON a.project_id = p.id
    LEFT JOIN users u ON a.auditor_id = u.id
    WHERE 1=1
  `;
  const params: any[] = [];

  if (status) {
    query += ' AND a.status = ?';
    params.push(status);
  }
  if (auditor_id) {
    query += ' AND a.auditor_id = ?';
    params.push(auditor_id);
  }
  if (project_id) {
    query += ' AND a.project_id = ?';
    params.push(project_id);
  }

  query += ' ORDER BY a.created_at DESC';

  const audits = db.prepare(query).all(...params);
  res.json({ audits });
});

router.get('/:id', authenticateToken, (req: AuthRequest, res) => {
  const audit = db.prepare(`
    SELECT a.*, p.title as project_title, p.risk_level as current_risk,
           u.name as auditor_name, u.email as auditor_email
    FROM audits a
    LEFT JOIN projects p ON a.project_id = p.id
    LEFT JOIN users u ON a.auditor_id = u.id
    WHERE a.id = ?
  `).get(req.params.id);

  if (!audit) {
    return res.status(404).json({ error: '审计不存在' });
  }

  const checklist = db.prepare('SELECT * FROM audit_checklist_items WHERE audit_id = ?').all(req.params.id);

  res.json({ audit, checklist });
});

router.post('/random-check', authenticateToken, requireRole('auditor', 'admin'), async (req: AuthRequest, res) => {
  const { count = 3 } = req.body;
  const auditorId = req.user!.id;

  const projectIds = selectRandomProjects(count);
  
  if (projectIds.length === 0) {
    return res.status(400).json({ error: '没有可审计的项目' });
  }

  const auditIds: string[] = [];

  for (const projectId of projectIds) {
    const auditId = uuidv4();
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId) as any;

    db.prepare(`
      INSERT INTO audits (id, project_id, auditor_id, type, status, risk_level_before)
      VALUES (?, ?, ?, 'random', 'pending', ?)
    `).run(auditId, projectId, auditorId, project.risk_level);

    const checklistStmt = db.prepare(`
      INSERT INTO audit_checklist_items (id, audit_id, item, description)
      VALUES (?, ?, ?, ?)
    `);

    for (const item of STANDARD_CHECKLIST) {
      checklistStmt.run(uuidv4(), auditId, item.item, item.description);
    }

    auditIds.push(auditId);

    await createNotification(
      project.manager_id,
      'audit',
      '项目被随机抽查',
      `您的项目"${project.title}"已被选中进行随机审计，请配合相关工作。`,
      projectId
    );
  }

  res.status(201).json({
    audit_ids: auditIds,
    message: `已创建${auditIds.length}个随机审计任务`
  });
});

router.post('/targeted', authenticateToken, requireRole('auditor', 'admin'), async (req: AuthRequest, res) => {
  const { project_id, reason } = req.body;
  const auditorId = req.user!.id;

  if (!project_id) {
    return res.status(400).json({ error: '请提供项目ID' });
  }

  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(project_id) as any;
  if (!project) {
    return res.status(404).json({ error: '项目不存在' });
  }

  const auditId = uuidv4();

  db.prepare(`
    INSERT INTO audits (id, project_id, auditor_id, type, status, risk_level_before)
    VALUES (?, ?, ?, 'targeted', 'pending', ?)
  `).run(auditId, project_id, auditorId, project.risk_level);

  const checklistStmt = db.prepare(`
    INSERT INTO audit_checklist_items (id, audit_id, item, description)
    VALUES (?, ?, ?, ?)
  `);

  for (const item of STANDARD_CHECKLIST) {
    checklistStmt.run(uuidv4(), auditId, item.item, item.description);
  }

  await createNotification(
    project.manager_id,
    'audit',
    '项目被定向审计',
    `您的项目"${project.title}"被选中进行定向审计。原因：${reason || '未提供'}`,
    project_id
  );

  res.status(201).json({ audit_id: auditId });
});

router.put('/:id', authenticateToken, requireRole('auditor', 'admin'), (req: AuthRequest, res) => {
  const { status, findings, recommendations, risk_level_after, checklist } = req.body;
  const auditId = req.params.id;
  const auditorId = req.user!.id;

  const audit = db.prepare('SELECT * FROM audits WHERE id = ?').get(auditId) as any;

  if (!audit) {
    return res.status(404).json({ error: '审计不存在' });
  }

  if (audit.auditor_id !== auditorId && req.user!.role !== 'admin') {
    return res.status(403).json({ error: '无权限修改此审计' });
  }

  const completedAt = status === 'completed' ? new Date().toISOString() : null;

  db.prepare(`
    UPDATE audits SET
      status = COALESCE(?, status),
      findings = COALESCE(?, findings),
      recommendations = COALESCE(?, recommendations),
      risk_level_after = COALESCE(?, risk_level_after),
      completed_at = COALESCE(?, completed_at),
      started_at = CASE WHEN ? = 'in_progress' AND started_at IS NULL THEN CURRENT_TIMESTAMP ELSE started_at END
    WHERE id = ?
  `).run(status, findings, recommendations, risk_level_after, completedAt, status, auditId);

  if (checklist && checklist.length > 0) {
    const checkItemStmt = db.prepare(`
      UPDATE audit_checklist_items SET status = ?, notes = ? WHERE id = ?
    `);

    for (const item of checklist) {
      checkItemStmt.run(item.status, item.notes, item.id);
    }
  }

  if (status === 'completed' && risk_level_after) {
    db.prepare('UPDATE projects SET risk_level = ? WHERE id = ?').run(risk_level_after, audit.project_id);
  }

  res.json({ message: '审计信息已更新' });
});

router.post('/:id/complete', authenticateToken, requireRole('auditor', 'admin'), async (req: AuthRequest, res) => {
  const { findings, recommendations, risk_level_after } = req.body;
  const auditId = req.params.id;

  const audit = db.prepare(`
    SELECT a.*, p.title as project_title, p.manager_id
    FROM audits a
    LEFT JOIN projects p ON a.project_id = p.id
    WHERE a.id = ?
  `).get(auditId) as any;

  if (!audit) {
    return res.status(404).json({ error: '审计不存在' });
  }

  db.prepare(`
    UPDATE audits SET
      status = 'completed',
      findings = ?,
      recommendations = ?,
      risk_level_after = ?,
      completed_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(findings, recommendations, risk_level_after, auditId);

  if (risk_level_after) {
    db.prepare('UPDATE projects SET risk_level = ? WHERE id = ?').run(risk_level_after, audit.project_id);
  }

  await createNotification(
    audit.manager_id,
    'audit',
    '审计已完成',
    `项目"${audit.project_title}"的审计已完成。风险等级：${audit.risk_level_before} → ${risk_level_after}`,
    auditId
  );

  const admins = db.prepare("SELECT id FROM users WHERE role = 'admin'").all() as any[];
  for (const admin of admins) {
    await createNotification(
      admin.id,
      'audit',
      '审计完成通知',
      `项目"${audit.project_title}"的审计已完成，请查看报告。`,
      auditId
    );
  }

  res.json({ message: '审计已完成' });
});

export default router;
