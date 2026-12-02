import { Router } from 'express';
import mongoose from 'mongoose';
import User from '../models/User.js';
import Message from '../models/Message.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { removeImage } from '../uploads.js';
import { getOnlineIds, disconnectUser, broadcastUsersChanged } from '../socket.js';

const router = Router();
router.use(requireAuth, requireAdmin);

// Reglas de permisos del panel:
// - A un superadmin no se le puede modificar ni eliminar desde el panel.
// - Solo un superadmin puede gestionar a otros administradores y cambiar roles.
function permissionError(actor, target, body = {}) {
  if (target.role === 'superadmin') return 'No se puede modificar a un superadministrador';
  const isSuper = actor.role === 'superadmin';
  if (target.role === 'admin' && !isSuper) return 'Solo un superadministrador puede gestionar a otros administradores';
  if (body.role !== undefined && !isSuper) return 'Solo un superadministrador puede cambiar roles';
  return null;
}

router.get('/stats', async (req, res) => {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [totalUsers, activeUsers, admins, totalMessages, generalMessages, privateMessages, last24h, unread] =
    await Promise.all([
      User.countDocuments(),
      User.countDocuments({ active: true }),
      User.countDocuments({ role: { $in: ['admin', 'superadmin'] } }),
      Message.countDocuments(),
      Message.countDocuments({ to: null }),
      Message.countDocuments({ to: { $ne: null } }),
      Message.countDocuments({ createdAt: { $gte: since } }),
      Message.countDocuments({ to: { $ne: null }, read: false }),
    ]);

  const topSenders = await Message.aggregate([
    { $group: { _id: '$from', count: { $sum: 1 } } },
    { $sort: { count: -1 } },
    { $limit: 5 },
    { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'user' } },
    { $unwind: '$user' },
    { $project: { _id: 0, id: '$_id', username: '$user.username', count: 1 } },
  ]);

  res.json({
    totalUsers,
    activeUsers,
    admins,
    onlineUsers: getOnlineIds().length,
    totalMessages,
    generalMessages,
    privateMessages,
    last24h,
    unread,
    topSenders,
  });
});

router.get('/users', async (req, res) => {
  const users = await User.find().sort({ createdAt: 1 });
  const counts = await Message.aggregate([{ $group: { _id: '$from', count: { $sum: 1 } } }]);
  const countMap = Object.fromEntries(counts.map((c) => [c._id.toString(), c.count]));
  const online = new Set(getOnlineIds());
  res.json({
    users: users.map((u) => ({
      ...u.toPublic(),
      online: online.has(u._id.toString()),
      messages: countMap[u._id.toString()] || 0,
    })),
  });
});

router.patch('/users/:id', async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) return res.status(400).json({ message: 'Usuario no válido' });
  if (id === req.user._id.toString()) {
    return res.status(400).json({ message: 'No puedes modificarte a ti mismo' });
  }
  const target = await User.findById(id);
  if (!target) return res.status(404).json({ message: 'Usuario no encontrado' });
  const denied = permissionError(req.user, target, req.body);
  if (denied) return res.status(403).json({ message: denied });

  const update = {};
  if (typeof req.body.active === 'boolean') update.active = req.body.active;
  if (['user', 'admin'].includes(req.body.role)) update.role = req.body.role;

  const user = await User.findByIdAndUpdate(id, update, { new: true });
  if (update.active === false) disconnectUser(id);
  broadcastUsersChanged();
  res.json({ user: user.toPublic() });
});

router.delete('/users/:id', async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) return res.status(400).json({ message: 'Usuario no válido' });
  if (id === req.user._id.toString()) {
    return res.status(400).json({ message: 'No puedes eliminarte a ti mismo' });
  }
  const target = await User.findById(id);
  if (!target) return res.status(404).json({ message: 'Usuario no encontrado' });
  const denied = permissionError(req.user, target);
  if (denied) return res.status(403).json({ message: denied });
  await target.deleteOne();
  const filter = { $or: [{ from: id }, { to: id }] };
  const withImages = await Message.find({ ...filter, image: { $ne: null } }).select('image');
  withImages.forEach((m) => removeImage(m.image));
  await Message.deleteMany(filter);
  disconnectUser(id);
  broadcastUsersChanged();
  res.json({ ok: true });
});

router.get('/messages', async (req, res) => {
  const msgs = await Message.find()
    .sort({ createdAt: -1 })
    .limit(50)
    .populate('from', 'username')
    .populate('to', 'username');
  res.json({
    messages: msgs.map((m) => ({
      id: m._id.toString(),
      from: m.from?.username || '(eliminado)',
      to: m.to ? m.to.username : null,
      content: m.content,
      image: m.image,
      read: m.read,
      createdAt: m.createdAt,
    })),
  });
});

router.delete('/messages/:id', async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) return res.status(400).json({ message: 'Mensaje no válido' });
  const msg = await Message.findByIdAndDelete(id);
  if (!msg) return res.status(404).json({ message: 'Mensaje no encontrado' });
  removeImage(msg.image);
  req.app.get('io').emit('message:deleted', { id });
  res.json({ ok: true });
});

export default router;
