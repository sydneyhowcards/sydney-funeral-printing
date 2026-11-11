import { z } from 'zod';
import {
  AUSTRALIAN_COUNTRY,
  isValidAustralianPhone,
  isValidAustralianPostcode,
  isValidAustralianState,
} from '@sfp/shared-types';

const text = z.string().trim().min(1).max(200);
export const checkoutSchema = z.object({
  body: z.object({
    customerName: text,
    email: z.string().email(),
    phone: text.refine(
      isValidAustralianPhone,
      'Please enter a valid Australian phone number',
    ),
    shippingAddress: z.object({
      street: text,
      city: text,
      state: text
        .transform(value => value.toUpperCase())
        .refine(
          isValidAustralianState,
          'Please select a valid Australian state or territory',
        ),
      zipCode: text.refine(
        isValidAustralianPostcode,
        'Australian postcode must be 4 digits (e.g. 2000)',
      ),
      country: text.refine(
        value => value === AUSTRALIAN_COUNTRY,
        'Shipping is only available within Australia',
      ),
    }),
    cartItemIds: z
      .array(z.string().regex(/^[a-f0-9]{24}$/))
      .min(1)
      .max(50),
    originUrl: z.string().url(),
  }),
});
