import { Router } from 'express';
import db from '../database';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { getUserNotifications, markNotificationAsRead, markAllAsRead, getUnreadCount } from '../services/notificationService';

const router = Router();

router.get('/', authenticateToken, (req: AuthRequest, res) => {
  const { limit = 20 } = req.query;
  const notifications = getUserNotifications(req.user!.id, Number(limit));
  res.json({ notifications });
});

router.get('/unread-count', authenticateToken, (req: AuthRequest, res) => {
  const count = getUnreadCount(req.user!.id);
  res.json({ unread_count: count });
});

router.put('/:id/read', authenticateToken, (req: AuthRequest, res) => {
  markNotificationAsRead(req.params.id, req.user!.id);
  res.json({ message: '已标记为已读' });
});

router.put('/read-all', authenticateToken, (req: AuthRequest, res) => {
  markAllAsRead(req.user!.id);
  res.json({ message: '已全部标记为已读' });
});

export default router;
