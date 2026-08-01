import express from 'express';
import validateRequest from '../../middlewares/validateRequest';
import { TemplateController } from './template.controller';
import { TemplateValidation } from './template.validation';

const router = express.Router();

router.post(
  '/',
  validateRequest(TemplateValidation.createTemplateZodSchema),
  TemplateController.createTemplate
);

router.get('/:id', TemplateController.getSingleTemplate);
router.patch(
  '/:id',
  validateRequest(TemplateValidation.updateTemplateZodSchema),
  TemplateController.updateTemplate
);
router.delete('/:id', TemplateController.deleteTemplate);

router.get('/', TemplateController.getAllTemplates);

export const TemplateRoutes = router;
