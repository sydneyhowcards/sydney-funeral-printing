import express from 'express';
import multer from 'multer';
import { cleanupFailedUploads } from '../../middlewares/cleanupUploads';
import path from 'path';
import fs from 'fs';
import { USER_ROLES, ROLE_GROUPS } from '@sfp/shared-types';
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
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  },
});

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/svg+xml',
  'image/gif',
  'application/pdf',
]);

const ALLOWED_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.svg',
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
        new Error(
          'Invalid file type. Only JPEG, PNG, WEBP, SVG, GIF, and PDF are allowed.',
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

// Designers may delete their own library uploads; admins can manage all media.
router.delete(
  '/:id',
  auth(...ROLE_GROUPS.designers),
  MediaController.deleteMedia,
);

export const MediaRoutes = router;
