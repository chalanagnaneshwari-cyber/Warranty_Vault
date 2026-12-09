import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import { AppError } from './errors.js';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
export const UPLOAD_DIR = path.resolve(currentDir, '../uploads');

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const ALLOWED_TYPES = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const storage = multer.diskStorage({
  destination: (_req, _file, callback) => callback(null, UPLOAD_DIR),
  filename: (_req, file, callback) => {
    const extension = ALLOWED_TYPES[file.mimetype] || '.jpg';
    callback(null, `${Date.now()}-${randomUUID()}${extension}`);
  },
});

export const upload = multer({
  storage,
  limits: { fileSize: 6 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (!ALLOWED_TYPES[file.mimetype]) {
      callback(new AppError(400, 'Only JPG, PNG or WebP images are allowed.'));
      return;
    }
    callback(null, true);
  },
});

/** Deletes an uploaded bill from disk. Safe against paths outside the upload folder. */
export async function removeUpload(billUrl) {
  if (typeof billUrl !== 'string' || !billUrl.startsWith('/uploads/')) return;
  const fileName = path.basename(billUrl);
  const filePath = path.join(UPLOAD_DIR, fileName);

  try {
    await fs.promises.unlink(filePath);
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.warn(`[uploads] could not delete ${fileName}: ${error.message}`);
    }
  }
}
