import { z } from 'zod';
import {
  AUSTRALIAN_COUNTRY,
  isValidAustralianPhone,
  isValidAustralianPostcode,
  isValidAustralianState,
} from '@sfp/shared-types';

const createUserZodSchema = z.object({
  body: z.object({
    name: z
      .string({ required_error: 'Name is required' })
      .trim()
      .min(1, 'Name is required')
      .max(120),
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
  name: z.string().trim().min(1, 'Name is required').max(120).optional(),
  email: z.string().trim().email().toLowerCase().optional(),
  image: z.string().optional(),
  phone: z
    .string()
    .trim()
    .refine(
      value => !value || isValidAustralianPhone(value),
      'Please enter a valid Australian phone number',
    )
    .optional(),
  shippingAddress: z
    .object({
      street: z.string().trim().max(200).optional(),
      city: z.string().trim().max(100).optional(),
      state: z
        .string()
        .trim()
        .transform(value => (value ? value.toUpperCase() : value))
        .refine(
          value => !value || isValidAustralianState(value),
          'Please select a valid Australian state or territory',
        )
        .optional(),
      zipCode: z
        .string()
        .trim()
        .refine(
          value => !value || isValidAustralianPostcode(value),
          'Australian postcode must be 4 digits (e.g. 2000)',
        )
        .optional(),
      country: z
        .string()
        .trim()
        .refine(
          value => !value || value === AUSTRALIAN_COUNTRY,
          'Only Australian addresses are supported',
        )
        .optional(),
    })
    .optional(),
});

const requestEmailChangeZodSchema = z.object({
  body: z.object({
    newEmail: z
      .string({ required_error: 'New email is required' })
      .trim()
      .email('Please enter a valid email address')
      .toLowerCase(),
  }),
});

const verifyEmailChangeZodSchema = z.object({
  body: z.object({
    newEmail: z
      .string({ required_error: 'New email is required' })
      .trim()
      .email('Please enter a valid email address')
      .toLowerCase(),
    oneTimeCode: z.coerce
      .number({ required_error: 'Verification OTP is required' })
      .int()
      .min(1000, 'Please enter the 4-digit OTP')
      .max(9999, 'Please enter the 4-digit OTP'),
  }),
});

export const UserValidation = {
  createUserZodSchema,
  updateUserZodSchema,
  requestEmailChangeZodSchema,
  verifyEmailChangeZodSchema,
};
