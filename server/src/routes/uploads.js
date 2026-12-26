import { Router } from 'express';
import { AppError } from '../errors.js';
import { requireAuth } from '../middleware/auth.js';
import { upload } from '../uploads.js';

const router = Router();

router.use(requireAuth);

// POST /api/uploads — multipart form-data with one image field.
// Accepts "bill" (existing) or "image" (profile photo / certificate scan).
router.post('/', (req, res, next) => {
  const handler = upload.fields([
    { name: 'bill', maxCount: 1 },
    { name: 'image', maxCount: 1 },
  ]);
  handler(req, res, (err) => {
    if (err) return next(err);
    const file = req.files?.bill?.[0] || req.files?.image?.[0];
    if (!file) return next(new AppError(400, 'No image was uploaded.'));
    res.status(201).json({
      url: `/uploads/${file.filename}`,
      size: file.size,
      mimeType: file.mimetype,
    });
  });
});

export default router;
