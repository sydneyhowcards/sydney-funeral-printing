import validateRequest from '../../middlewares/validateRequest';
import {
  artworkDownloadedSchema,
  checkoutSchema,
  orderIdParamSchema,
  sessionIdParamSchema,
  togglePrintingStatusSchema,
  updateOrderStatusSchema,
} from './order.validation';
import express from 'express';
import { OrderController } from './order.controller';
import auth from '../../middlewares/auth';
import { USER_ROLES } from '@sfp/shared-types';

const router = express.Router();

// Webhook is public and handles verification itself
router.post('/webhook', OrderController.handleWebhook);

router.post(
  '/create-checkout-session',
  auth(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN, USER_ROLES.USER),
  validateRequest(checkoutSchema),
  OrderController.createCheckoutSession,
);

router.get(
  '/verify-session/:sessionId',
  auth(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN, USER_ROLES.USER),
  validateRequest(sessionIdParamSchema),
  OrderController.verifySession,
);

router.post(
  '/cancel-session/:sessionId',
  auth(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN, USER_ROLES.USER),
  validateRequest(sessionIdParamSchema),
  OrderController.cancelSession,
);

router.get(
  '/my-orders',
  auth(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN, USER_ROLES.USER),
  OrderController.getMyOrders,
);

router.get(
  '/admin/all-orders',
  auth(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN),
  OrderController.getAllOrders,
);

router.get(
  '/admin/artwork-in-progress',
  auth(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN),
  OrderController.getArtworkInProgress,
);

router.patch(
  '/admin/:id/status',
  auth(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN),
  validateRequest(updateOrderStatusSchema),
  OrderController.updateOrderStatus,
);

router.patch(
  '/admin/:orderId/item/:designId/printing-status',
  auth(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN),
  validateRequest(togglePrintingStatusSchema),
  OrderController.togglePrintingStatus,
);

router.patch(
  '/admin/:orderId/item/:designId/artwork-downloaded',
  auth(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN),
  validateRequest(artworkDownloadedSchema),
  OrderController.markArtworkDownloaded,
);

router.delete(
  '/admin/:id',
  auth(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN),
  validateRequest(orderIdParamSchema),
  OrderController.deleteOrder,
);

router.post(
  '/admin/:id/refund',
  auth(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN),
  validateRequest(orderIdParamSchema),
  OrderController.refundOrder,
);

export const OrderRoutes = router;
