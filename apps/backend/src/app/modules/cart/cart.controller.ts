import { Request, Response } from 'express';
import catchAsync from '../../../shared/catchAsync';
import sendResponse from '../../../shared/sendResponse';
import { StatusCodes } from 'http-status-codes';
import { CartService } from './cart.service';

const addToCart = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user.id;
  const result = await CartService.addToCart({ ...req.body, userId });
  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: 'Added to cart successfully',
    data: result,
  });
});

const getCartItems = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user.id;
  const result = await CartService.getCartItems(userId);
  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: 'Cart retrieved successfully',
    data: result,
  });
});

const removeCartItem = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.params;
  const userId = req.user.id;
  const result = await CartService.removeCartItem(id, userId);
  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: 'Cart item removed successfully',
    data: result,
  });
});

const updateCartItemQuantity = catchAsync(
  async (req: Request, res: Response) => {
    const { id } = req.params;
    const { quantity } = req.body;
    const userId = req.user.id;
    const result = await CartService.updateCartItemQuantity(
      id,
      userId,
      quantity,
    );

    sendResponse(res, {
      statusCode: StatusCodes.OK,
      success: true,
      message: 'Cart item quantity updated successfully',
      data: result,
    });
  },
);

export const CartController = {
  addToCart,
  getCartItems,
  removeCartItem,
  updateCartItemQuantity,
};
