import express from 'express';
import { ROLE_GROUPS } from '@sfp/shared-types';
import auth from '../../middlewares/auth';
import validateRequest from '../../middlewares/validateRequest';
import { TemplateController } from './template.controller';
import { TemplateValidation } from './template.validation';

const router = express.Router();

/**
 * Templates are authored by admins and read by the storefront.
 *
 * Mutations require a design-authoring role — this router previously had no auth() at all, so an
 * anonymous caller could create, rewrite or delete every design in the catalogue.
 * The two GETs stay public: /select-design and /editor fetch templates before
 * the customer has any reason to be signed in.
 */
const designerOnly = auth(...ROLE_GROUPS.designers);

router.post(
  '/',
  designerOnly,
  validateRequest(TemplateValidation.createTemplateZodSchema),
  TemplateController.createTemplate,
);

router.get('/:id', TemplateController.getSingleTemplate);

router.patch(
  '/:id',
  designerOnly,
  validateRequest(TemplateValidation.updateTemplateZodSchema),
  TemplateController.updateTemplate,
);

router.delete('/:id', designerOnly, TemplateController.deleteTemplate);

router.get('/', TemplateController.getAllTemplates);

export const TemplateRoutes = router;
