import mongoose from 'mongoose';
import Message, { MESSAGE_POPULATE } from './models/Message.js';
import { isValidImagePath } from './uploads.js';
import User from './models/User.js';
import { userFromToken } from './middleware/auth.js';

let io = null;
// userId -> Set de socket ids (un usuario puede tener varias pestañas abiertas)
const online = new Map();

export const getOnlineIds = () => [...online.keys()];

export function broadcastUsersChanged() {
  io?.emit('users:changed');
}

export function disconnectUser(userId) {
  io?.in(userId).disconnectSockets(true);
}

// Marca como leídos los mensajes que "otherId" ha enviado a "meId"
// y avisa a ambos en tiempo real.
export async function markConversationRead(meId, otherId) {
  const unread = await Message.find({ from: otherId, to: meId, read: false }).select('_id');
  if (!unread.length) return [];
  const ids = unread.map((m) => m._id);
  const readAt = new Date();
  await Message.updateMany({ _id: { $in: ids } }, { read: true, readAt });
  io?.to(otherId).to(meId).emit('messages:read', {
    by: meId,
    with: otherId,
    ids: ids.map(String),
    readAt,
  });
  return ids;
}

export function setupSocket(ioInstance) {
  io = ioInstance;

  // Autenticación del socket con el mismo JWT de la API
  io.use(async (socket, next) => {
    const user = await userFromToken(socket.handshake.auth?.token);
    if (!user) return next(new Error('No autorizado'));
    socket.data.user = { id: user._id.toString(), username: user.username, role: user.role };
    next();
  });

  io.on('connection', (socket) => {
    const me = socket.data.user;
    socket.join(me.id);

    if (!online.has(me.id)) {
      online.set(me.id, new Set());
      socket.broadcast.emit('user:online', { id: me.id });
    }
    online.get(me.id).add(socket.id);
    socket.emit('users:online', getOnlineIds());

    socket.on('message:send', async ({ to = null, content, image = null, replyTo = null } = {}, ack = () => {}) => {
      try {
        const text = String(content || '').trim();
        if (image && !isValidImagePath(image)) return ack({ ok: false, error: 'Imagen no válida' });
        if (!text && !image) return ack({ ok: false, error: 'El mensaje está vacío' });
        if (text.length > 2000) return ack({ ok: false, error: 'Mensaje demasiado largo' });

        if (to) {
          if (!mongoose.isValidObjectId(to) || to === me.id) {
            return ack({ ok: false, error: 'Destinatario no válido' });
          }
          const recipient = await User.findById(to);
          if (!recipient || !recipient.active) {
            return ack({ ok: false, error: 'Destinatario no disponible' });
          }
        }

        // Solo se puede responder a un mensaje de la misma conversación
        if (replyTo) {
          if (!mongoose.isValidObjectId(replyTo)) return ack({ ok: false, error: 'Respuesta no válida' });
          const original = await Message.findById(replyTo).select('from to');
          const sameChat =
            original &&
            (to
              ? [original.from?.toString(), original.to?.toString()].sort().join() === [me.id, to].sort().join()
              : original.to === null);
          if (!sameChat) return ack({ ok: false, error: 'El mensaje al que respondes ya no existe' });
        }

        const msg = await Message.create({ from: me.id, to, content: text, image, replyTo });
        await msg.populate(MESSAGE_POPULATE);
        const payload = msg.toPublic();

        if (to) io.to(to).to(me.id).emit('message:new', payload);
        else io.emit('message:new', payload);

        ack({ ok: true, message: payload });
      } catch (err) {
        console.error(err);
        ack({ ok: false, error: 'No se ha podido enviar el mensaje' });
      }
    });

    socket.on('messages:read', async ({ from } = {}) => {
      if (!mongoose.isValidObjectId(from)) return;
      try {
        await markConversationRead(me.id, from);
      } catch (err) {
        console.error(err);
      }
    });

    socket.on('typing', ({ to = null, typing = false } = {}) => {
      const payload = { from: me.id, username: me.username, to, typing: !!typing };
      if (to) io.to(to).emit('typing', payload);
      else socket.broadcast.emit('typing', payload);
    });

    socket.on('disconnect', async () => {
      const sockets = online.get(me.id);
      if (!sockets) return;
      sockets.delete(socket.id);
      if (sockets.size === 0) {
        online.delete(me.id);
        const lastSeen = new Date();
        await User.findByIdAndUpdate(me.id, { lastSeen }).catch(() => {});
        io.emit('user:offline', { id: me.id, lastSeen });
      }
    });
  });
}
