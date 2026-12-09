import { Router } from 'express';
import { WebsiteContent } from './websiteContent.model';
export { WebsiteContent } from './websiteContent.model';
import { z } from 'zod';
import {
  DEFAULT_ARTWORK_CONTENT,
  DEFAULT_SITE_NOTICE,
  DEFAULT_TEXT_SUGGESTIONS,
  DEFAULT_POSTAGE_NOTICE,
  PostageNoticeContent,
  ROLE_GROUPS,
  ArtworkContent,
  SiteNoticeContent,
  TextSuggestionsContent,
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

export const siteNoticeSchema = z.object({
  enabled: z.boolean(),
  title: z.string().trim().min(1).max(200),
  message: z.string().trim().min(1).max(5000),
  supportEmail: z.string().trim().email().max(200),
  buttonLabel: z.string().trim().min(1).max(100),
});

export const textSuggestionsSchema = z.object({
  title: z.string().trim().min(1).max(300),
  introduction: z.string().trim().max(5000),
  sections: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(300),
        column: z.union([z.literal(1), z.literal(2), z.literal(3)]),
        options: z.array(text).min(1).max(30),
      }),
    )
    .min(1)
    .max(30),
});

const label = z.string().trim().min(1).max(100);
export const postageNoticeSchema = z.object({
  showAtCheckout: z.boolean(),
  showOnVisit: z.boolean(),
  title: z.string().trim().min(1).max(200),
  checkoutMessage: z.string().trim().min(1).max(5000),
  visitMessage: z.string().trim().min(1).max(5000),
  acceptLabel: label,
  pickupLabel: label,
  visitButtonLabel: label,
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

WebsiteContentRoutes.get(
  '/site-notice',
  catchAsync(async (_req, res) => {
    const document = await WebsiteContent.findOne({ key: 'site-notice' }).lean();
    res.set('Cache-Control', 'no-store').json({
      success: true,
      data: document?.content || DEFAULT_SITE_NOTICE,
    });
  }),
);

WebsiteContentRoutes.patch(
  '/site-notice',
  auth(...ROLE_GROUPS.administrators),
  validateRequest(z.object({ body: siteNoticeSchema })),
  catchAsync(async (req, res) => {
    const content: SiteNoticeContent = siteNoticeSchema.parse(req.body);
    await WebsiteContent.findOneAndUpdate(
      { key: 'site-notice' },
      { $set: { content } },
      { upsert: true, runValidators: true },
    );
    res.json({ success: true, data: content });
  }),
);

WebsiteContentRoutes.get(
  '/text-suggestions',
  catchAsync(async (_req, res) => {
    const document = await WebsiteContent.findOne({ key: 'text-suggestions' }).lean();
    res.set('Cache-Control', 'no-store').json({
      success: true,
      data: document?.content || DEFAULT_TEXT_SUGGESTIONS,
    });
  }),
);

WebsiteContentRoutes.patch(
  '/text-suggestions',
  auth(...ROLE_GROUPS.administrators),
  validateRequest(z.object({ body: textSuggestionsSchema })),
  catchAsync(async (req, res) => {
    const content: TextSuggestionsContent = textSuggestionsSchema.parse(req.body);
    await WebsiteContent.findOneAndUpdate(
      { key: 'text-suggestions' },
      { $set: { content } },
      { upsert: true, runValidators: true },
    );
    res.json({ success: true, data: content });
  }),
);

WebsiteContentRoutes.get(
  '/postage-notice',
  catchAsync(async (_req, res) => {
    const document = await WebsiteContent.findOne({ key: 'postage-notice' }).lean();
    res.set('Cache-Control', 'no-store').json({
      success: true,
      data: document?.content || DEFAULT_POSTAGE_NOTICE,
    });
  }),
);

WebsiteContentRoutes.patch(
  '/postage-notice',
  auth(...ROLE_GROUPS.administrators),
  validateRequest(z.object({ body: postageNoticeSchema })),
  catchAsync(async (req, res) => {
    const content: PostageNoticeContent = postageNoticeSchema.parse(req.body);
    await WebsiteContent.findOneAndUpdate(
      { key: 'postage-notice' },
      { $set: { content } },
      { upsert: true, runValidators: true },
    );
    res.json({ success: true, data: content });
  }),
);
