import mongoose from 'mongoose';

// Si "to" es null, el mensaje pertenece al canal general.
// Si "to" tiene valor, es un mensaje privado entre "from" y "to".
const messageSchema = new mongoose.Schema(
  {
    from: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    to: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    content: { type: String, trim: true, maxlength: 2000, default: '' },
    image: { type: String, default: null }, // ruta /uploads/<archivo>
    replyTo: { type: mongoose.Schema.Types.ObjectId, ref: 'Message', default: null },
    read: { type: Boolean, default: false },
    readAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// Un mensaje debe tener texto o imagen
messageSchema.pre('validate', function (next) {
  if (!this.content && !this.image) this.invalidate('content', 'El mensaje está vacío');
  next();
});

messageSchema.index({ from: 1, to: 1, createdAt: -1 });
messageSchema.index({ to: 1, read: 1 });

// Campos que hay que "populate" para devolver un mensaje completo
export const MESSAGE_POPULATE = [
  { path: 'from', select: 'username' },
  { path: 'replyTo', select: 'content image from', populate: { path: 'from', select: 'username' } },
];

const publicUser = (u) =>
  u && u.username ? { id: u._id.toString(), username: u.username } : { id: String(u), username: '(eliminado)' };

messageSchema.methods.toPublic = function () {
  const r = this.replyTo;
  return {
    id: this._id.toString(),
    from: publicUser(this.from),
    to: this.to ? this.to.toString() : null,
    content: this.content,
    image: this.image,
    replyTo:
      r && r.from
        ? { id: r._id.toString(), from: publicUser(r.from), content: r.content.slice(0, 200), image: !!r.image }
        : null,
    read: this.read,
    readAt: this.readAt,
    createdAt: this.createdAt,
  };
};

export default mongoose.model('Message', messageSchema);
