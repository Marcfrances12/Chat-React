import { Router } from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { signToken, requireAuth } from '../middleware/auth.js';
import { broadcastUsersChanged } from '../socket.js';

const router = Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post('/register', async (req, res) => {
  try {
    const { username, email, password } = req.body || {};
    if (!username || !email || !password) {
      return res.status(400).json({ message: 'Debes rellenar todos los campos' });
    }
    if (username.trim().length < 3) {
      return res.status(400).json({ message: "El nombre de usuario debe tener al menos 3 caracteres" });
    }
    if (!EMAIL_RE.test(email)) {
      return res.status(400).json({ message: 'El correo no es válido' });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: 'La contraseña debe tener al menos 6 caracteres' });
    }
    const exists = await User.findOne({
      $or: [{ username: username.trim() }, { email: email.toLowerCase().trim() }],
    });
    if (exists) {
      return res.status(409).json({ message: "Este nombre de usuario o correo ya está registrado" });
    }

    // El primer usuario registrado se convierte en administrador.
    const isFirst = (await User.estimatedDocumentCount()) === 0;
    const user = await User.create({
      username: username.trim(),
      email,
      password: await bcrypt.hash(password, 10),
      role: isFirst ? 'admin' : 'user',
    });

    // Avisa a todos los conectados para que el nuevo usuario aparezca sin recargar
    broadcastUsersChanged();
    res.status(201).json({ token: signToken(user), user: user.toPublic() });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error en el registro' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ message: 'Debes indicar correo y contraseña' });
    }
    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ message: 'Credenciales incorrectas' });
    }
    if (!user.active) {
      return res.status(403).json({ message: 'Tu cuenta está desactivada' });
    }
    res.json({ token: signToken(user), user: user.toPublic() });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error al iniciar sesión' });
  }
});

// Cambiar la propia contraseña (pide la actual). Se guarda cifrada con bcrypt.
router.patch('/password', requireAuth, async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ message: 'Debes indicar la contraseña actual y la nueva' });
  }
  if (newPassword.length < 6) {
    return res.status(400).json({ message: 'La contraseña debe tener al menos 6 caracteres' });
  }
  const user = await User.findById(req.user._id).select('+password');
  if (!(await bcrypt.compare(currentPassword, user.password))) {
    return res.status(400).json({ message: 'La contraseña actual no es correcta' });
  }
  if (await bcrypt.compare(newPassword, user.password)) {
    return res.status(400).json({ message: 'La nueva contraseña debe ser distinta de la actual' });
  }
  user.password = await bcrypt.hash(newPassword, 12);
  await user.save();
  res.json({ ok: true });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user.toPublic() });
});

export default router;
