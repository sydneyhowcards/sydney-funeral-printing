import { z } from 'zod';

const page = z.object({
  id: z.number(),
  name: z.string().min(1),
  width: z.number().positive(),
  height: z.number().positive(),
  backgroundImage: z.string().nullable().default(null),
  hasContent: z.boolean().default(false),
  canvasData: z.record(z.unknown()),
});
const size = z.object({
  width: z.number().positive(),
  height: z.number().positive(),
});
export const designFields = z.object({
  title: z.string().trim().min(1).max(200),
  category: z.string().optional(),
  categoryId: z.string().optional(),
  canvasSize: size.optional(),
  finalSize: size.optional(),
  bleed: z.number().nonnegative().optional(),
  pages: z.array(page).max(100).optional(),
  pageCount: z.number().int().positive().optional(),
  thumbnailUrl: z.string().optional(),
  pdfUrl: z.string().optional(),
  pdfOriginalName: z.string().optional(),
  isPdfUpload: z.boolean().optional(),
  previewUrls: z.array(z.string()).optional(),
});
export const createDesignFields = designFields.extend({
  pages: z.array(page).max(100).optional().default([]),
  tempDesignId: z.string().max(150).optional(),
}).refine(
  data => (data.pages && data.pages.length > 0) || Boolean(data.pdfUrl || data.isPdfUpload),
  { message: 'A design must have either printable pages or an uploaded PDF file', path: ['pages'] },
);
