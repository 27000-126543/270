import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import db from '../database';
import { generateToken, authenticateToken, AuthRequest } from '../middleware/auth';

const router = Router();

router.post('/login', (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: '请提供用户名和密码' });
  }

  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username) as any;

  if (!user) {
    return res.status(401).json({ error: '用户名或密码错误' });
  }

  const isValidPassword = bcrypt.compareSync(password, user.password);

  if (!isValidPassword) {
    return res.status(401).json({ error: '用户名或密码错误' });
  }

  const token = generateToken(user.id, user.username, user.role);

  res.json({
    token,
    user: {
      id: user.id,
      username: user.username,
      name: user.name,
      email: user.email,
      role: user.role,
      phone: user.phone,
      avatar: user.avatar
    }
  });
});

router.post('/register', (req, res) => {
  const { username, password, name, email, phone, role } = req.body;

  if (!username || !password || !name || !email || !role) {
    return res.status(400).json({ error: '请填写所有必填字段' });
  }

  const existingUser = db.prepare('SELECT id FROM users WHERE username = ? OR email = ?').get(username, email);

  if (existingUser) {
    return res.status(400).json({ error: '用户名或邮箱已存在' });
  }

  const hashedPassword = bcrypt.hashSync(password, 10);
  const id = uuidv4();

  db.prepare(`
    INSERT INTO users (id, username, password, name, email, phone, role)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, username, hashedPassword, name, email, phone, role);

  const token = generateToken(id, username, role);

  res.status(201).json({
    token,
    user: {
      id,
      username,
      name,
      email,
      role,
      phone
    }
  });
});

router.get('/me', authenticateToken, (req: AuthRequest, res) => {
  const user = db.prepare('SELECT id, username, name, email, role, phone, avatar FROM users WHERE id = ?').get(req.user!.id);
  res.json({ user });
});

router.put('/profile', authenticateToken, (req: AuthRequest, res) => {
  const { name, email, phone, avatar } = req.body;
  const userId = req.user!.id;

  db.prepare(`
    UPDATE users SET name = ?, email = ?, phone = ?, avatar = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(name, email, phone, avatar, userId);

  const user = db.prepare('SELECT id, username, name, email, role, phone, avatar FROM users WHERE id = ?').get(userId);
  res.json({ user });
});

export default router;
