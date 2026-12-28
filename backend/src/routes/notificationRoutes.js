/**
 * Police Notifications API (Section 12).
 */
import { Router } from 'express';
import { store } from '../db/store.js';
import { requirePoliceAuth } from '../middleware/auth.js';
import { sendError } from '../middleware/security.js';

const router = Router();
router.use(...requirePoliceAuth);

router.get('/', (req, res) => {
  const unreadOnly = req.query.unreadOnly === 'true';
  const list = unreadOnly
    ? store.data.notifications.filter((n) => !n.read)
    : store.data.notifications;
  return res.json({
    total: list.length,
    unreadCount: store.data.notifications.filter((n) => !n.read).length,
    notifications: list.slice(0, 80),
  });
});

router.post('/:notificationId/read', (req, res) => {
  const n = store.data.notifications.find((x) => x.notificationId === req.params.notificationId);
  if (!n) return sendError(res, 404, 'Notification not found.', 'NOT_FOUND');
  n.read = true;
  n.readBy = req.user.username;
  n.readAt = new Date().toISOString();
  store.save();
  return res.json({ notification: n });
});

router.post('/read-all', (req, res) => {
  const now = new Date().toISOString();
  for (const n of store.data.notifications) {
    if (!n.read) {
      n.read = true;
      n.readBy = req.user.username;
      n.readAt = now;
    }
  }
  store.save();
  return res.json({ unreadCount: 0, updatedAt: now });
});

export default router;
