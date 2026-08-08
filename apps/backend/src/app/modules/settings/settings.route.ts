import express from 'express';
import { SettingsController } from './settings.controller';

const router = express.Router();

router.get('/', SettingsController.getSettings);
router.patch('/', SettingsController.updateSettings);

export const SettingsRoutes = router;
