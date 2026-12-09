import { Router } from 'express';
import { AppError } from '../errors.js';
import { requireAuth } from '../middleware/auth.js';
import { upload } from '../uploads.js';

const router = Router();

router.use(requireAuth);

// POST /api/uploads — multipart form-data with a single "bill" image field.
router.post('/', upload.single('bill'), (req, res, next) => {
  if (!req.file) {
    next(new AppError(400, 'No image was uploaded.'));
    return;
  }

  res.status(201).json({
    url: `/uploads/${req.file.filename}`,
    size: req.file.size,
    mimeType: req.file.mimetype,
  });
});

export default router;
