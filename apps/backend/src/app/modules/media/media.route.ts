import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { USER_ROLES } from '@sfp/shared-types';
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

const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.svg', '.gif', '.pdf']);

const upload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_MIME_TYPES.has(file.mimetype) && ALLOWED_EXTENSIONS.has(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only JPEG, PNG, WEBP, SVG, GIF, and PDF are allowed.'));
    }
  },
});

/**
 * This router previously had no auth() at all, so an anonymous caller could
 * write unlimited 10 MB files to the server's disk and delete any media record.
 *
 * USER is included on upload and list because the customer-facing editor needs
 * both: ImageGalleryModal.tsx uploads personal photos and lists them back by
 * templateId. Restricting these to admins breaks /editor entirely. The fix here
 * is "authenticated" rather than "admin" — that closes the anonymous-write hole,
 * which was the actual vulnerability.
 */
const anyAuthenticated = auth(
  USER_ROLES.SUPER_ADMIN,
  USER_ROLES.ADMIN,
  USER_ROLES.USER
);

router.post(
  '/upload',
  anyAuthenticated,
  upload.single('file'),
  MediaController.uploadMedia
);

router.get('/', anyAuthenticated, MediaController.getAllMedia);

// Delete stays admin-only: Media has no owner field, so a USER-facing delete
// would let any signed-in customer remove another customer's (or the admin
// library's) media by id.
router.delete(
  '/:id',
  auth(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN),
  MediaController.deleteMedia
);

export const MediaRoutes = router;
