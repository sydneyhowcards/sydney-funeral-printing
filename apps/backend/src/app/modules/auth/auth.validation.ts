import { z } from 'zod';

const createVerifyEmailZodSchema = z.object({
  body: z.object({
    email: z
      .string({ required_error: 'Email is required' })
      .trim()
      .email()
      .toLowerCase(),
    oneTimeCode: z.coerce
      .number({ required_error: 'One time code is required' })
      .int()
      .min(1000, 'Please enter the 4-digit OTP')
      .max(9999, 'Please enter the 4-digit OTP'),
  }),
});

const createLoginZodSchema = z.object({
  body: z.object({
    email: z
      .string({ required_error: 'Email is required' })
      .trim()
      .email()
      .toLowerCase(),
    password: z
      .string({ required_error: 'Password is required' })
      .min(1)
      .max(72),
    portal: z.enum(['admin', 'user']).optional(),
  }),
});

const createForgetPasswordZodSchema = z.object({
  body: z.object({
    email: z
      .string({ required_error: 'Email is required' })
      .trim()
      .email()
      .toLowerCase(),
  }),
});

const createResetPasswordZodSchema = z.object({
  body: z.object({
    newPassword: z
      .string({ required_error: 'Password is required' })
      .min(8)
      .max(72),
    confirmPassword: z.string({
      required_error: 'Confirm Password is required',
    }),
  }),
});

const createChangePasswordZodSchema = z.object({
  body: z.object({
    currentPassword: z
      .string({
        required_error: 'Current Password is required',
      })
      .min(1)
      .max(72),
    newPassword: z
      .string({ required_error: 'New Password is required' })
      .min(8)
      .max(72),
    confirmPassword: z.string({
      required_error: 'Confirm Password is required',
    }),
  }),
});

export const AuthValidation = {
  createVerifyEmailZodSchema,
  createForgetPasswordZodSchema,
  createLoginZodSchema,
  createResetPasswordZodSchema,
  createChangePasswordZodSchema,
  createResendVerifyEmailZodSchema: z.object({
    body: z.object({
      email: z
        .string({ required_error: 'Email is required' })
        .trim()
        .email()
        .toLowerCase(),
    }),
  }),
  createRefreshTokenZodSchema: z.object({
    body: z.object({
      refreshToken: z.string().min(1).optional(),
    }),
  }),
};
