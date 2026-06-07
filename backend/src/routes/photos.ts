import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import path from 'path';
import fs from 'fs';
import multer from 'multer';
import db from '../database';
import { authenticateToken, requireRole, AuthRequest } from '../middleware/auth';

const router = Router();

const uploadDir = path.join(__dirname, '../../uploads/photos');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${uuidv4()}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }
});

router.get('/project/:projectId', authenticateToken, (req: AuthRequest, res) => {
  const photos = db.prepare(`
    SELECT pp.*, u.name as uploader_name
    FROM project_photos pp
    LEFT JOIN users u ON pp.uploaded_by = u.id
    WHERE pp.project_id = ?
    ORDER BY pp.created_at DESC
  `).all(req.params.projectId);

  res.json({ photos });
});

router.post('/project/:projectId', authenticateToken, requireRole('project_manager', 'admin'), upload.array('photos', 10), (req: AuthRequest, res) => {
  const projectId = req.params.projectId;
  const userId = req.user!.id;
  const { descriptions } = req.body;

  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
  if (!project) {
    return res.status(404).json({ error: '项目不存在' });
  }

  const files = req.files as Express.Multer.File[];
  const uploadedPhotos: string[] = [];

  const descArray = descriptions ? JSON.parse(descriptions) : [];

  files.forEach((file, index) => {
    const photoId = uuidv4();
    const url = `/uploads/photos/${file.filename}`;
    const description = descArray[index] || '';

    db.prepare(`
      INSERT INTO project_photos (id, project_id, url, description, uploaded_by)
      VALUES (?, ?, ?, ?, ?)
    `).run(photoId, projectId, url, description, userId);

    uploadedPhotos.push(photoId);
  });

  res.status(201).json({
    message: `成功上传${files.length}张照片`,
    photo_ids: uploadedPhotos
  });
});

router.delete('/:photoId', authenticateToken, requireRole('project_manager', 'admin'), (req: AuthRequest, res) => {
  const photoId = req.params.photoId;
  const userId = req.user!.id;
  const userRole = req.user!.role;

  const photo = db.prepare('SELECT * FROM project_photos WHERE id = ?').get(photoId) as any;

  if (!photo) {
    return res.status(404).json({ error: '照片不存在' });
  }

  if (userRole !== 'admin' && photo.uploaded_by !== userId) {
    return res.status(403).json({ error: '无权限删除此照片' });
  }

  const filePath = path.join(__dirname, '../..', photo.url);
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }

  db.prepare('DELETE FROM project_photos WHERE id = ?').run(photoId);

  res.json({ message: '照片已删除' });
});

export default router;
