import express from 'express';
import { CartController } from './cart.controller';
import auth from '../../middlewares/auth';
import validateRequest from '../../middlewares/validateRequest';
import { CartValidation } from './cart.validation';
import { USER_ROLES } from '@sfp/shared-types';

const router = express.Router();

router.post(
  '/',
  auth(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN, USER_ROLES.USER),
  validateRequest(CartValidation.addToCartZodSchema),
  CartController.addToCart,
);

router.get(
  '/',
  auth(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN, USER_ROLES.USER),
  CartController.getCartItems,
);

router.delete(
  '/:id',
  auth(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN, USER_ROLES.USER),
  validateRequest(CartValidation.cartItemParamZodSchema),
  CartController.removeCartItem,
);

router.patch(
  '/:id',
  auth(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN, USER_ROLES.USER),
  validateRequest(CartValidation.updateCartItemZodSchema),
  CartController.updateCartItemQuantity,
);

export const CartRoutes = router;
