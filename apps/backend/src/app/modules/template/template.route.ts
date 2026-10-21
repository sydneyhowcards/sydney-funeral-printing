import express from 'express';
import { ROLE_GROUPS } from '@sfp/shared-types';
import auth from '../../middlewares/auth';
import validateRequest from '../../middlewares/validateRequest';
import { TemplateController } from './template.controller';
import { TemplateValidation } from './template.validation';
import {
  copyTemplate,
  copyTemplateSchema,
  importPersonalDesign,
  listAdminTemplates,
  templateListQuery,
} from './template.admin';
import { UserDesign } from '../userDesign/userDesign.model';
import { auditTemplateCategories } from '../../../DB/adminMigration';
import catchAsync from '../../../shared/catchAsync';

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

router.get(
  '/manage',
  designerOnly,
  catchAsync(async (req, res) => {
    res
      .set('Cache-Control', 'no-store')
      .json({ success: true, data: await listAdminTemplates(req.query) });
  }),
);
router.get(
  '/personal-designs',
  auth(...ROLE_GROUPS.administrators),
  catchAsync(async (req, res) => {
    const { page, limit } = templateListQuery.parse(req.query);
    const filter = { userId: req.user.id, isOrderSnapshot: { $ne: true } };
    const [items, total] = await Promise.all([
      UserDesign.find(filter)
        .select('title category categoryId canvasSize thumbnailUrl')
        .sort({ createdAt: -1, _id: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      UserDesign.countDocuments(filter),
    ]);
    res
      .set('Cache-Control', 'no-store')
      .json({ success: true, data: { items, total, page, limit } });
  }),
);
router.post(
  '/personal-designs/:id/copy',
  auth(...ROLE_GROUPS.administrators),
  validateRequest(copyTemplateSchema),
  catchAsync(async (req, res) => {
    res.status(201).json({
      success: true,
      data: await importPersonalDesign(
        req.params.id,
        req.user.id,
        req.body.title,
        req.body.categoryId,
      ),
    });
  }),
);
router.get(
  '/category-audit',
  designerOnly,
  catchAsync(async (_req, res) => {
    res
      .set('Cache-Control', 'no-store')
      .json({ success: true, data: await auditTemplateCategories() });
  }),
);
router.post(
  '/:id/copy',
  designerOnly,
  validateRequest(copyTemplateSchema),
  catchAsync(async (req, res) => {
    const result = await copyTemplate(
      req.params.id,
      req.body.title,
      req.body.categoryId,
    );
    res.status(201).json({ success: true, data: result });
  }),
);

router.post(
  '/',
  designerOnly,
  validateRequest(TemplateValidation.createTemplateZodSchema),
  TemplateController.createTemplate,
);

const optionalAccount = (
  req: express.Request,
  res: express.Response,
  next: express.NextFunction,
) =>
  req.headers.authorization
    ? auth(...ROLE_GROUPS.accounts)(req, res, next)
    : next();
router.get('/:id', optionalAccount, TemplateController.getSingleTemplate);

router.patch(
  '/:id',
  designerOnly,
  validateRequest(TemplateValidation.updateTemplateZodSchema),
  TemplateController.updateTemplate,
);

router.delete('/:id', designerOnly, TemplateController.deleteTemplate);

router.get('/', optionalAccount, TemplateController.getAllTemplates);

export const TemplateRoutes = router;
