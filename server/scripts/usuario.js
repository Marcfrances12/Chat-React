// Herramienta de administración por consola (para el dueño del servidor).
//
//   node scripts/usuario.js "Marc" --superadmin     → convierte al usuario en superadmin
//   node scripts/usuario.js "Marc" --password       → pide una nueva contraseña (oculta) y la guarda cifrada
//   node scripts/usuario.js "Marc" --admin | --user → cambia el rol
//
// La contraseña nunca se pasa como argumento (quedaría en el historial de la terminal):
// se escribe a mano y no se muestra en pantalla.
import 'dotenv/config';
import readline from 'node:readline';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import User from '../src/models/User.js';

const [, , username, ...flags] = process.argv;
if (!username || !flags.length) {
  console.log('Uso: node scripts/usuario.js "<usuario>" [--superadmin | --admin | --user] [--password]');
  process.exit(1);
}

function askHidden(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (s) => rl.output.write(s.startsWith(question) ? question : s.includes('\n') ? '\n' : '');
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer);
    });
  });
}

await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/xat_intern');
const escaped = username.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const user = await User.findOne({ username: new RegExp(`^${escaped}$`, 'i') });
if (!user) {
  console.error(`No existe el usuario "${username}"`);
  process.exit(1);
}

const role = flags.find((f) => ['--superadmin', '--admin', '--user'].includes(f));
if (role) {
  user.role = role.slice(2);
  console.log(`Rol de ${user.username}: ${user.role}`);
}

if (flags.includes('--password')) {
  if (!process.stdin.isTTY) {
    console.error('Ejecuta este comando en una terminal para poder escribir la contraseña.');
    process.exit(1);
  }
  const pass = await askHidden(`Nueva contraseña para ${user.username}: `);
  const repeat = await askHidden('Repítela: ');
  if (pass !== repeat) {
    console.error('Las contraseñas no coinciden. No se ha cambiado nada.');
    process.exit(1);
  }
  if (pass.length < 6) {
    console.error('La contraseña debe tener al menos 6 caracteres. No se ha cambiado nada.');
    process.exit(1);
  }
  user.password = await bcrypt.hash(pass, 12);
  console.log('Contraseña actualizada (guardada cifrada con bcrypt).');
}

await user.save();
await mongoose.disconnect();
