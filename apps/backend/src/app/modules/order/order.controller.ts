import config from '../../../config';
import ApiError from '../../../errors/ApiError';
import { Request, Response } from 'express';
import catchAsync from '../../../shared/catchAsync';
import sendResponse from '../../../shared/sendResponse';
import { StatusCodes } from 'http-status-codes';
import { OrderService } from './order.service';

const createCheckoutSession = catchAsync(
  async (req: Request, res: Response) => {
    const userId = req.user.id;
    const {
      customerName,
      email,
      phone,
      shippingAddress,
      cartItemIds,
      originUrl,
      deliveryOption = 'pickup',
    } = req.body;

    const origin = new URL(originUrl);
    const serverOrigin = `${req.protocol}://${req.get('host')}`;
    if (
      originUrl !== origin.origin ||
      !['http:', 'https:'].includes(origin.protocol) ||
      (origin.origin !== serverOrigin &&
        !config.cors_origins.includes(origin.origin) &&
        !(
          !config.is_production &&
          /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin.origin)
        ))
    ) {
      throw new ApiError(400, 'Invalid checkout return origin');
    }
    const result = await OrderService.createCheckoutSession(
      userId,
      customerName,
      email,
      phone,
      shippingAddress,
      cartItemIds,
      originUrl,
      deliveryOption,
    );

    sendResponse(res, {
      statusCode: StatusCodes.OK,
      success: true,
      message: 'Stripe checkout session created successfully',
      data: result,
    });
  },
);

const handleWebhook = catchAsync(async (req: Request, res: Response) => {
  const sig = req.headers['stripe-signature'] as string;
  const rawBody = (req as Request & { rawBody: Buffer }).rawBody;

  const result = await OrderService.handleWebhook(sig, rawBody);

  res.status(StatusCodes.OK).json(result);
});

const verifySession = catchAsync(async (req: Request, res: Response) => {
  const { sessionId } = req.params;
  const result = await OrderService.verifyCheckoutSession(
    sessionId,
    req.user.id,
  );

  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: 'Stripe session verified successfully',
    data: result,
  });
});

const getMyOrders = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user.id;
  const result = await OrderService.getMyOrders(userId);

  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: 'My orders retrieved successfully',
    data: result,
  });
});

const getArtworkInProgress = catchAsync(
  async (_req: Request, res: Response) => {
    const result = await OrderService.getArtworkInProgress();
    sendResponse(res, {
      statusCode: StatusCodes.OK,
      success: true,
      message: 'Artwork in progress retrieved successfully',
      data: result,
    });
  },
);

const getAllOrders = catchAsync(async (req: Request, res: Response) => {
  const result = await OrderService.getAllOrders();

  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: 'All orders retrieved successfully',
    data: result,
  });
});

const updateOrderStatus = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { status } = req.body;
  const result = await OrderService.updateOrderStatus(id, status);

  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: 'Order status updated successfully',
    data: result,
  });
});

const togglePrintingStatus = catchAsync(async (req: Request, res: Response) => {
  const { orderId, designId } = req.params;
  const { printingStatus } = req.body;

  const result = await OrderService.togglePrintingStatus(
    orderId,
    designId,
    printingStatus,
  );

  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: 'Printing status updated successfully',
    data: result,
  });
});

const markArtworkDownloaded = catchAsync(
  async (req: Request, res: Response) => {
    const { orderId, designId } = req.params;
    const result = await OrderService.markArtworkDownloaded(orderId, designId);
    sendResponse(res, {
      statusCode: StatusCodes.OK,
      success: true,
      message: 'Artwork marked as downloaded',
      data: result,
    });
  },
);

const deleteOrder = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.params;
  const result = await OrderService.deleteOrder(id);

  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: 'Order deleted successfully',
    data: result,
  });
});

const refundOrder = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.params;
  const result = await OrderService.refundOrder(id);

  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: 'Order refunded successfully',
    data: result,
  });
});

const cancelSession = catchAsync(async (req: Request, res: Response) => {
  await OrderService.cancelCheckoutSession(req.params.sessionId, req.user.id);
  res.json({ success: true });
});

export const OrderController = {
  cancelSession,
  createCheckoutSession,
  verifySession,
  handleWebhook,
  getMyOrders,
  getAllOrders,
  getArtworkInProgress,
  updateOrderStatus,
  togglePrintingStatus,
  markArtworkDownloaded,
  deleteOrder,
  refundOrder,
};
