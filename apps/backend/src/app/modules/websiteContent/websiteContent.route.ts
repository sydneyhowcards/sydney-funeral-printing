import { Router } from 'express';
import { WebsiteContent } from './websiteContent.model';
export { WebsiteContent } from './websiteContent.model';
import { z } from 'zod';
import {
  DEFAULT_ARTWORK_CONTENT,
  ROLE_GROUPS,
  ArtworkContent,
} from '@sfp/shared-types';
import auth from '../../middlewares/auth';
import validateRequest from '../../middlewares/validateRequest';
import catchAsync from '../../../shared/catchAsync';

const text = z.string().trim().min(1).max(12000);
const imageUrl = z
  .string()
  .max(2000)
  .refine(
    value => /^\/(?!\/)/.test(value) || /^https:\/\//.test(value),
    'Use a relative image path or HTTPS URL',
  );
export const artworkContentSchema = z.object({
  title: text,
  introduction: z.array(text).min(1).max(10),
  sections: z
    .array(
      z.object({
        title: text,
        blocks: z
          .array(z.object({ text, example: z.boolean() }))
          .min(1)
          .max(40),
        imageUrl,
        imageAlt: text,
        imageCaption: text,
      }),
    )
    .length(2),
  specificationsTitle: text,
  specifications: text,
});
export const WebsiteContentRoutes = Router();
WebsiteContentRoutes.get(
  '/artwork',
  catchAsync(async (_req, res) => {
    const document = await WebsiteContent.findOne({ key: 'artwork' }).lean();
    res.set('Cache-Control', 'no-store').json({
      success: true,
      data: document?.content || DEFAULT_ARTWORK_CONTENT,
    });
  }),
);
WebsiteContentRoutes.patch(
  '/artwork',
  auth(...ROLE_GROUPS.administrators),
  validateRequest(z.object({ body: artworkContentSchema })),
  catchAsync(async (req, res) => {
    const content: ArtworkContent = artworkContentSchema.parse(req.body);
    await WebsiteContent.findOneAndUpdate(
      { key: 'artwork' },
      { $set: { content } },
      { upsert: true, runValidators: true },
    );
    res.json({ success: true, data: content });
  }),
);
