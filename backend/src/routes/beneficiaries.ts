import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import db from '../database';
import { authenticateToken, requireRole, AuthRequest } from '../middleware/auth';
import { createNotification } from '../services/notificationService';

const router = Router();

const POVERTY_STANDARDS: Record<string, number> = {
  'default': 3000,
  'rural': 2000,
  'urban': 4000
};

function checkPovertyStandard(incomeLevel: number, regionType: string = 'default'): boolean {
  const standard = POVERTY_STANDARDS[regionType] || POVERTY_STANDARDS.default;
  return incomeLevel <= standard;
}

function checkIdUniqueness(idNumber: string): boolean {
  const existing = db.prepare('SELECT id FROM beneficiaries WHERE id_number = ?').get(idNumber);
  return !existing;
}

router.get('/', authenticateToken, (req: AuthRequest, res) => {
  const { status, project_id } = req.query;
  let query = `
    SELECT b.*, u.name as user_name, u.email as user_email, p.title as project_title
    FROM beneficiaries b
    LEFT JOIN users u ON b.user_id = u.id
    LEFT JOIN projects p ON b.project_id = p.id
    WHERE 1=1
  `;
  const params: any[] = [];

  if (status) {
    query += ' AND b.status = ?';
    params.push(status);
  }
  if (project_id) {
    query += ' AND b.project_id = ?';
    params.push(project_id);
  }

  query += ' ORDER BY b.created_at DESC';

  const beneficiaries = db.prepare(query).all(...params);
  res.json({ beneficiaries });
});

router.get('/:id', authenticateToken, (req: AuthRequest, res) => {
  const beneficiary = db.prepare(`
    SELECT b.*, u.name as user_name, u.email as user_email, u.phone as user_phone, p.title as project_title
    FROM beneficiaries b
    LEFT JOIN users u ON b.user_id = u.id
    LEFT JOIN projects p ON b.project_id = p.id
    WHERE b.id = ?
  `).get(req.params.id);

  if (!beneficiary) {
    return res.status(404).json({ error: '受益人不存在' });
  }

  res.json({ beneficiary });
});

router.post('/', authenticateToken, requireRole('beneficiary', 'admin'), async (req: AuthRequest, res) => {
  const { 
    project_id, id_number, full_name, gender, age, address, 
    income_level, family_members, difficulty_proof_url, identity_proof_url 
  } = req.body;
  const userId = req.user!.id;

  if (!id_number || !full_name) {
    return res.status(400).json({ error: '请提供身份证号和姓名' });
  }

  if (!checkIdUniqueness(id_number)) {
    return res.status(400).json({ error: '该身份证号已申请过' });
  }

  const isPovertyMatch = checkPovertyStandard(income_level || 0);
  const isUnique = checkIdUniqueness(id_number);

  if (!isUnique) {
    return res.status(400).json({ error: '身份证号已存在' });
  }

  const beneficiaryId = uuidv4();

  db.prepare(`
    INSERT INTO beneficiaries (
      id, user_id, project_id, id_number, full_name, gender, age, address,
      income_level, family_members, difficulty_proof_url, identity_proof_url,
      poverty_standard_match, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    beneficiaryId, userId, project_id, id_number, full_name, gender, age, address,
    income_level, family_members, difficulty_proof_url, identity_proof_url,
    isPovertyMatch, isPovertyMatch ? 'pending' : 'rejected'
  );

  if (project_id) {
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(project_id) as any;
    if (project) {
      await createNotification(
        project.manager_id,
        'project',
        '新的受益人申请',
        `项目"${project.title}"收到新的受益人申请：${full_name}`,
        project_id
      );
    }
  }

  res.status(201).json({
    beneficiary_id: beneficiaryId,
    poverty_standard_match: isPovertyMatch,
    id_unique: isUnique
  });
});

router.put('/:id', authenticateToken, requireRole('project_manager', 'admin', 'finance'), async (req: AuthRequest, res) => {
  const { status, project_id } = req.body;
  const beneficiaryId = req.params.id;

  const beneficiary = db.prepare('SELECT * FROM beneficiaries WHERE id = ?').get(beneficiaryId) as any;

  if (!beneficiary) {
    return res.status(404).json({ error: '受益人不存在' });
  }

  db.prepare(`
    UPDATE beneficiaries SET status = COALESCE(?, status), project_id = COALESCE(?, project_id), updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(status, project_id, beneficiaryId);

  if (status === 'approved') {
    await createNotification(
      beneficiary.user_id,
      'project',
      '受益人申请已通过',
      '恭喜！您的受益人资格申请已通过审核。',
      beneficiaryId
    );
  } else if (status === 'rejected') {
    await createNotification(
      beneficiary.user_id,
      'project',
      '受益人申请未通过',
      '很抱歉，您的受益人资格申请未通过审核。',
      beneficiaryId
    );
  }

  res.json({ message: '受益人信息更新成功' });
});

router.get('/poverty-standard/check', authenticateToken, (req: AuthRequest, res) => {
  const { income_level, region_type } = req.query;
  const isMatch = checkPovertyStandard(Number(income_level), region_type as string);
  
  res.json({
    poverty_standard_match: isMatch,
    standard: POVERTY_STANDARDS[(region_type as string) || 'default']
  });
});

export default router;
