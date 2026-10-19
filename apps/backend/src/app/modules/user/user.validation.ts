import { z } from 'zod';

const createUserZodSchema = z.object({
  body: z.object({
    name: z.string({ required_error: 'Name is required' }),
    email: z
      .string({ required_error: 'Email is required' })
      .trim()
      .email()
      .toLowerCase(),
    password: z
      .string({ required_error: 'Password is required' })
      .min(8)
      .max(72)
      .refine(
        value => Buffer.byteLength(value, 'utf8') <= 72,
        'Password exceeds 72 bytes',
      ),
  }),
});

const updateUserZodSchema = z.object({
  name: z.string().optional(),
  email: z.string().trim().email().toLowerCase().optional(),
  image: z.string().optional(),
  phone: z.string().optional(),
  shippingAddress: z
    .object({
      street: z.string().optional(),
      city: z.string().optional(),
      state: z.string().optional(),
      zipCode: z.string().optional(),
      country: z.string().optional(),
    })
    .optional(),
});

export const UserValidation = {
  createUserZodSchema,
  updateUserZodSchema,
};
