import { z } from 'zod';
import { USER_ROLES } from '@sfp/shared-types';

const adminRoleEnum = z.enum([
  USER_ROLES.SUPER_ADMIN,
  USER_ROLES.ADMIN,
  USER_ROLES.EDITOR,
]);

const createAdminZodSchema = z.object({
  body: z.object({
    name: z
      .string({ required_error: 'Name is required' })
      .trim()
      .min(1, 'Name is required')
      .max(120),
    email: z
      .string({ required_error: 'Email is required' })
      .trim()
      .email('Please provide a valid email')
      .toLowerCase(),
    password: z
      .string({ required_error: 'Password is required' })
      .min(8, 'Password must be at least 8 characters')
      .max(72, 'Password cannot exceed 72 bytes')
      .refine(
        value => Buffer.byteLength(value, 'utf8') <= 72,
        'Password exceeds 72 bytes',
      ),
    role: adminRoleEnum.default(USER_ROLES.ADMIN),
    status: z.enum(['active', 'inactive']).optional(),
  }),
});

const updateAdminZodSchema = z.object({
  params: z.object({
    id: z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid admin ID'),
  }),
  body: z.object({
    name: z.string().trim().min(1).max(120).optional(),
    email: z.string().trim().email().toLowerCase().optional(),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(72)
      .refine(
        value => Buffer.byteLength(value, 'utf8') <= 72,
        'Password exceeds 72 bytes',
      )
      .optional(),
    role: adminRoleEnum.optional(),
    status: z.enum(['active', 'inactive']).optional(),
    verified: z.boolean().optional(),
  }),
});

const deleteAdminZodSchema = z.object({
  params: z.object({
    id: z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid admin ID'),
  }),
});

export const AdminValidation = {
  createAdminZodSchema,
  updateAdminZodSchema,
  deleteAdminZodSchema,
};
