import { Router } from 'express';
import mongoose from 'mongoose';
import Message, { MESSAGE_POPULATE } from '../models/Message.js';
import { requireAuth } from '../middleware/auth.js';
import { markConversationRead } from '../socket.js';

const router = Router();
const LIMIT = 100;

// Historial del canal general
router.get('/general', requireAuth, async (req, res) => {
  const msgs = await Message.find({ to: null })
    .sort({ createdAt: -1 })
    .limit(LIMIT)
    .populate(MESSAGE_POPULATE);
  res.json({ messages: msgs.reverse().map((m) => m.toPublic()) });
});

// Historial privado con un usuario concreto
router.get('/private/:userId', requireAuth, async (req, res) => {
  const { userId } = req.params;
  if (!mongoose.isValidObjectId(userId)) {
    return res.status(400).json({ message: 'Usuario no válido' });
  }
  const me = req.user._id;
  const msgs = await Message.find({
    $or: [
      { from: me, to: userId },
      { from: userId, to: me },
    ],
  })
    .sort({ createdAt: -1 })
    .limit(LIMIT)
    .populate(MESSAGE_POPULATE);
  res.json({ messages: msgs.reverse().map((m) => m.toPublic()) });
});

// Marca como leídos los mensajes que me ha enviado un usuario
router.patch('/private/:userId/read', requireAuth, async (req, res) => {
  const { userId } = req.params;
  if (!mongoose.isValidObjectId(userId)) {
    return res.status(400).json({ message: 'Usuario no válido' });
  }
  const ids = await markConversationRead(req.user._id.toString(), userId);
  res.json({ updated: ids.length });
});

export default router;
