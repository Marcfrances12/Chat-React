import { Router } from 'express';
import User from '../models/User.js';
import Message from '../models/Message.js';
import { requireAuth } from '../middleware/auth.js';
import { getOnlineIds } from '../socket.js';

const router = Router();

// Lista de usuarios activos (menos yo) con estado en línea y mensajes no leídos.
router.get('/', requireAuth, async (req, res) => {
  const me = req.user._id;
  const users = await User.find({ _id: { $ne: me }, active: true }).sort({ username: 1 });

  const unread = await Message.aggregate([
    { $match: { to: me, read: false } },
    { $group: { _id: '$from', count: { $sum: 1 } } },
  ]);
  const unreadMap = Object.fromEntries(unread.map((u) => [u._id.toString(), u.count]));
  const online = new Set(getOnlineIds());

  res.json({
    users: users.map((u) => ({
      ...u.toPublic(),
      online: online.has(u._id.toString()),
      unread: unreadMap[u._id.toString()] || 0,
    })),
  });
});

export default router;
