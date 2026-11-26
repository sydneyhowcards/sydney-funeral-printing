import express from 'express';
import { USER_ROLES } from '@sfp/shared-types';
import auth from '../../middlewares/auth';
import validateRequest from '../../middlewares/validateRequest';
import { SettingsController } from './settings.controller';
import { SettingsValidation } from './settings.validation';

const router = express.Router();

/**
 * Both routes are admin-only.
 *
 * This router previously had no auth() at all, so GET returned the raw Settings
 * document — including s3Config.secretAccessKey, r2Config.secretAccessKey and
 * imgbbConfig.apiKey — to any anonymous caller, and PATCH let anyone repoint
 * every upload at a bucket they controlled.
 *
 * GET is guarded as well as PATCH: even masked, the active provider and bucket
 * names are internal infrastructure detail with no public consumer.
 */
router.get(
  '/',
  auth(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN),
  SettingsController.getSettings
);

router.patch(
  '/',
  auth(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN),
  validateRequest(SettingsValidation.updateSettingsZodSchema),
  SettingsController.updateSettings
);

export const SettingsRoutes = router;
