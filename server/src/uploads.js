import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Router } from 'express';
import multer from 'multer';
import { requireAuth } from './middleware/auth.js';

export const UPLOADS_DIR = fileURLToPath(new URL('../uploads', import.meta.url));
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

export const MAX_IMAGE_MB = 5;
// Solo formatos de imagen seguros (SVG no: puede contener scripts)
const TYPES = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/gif': '.gif', 'image/webp': '.webp' };
const IMAGE_PATH_RE = /^\/uploads\/[a-f0-9]{32}\.(jpg|png|gif|webp)$/;

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOADS_DIR,
    // Nombre aleatorio: no se usa nunca el nombre original del archivo
    filename: (req, file, cb) => cb(null, crypto.randomBytes(16).toString('hex') + TYPES[file.mimetype]),
  }),
  limits: { fileSize: MAX_IMAGE_MB * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    if (TYPES[file.mimetype]) cb(null, true);
    else cb(new multer.MulterError('LIMIT_UNEXPECTED_FILE', 'tipo'));
  },
});

// Comprueba que una ruta de imagen enviada por el cliente es una subida real nuestra
export function isValidImagePath(p) {
  return typeof p === 'string' && IMAGE_PATH_RE.test(p) && fs.existsSync(path.join(UPLOADS_DIR, path.basename(p)));
}

export function removeImage(p) {
  if (typeof p === 'string' && IMAGE_PATH_RE.test(p)) {
    fs.promises.unlink(path.join(UPLOADS_DIR, path.basename(p))).catch(() => {});
  }
}

const router = Router();

router.post('/', requireAuth, (req, res) => {
  upload.single('image')(req, res, (err) => {
    if (err) {
      const message =
        err.code === 'LIMIT_FILE_SIZE'
          ? `La imagen no puede superar ${MAX_IMAGE_MB} MB`
          : 'Solo se permiten imágenes JPG, PNG, GIF o WEBP';
      return res.status(400).json({ message });
    }
    if (!req.file) return res.status(400).json({ message: 'No se ha recibido ninguna imagen' });
    res.status(201).json({ url: `/uploads/${req.file.filename}` });
  });
});

export default router;
