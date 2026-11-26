import express from 'express';
import { randomUUID } from 'crypto';
import multer from 'multer';
import { StatusCodes } from 'http-status-codes';
import { cleanupFailedUploads } from '../../middlewares/cleanupUploads';
import path from 'path';
import fs from 'fs';
import { USER_ROLES } from '@sfp/shared-types';
import ApiError from '../../../errors/ApiError';
import auth from '../../middlewares/auth';
import { MediaController } from './media.controller';

const router = express.Router();

// Ensure uploads directory exists.
// In Docker this path is a named volume (see docker-compose.yml) so uploaded
// media survives redeploys; without it every release would wipe the gallery.
const uploadDir = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${Date.now()}-${randomUUID()}${ext}`);
  },
});

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'application/pdf',
]);

const ALLOWED_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
  '.pdf',
]);

const upload = multer({
  storage,
  limits: {
    files: 1,
    fields: 5,
    fileSize: 50 * 1024 * 1024, // 50MB limit (allows print-ready PDFs)
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_MIME_TYPES.has(file.mimetype) && ALLOWED_EXTENSIONS.has(ext)) {
      cb(null, true);
    } else {
      cb(
        new ApiError(
          StatusCodes.BAD_REQUEST,
          'Invalid file type. Only JPEG, PNG, WEBP, GIF, and PDF are allowed.',
        ),
      );
    }
  },
});

// Customers see their own uploads and explicitly shared library media.
// Ownerless legacy uploads stay admin-only until the ownership migration classifies them.
const anyAuthenticated = auth(
  USER_ROLES.SUPER_ADMIN,
  USER_ROLES.ADMIN,
  USER_ROLES.USER,
  USER_ROLES.EDITOR,
);

router.post(
  '/upload',
  anyAuthenticated,
  cleanupFailedUploads,
  upload.single('file'),
  MediaController.uploadMedia,
);

router.get('/', anyAuthenticated, MediaController.getAllMedia);

// Customers may delete their own uploads; admins can manage all media.
router.delete(
  '/:id',
  anyAuthenticated,
  MediaController.deleteMedia,
);

export const MediaRoutes = router;
