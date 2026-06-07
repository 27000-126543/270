import { v4 as uuidv4 } from 'uuid';
import db from '../database';

export async function createNotification(
  userId: string,
  type: 'donation' | 'disbursement' | 'alert' | 'audit' | 'report' | 'project',
  title: string,
  content: string,
  relatedId?: string,
  voucherUrl?: string
) {
  const id = uuidv4();
  
  db.prepare(`
    INSERT INTO notifications (id, user_id, type, title, content, related_id, voucher_url)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, userId, type, title, content, relatedId, voucherUrl);

  return id;
}

export async function notifyMultipleUsers(
  userIds: string[],
  type: 'donation' | 'disbursement' | 'alert' | 'audit' | 'report' | 'project',
  title: string,
  content: string,
  relatedId?: string,
  voucherUrl?: string
) {
  const results = [];
  for (const userId of userIds) {
    const id = await createNotification(userId, type, title, content, relatedId, voucherUrl);
    results.push(id);
  }
  return results;
}

export function getUserNotifications(userId: string, limit: number = 20) {
  return db.prepare(`
    SELECT * FROM notifications 
    WHERE user_id = ? 
    ORDER BY created_at DESC 
    LIMIT ?
  `).all(userId, limit);
}

export function markNotificationAsRead(notificationId: string, userId: string) {
  return db.prepare(`
    UPDATE notifications SET is_read = 1 
    WHERE id = ? AND user_id = ?
  `).run(notificationId, userId);
}

export function markAllAsRead(userId: string) {
  return db.prepare(`
    UPDATE notifications SET is_read = 1 
    WHERE user_id = ?
  `).run(userId);
}

export function getUnreadCount(userId: string) {
  const result = db.prepare(`
    SELECT COUNT(*) as count FROM notifications 
    WHERE user_id = ? AND is_read = 0
  `).get(userId) as any;
  
  return result.count;
}
