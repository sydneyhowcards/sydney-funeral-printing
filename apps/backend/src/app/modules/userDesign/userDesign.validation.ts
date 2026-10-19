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
  pages: z.array(page).min(1).max(100).optional(),
  thumbnailUrl: z.string().optional(),
});
export const createDesignFields = designFields.extend({
  pages: z.array(page).min(1).max(100),
  tempDesignId: z.string().max(150).optional(),
});
