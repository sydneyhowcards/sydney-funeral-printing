import { z } from 'zod';

const objectId = z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid identifier');

const addToCartZodSchema = z.object({
  body: z.object({
    designId: objectId,
    quantity: z.number().int().positive(),
  }),
});

const updateCartItemZodSchema = z.object({
  params: z.object({
    id: objectId,
  }),
  body: z.object({
    quantity: z.number().int().positive(),
  }),
});

const cartItemParamZodSchema = z.object({
  params: z.object({
    id: objectId,
  }),
});

export const CartValidation = {
  addToCartZodSchema,
  updateCartItemZodSchema,
  cartItemParamZodSchema,
};
