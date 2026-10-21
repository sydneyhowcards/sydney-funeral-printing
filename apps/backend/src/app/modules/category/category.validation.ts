import { z } from 'zod';

const createCategoryZodSchema = z.object({
  body: z.object({
    id: z.string({ required_error: 'id is required' }),
    name: z.string({ required_error: 'Name is required' }),
    description: z.string().optional(),
    paperDescription: z.string().trim().max(500).optional(),
    longDescription: z.string().optional(),
    features: z.array(z.string()).optional(),
    specifications: z
      .object({
        title: z.string().optional(),
        details: z.string().optional(),
      })
      .optional(),
    image: z.string().optional(),
    images: z.array(z.string()).optional(),
    imageAlt: z.string().optional(),
    url: z.string().optional(),
    fields: z
      .array(
        z.object({
          id: z.string(),
          name: z.string(),
          key: z.string(),
          type: z.string(),
          values: z.array(z.string()),
          required: z.boolean().optional(),
        }),
      )
      .optional(),
    pricing: z.any().optional(),
    editorConfig: z
      .object({
        canvasWidth: z.number().optional(),
        canvasHeight: z.number().optional(),
        initialPageCount: z.number().optional(),
        canAddPages: z.boolean().optional(),
        canDeletePages: z.boolean().optional(),
        minPages: z.number().optional(),
      })
      .optional(),
    slug: z.string().optional(),
  }),
});

const updateCategoryZodSchema = z.object({
  body: z
    .object({
      name: z.string().optional(),
      description: z.string().optional(),
      paperDescription: z.string().trim().max(500).optional(),
      longDescription: z.string().optional(),
      features: z.array(z.string()).optional(),
      specifications: z
        .object({
          title: z.string().optional(),
          details: z.string().optional(),
        })
        .optional(),
      image: z.string().optional(),
      images: z.array(z.string()).optional(),
      imageAlt: z.string().optional(),
      url: z.string().optional(),
      fields: z
        .array(
          z.object({
            id: z.string().optional(),
            name: z.string().optional(),
            key: z.string().optional(),
            type: z.string().optional(),
            values: z.array(z.string()).optional(),
            required: z.boolean().optional(),
          }),
        )
        .optional(),
      pricing: z.any().optional(),
      editorConfig: z
        .object({
          canvasWidth: z.number().optional(),
          canvasHeight: z.number().optional(),
          initialPageCount: z.number().optional(),
          canAddPages: z.boolean().optional(),
          canDeletePages: z.boolean().optional(),
          minPages: z.number().optional(),
        })
        .optional(),
      slug: z.string().optional(),
    })
    .deepPartial(),
});

export const CategoryValidation = {
  createCategoryZodSchema,
  updateCategoryZodSchema,
};
