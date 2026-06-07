import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import db from '../database';
import { authenticateToken, requireRole, AuthRequest } from '../middleware/auth';
import { createNotification } from '../services/notificationService';

const router = Router();

function generateCertificate(donationId: string): string {
  return `/certificates/${donationId}.pdf`;
}

function allocateFundPlan(donationId: string, projectId: string, amount: number) {
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId) as any;
  if (!project) return;

  const milestones = db.prepare('SELECT * FROM project_milestones WHERE project_id = ? ORDER BY percentage').all(projectId) as any[];

  if (milestones.length > 0) {
    for (const milestone of milestones) {
      const allocatedAmount = (amount * milestone.percentage) / 100;
      db.prepare(`
        INSERT INTO fund_allocation_plans (id, donation_id, project_id, phase, amount, purpose)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(
        uuidv4(),
        donationId,
        projectId,
        milestone.title,
        allocatedAmount,
        `用于${milestone.title}阶段执行`
      );
    }
  } else {
    const phases = [
      { name: '启动阶段', percentage: 30, purpose: '项目启动与筹备' },
      { name: '执行阶段', percentage: 50, purpose: '项目核心执行' },
      { name: '收尾阶段', percentage: 20, purpose: '项目收尾与评估' }
    ];

    for (const phase of phases) {
      db.prepare(`
        INSERT INTO fund_allocation_plans (id, donation_id, project_id, phase, amount, purpose)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(
        uuidv4(),
        donationId,
        projectId,
        phase.name,
        (amount * phase.percentage) / 100,
        phase.purpose
      );
    }
  }
}

router.get('/', authenticateToken, (req: AuthRequest, res) => {
  const { donor_id, project_id } = req.query;
  let query = `
    SELECT d.*, u.name as donor_name, p.title as project_title 
    FROM donations d 
    LEFT JOIN users u ON d.donor_id = u.id 
    LEFT JOIN projects p ON d.project_id = p.id 
    WHERE 1=1
  `;
  const params: any[] = [];

  if (donor_id) {
    query += ' AND d.donor_id = ?';
    params.push(donor_id);
  }
  if (project_id) {
    query += ' AND d.project_id = ?';
    params.push(project_id);
  }

  query += ' ORDER BY d.created_at DESC';

  const donations = db.prepare(query).all(...params);
  res.json({ donations });
});

router.get('/:id', authenticateToken, (req: AuthRequest, res) => {
  const donation = db.prepare(`
    SELECT d.*, u.name as donor_name, u.email as donor_email, p.title as project_title
    FROM donations d
    LEFT JOIN users u ON d.donor_id = u.id
    LEFT JOIN projects p ON d.project_id = p.id
    WHERE d.id = ?
  `).get(req.params.id);

  if (!donation) {
    return res.status(404).json({ error: '捐赠记录不存在' });
  }

  const allocations = db.prepare(`
    SELECT * FROM fund_allocation_plans WHERE donation_id = ?
  `).all(req.params.id);

  res.json({ donation, allocations });
});

router.post('/', authenticateToken, requireRole('donor', 'admin'), async (req: AuthRequest, res) => {
  const { project_id, amount, payment_method } = req.body;
  const donorId = req.user!.id;

  if (!project_id || !amount) {
    return res.status(400).json({ error: '请提供项目ID和捐赠金额' });
  }

  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(project_id) as any;

  if (!project) {
    return res.status(404).json({ error: '项目不存在' });
  }

  const donationId = uuidv4();
  const certificateUrl = generateCertificate(donationId);

  db.prepare(`
    INSERT INTO donations (id, donor_id, project_id, amount, payment_method, certificate_url, status)
    VALUES (?, ?, ?, ?, ?, ?, 'completed')
  `).run(donationId, donorId, project_id, amount, payment_method, certificateUrl);

  const newAmount = project.current_amount + amount;
  db.prepare('UPDATE projects SET current_amount = ? WHERE id = ?').run(newAmount, project_id);

  allocateFundPlan(donationId, project_id, amount);

  db.prepare(`
    INSERT INTO fund_flow_records (id, project_id, from_entity, to_entity, amount, description)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(uuidv4(), project_id, '捐赠人', '基金会账户', amount, `捐赠 #${donationId.slice(0, 8)}`);

  await createNotification(
    donorId,
    'donation',
    '感谢您的捐赠',
    `您向"${project.title}"捐赠了¥${amount.toLocaleString()}，电子证书已生成。`,
    donationId,
    certificateUrl
  );

  await createNotification(
    project.manager_id,
    'donation',
    '收到新的捐赠',
    `项目"${project.title}"收到了¥${amount.toLocaleString()}的新捐赠。`,
    project_id
  );

  res.status(201).json({
    donation_id: donationId,
    certificate_url: certificateUrl
  });
});

router.get('/:id/certificate', authenticateToken, (req: AuthRequest, res) => {
  const donation = db.prepare(`
    SELECT d.*, u.name as donor_name, p.title as project_title
    FROM donations d
    LEFT JOIN users u ON d.donor_id = u.id
    LEFT JOIN projects p ON d.project_id = p.id
    WHERE d.id = ?
  `).get(req.params.id) as any;

  if (!donation) {
    return res.status(404).json({ error: '捐赠记录不存在' });
  }

  if (req.user!.role !== 'admin' && donation.donor_id !== req.user!.id) {
    return res.status(403).json({ error: '无权限查看此证书' });
  }

  res.json({
    certificate: {
      id: donation.id,
      donor_name: donation.donor_name,
      project_title: donation.project_title,
      amount: donation.amount,
      date: donation.created_at,
      certificate_number: `CERT-${donation.id.slice(0, 8).toUpperCase()}`
    }
  });
});

export default router;
