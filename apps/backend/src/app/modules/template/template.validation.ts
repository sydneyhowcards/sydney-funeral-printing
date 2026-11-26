import { z } from 'zod';

const TemplatePageValidationSchema = z.object({
  id: z.number(),
  name: z.string(),
  width: z.number(),
  height: z.number(),
  backgroundImage: z.string().nullable().optional(),
  hasContent: z.boolean().optional(),
  canvasData: z.any(),
});

const createTemplateZodSchema = z.object({
  body: z.object({
    id: z
      .string({
        required_error: 'Template ID is required',
      })
      .regex(/^[A-Za-z0-9_-]+$/),
    title: z
      .string({
        required_error: 'Title is required',
      })
      .trim()
      .min(1)
      .max(200),
    description: z.string().optional(),
    category: z.string({
      required_error: 'Category is required',
    }),
    categoryId: z.string().optional(),
    canvasSize: z.object({
      width: z.number(),
      height: z.number(),
    }),
    bleed: z.number(),
    finalSize: z.object({
      width: z.number(),
      height: z.number(),
    }),
    pages: z.array(TemplatePageValidationSchema),
    isPublic: z.boolean().optional(),
    version: z.string().optional(),
    thumbnailUrl: z.string().optional(),
  }),
});

const updateTemplateZodSchema = z.object({
  params: z.object({
    id: z.string().regex(/^[A-Za-z0-9_-]+$/, 'Invalid template ID'),
  }),
  body: z.object({
    title: z.string().trim().min(1).max(200).optional(),
    description: z.string().optional(),
    category: z.string().optional(),
    categoryId: z.string().optional(),
    canvasSize: z
      .object({
        width: z.number(),
        height: z.number(),
      })
      .optional(),
    bleed: z.number().optional(),
    finalSize: z
      .object({
        width: z.number(),
        height: z.number(),
      })
      .optional(),
    pages: z.array(TemplatePageValidationSchema).optional(),
    isPublic: z.boolean().optional(),
    version: z.string().optional(),
    thumbnailUrl: z.string().optional(),
  }),
});

export const TemplateValidation = {
  createTemplateZodSchema,
  updateTemplateZodSchema,
};
