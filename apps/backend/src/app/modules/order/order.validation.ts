import { z } from 'zod';
const text = z.string().trim().min(1).max(200);
export const checkoutSchema = z.object({
  body: z.object({
    customerName: text,
    email: z.string().email(),
    phone: text,
    shippingAddress: z.object({
      street: text,
      city: text,
      state: text,
      zipCode: text,
      country: text,
    }),
    cartItemIds: z
      .array(z.string().regex(/^[a-f0-9]{24}$/))
      .min(1)
      .max(50),
    originUrl: z.string().url(),
  }),
});
