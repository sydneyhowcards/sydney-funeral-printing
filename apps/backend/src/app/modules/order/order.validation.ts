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
    deliveryOption: z.enum(['pickup', 'post']).default('pickup'),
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

const objectId = z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid order ID');

export const orderIdParamSchema = z.object({
  params: z.object({ id: objectId }),
});

export const sessionIdParamSchema = z.object({
  params: z.object({ sessionId: z.string().trim().min(1).max(200) }),
});

export const updateOrderStatusSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({
    status: z.enum([
      'Pending',
      'Processing',
      'Ready',
      'Dispatched',
      'Cancelled',
    ]),
  }),
});

export const togglePrintingStatusSchema = z.object({
  params: z.object({
    orderId: objectId,
    designId: objectId,
  }),
  body: z.object({
    printingStatus: z.enum(['Pending', 'Done']),
  }),
});

export const artworkDownloadedSchema = z.object({
  params: z.object({
    orderId: objectId,
    designId: objectId,
  }),
});
