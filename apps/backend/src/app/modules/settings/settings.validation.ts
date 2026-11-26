import { z } from 'zod';

const updateSettingsZodSchema = z.object({
  body: z
    .object({
      activeStorageProvider: z
        .enum(['local', 'imgbb', 's3', 'r2'])
        .optional(),
      imgbbConfig: z
        .object({
          apiKey: z.string().max(500).optional(),
        })
        .strict()
        .optional(),
      s3Config: z
        .object({
          bucket: z.string().max(255).optional(),
          region: z.string().max(100).optional(),
          accessKeyId: z.string().max(255).optional(),
          secretAccessKey: z.string().max(500).optional(),
        })
        .strict()
        .optional(),
      r2Config: z
        .object({
          bucket: z.string().max(255).optional(),
          accountId: z.string().max(255).optional(),
          publicBaseUrl: z.string().max(500).optional(),
          accessKeyId: z.string().max(255).optional(),
          secretAccessKey: z.string().max(500).optional(),
        })
        .strict()
        .optional(),
    })
    .strict(),
});

export const SettingsValidation = {
  updateSettingsZodSchema,
};
