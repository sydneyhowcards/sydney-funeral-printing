import { CartItem } from './cart.model';
import { ICartItem } from './cart.interface';
import ApiError from '../../../errors/ApiError';
import { StatusCodes } from 'http-status-codes';

const addToCart = async (payload: ICartItem) => {
  const result = await CartItem.create(payload);
  return result;
};

const getCartItems = async (userId: string) => {
  const result = await CartItem.find({ userId }).populate('designId').sort({ createdAt: -1 });
  return result;
};

const removeCartItem = async (id: string, userId: string) => {
  const item = await CartItem.findOne({ _id: id, userId });
  if (!item) {
    throw new ApiError(StatusCodes.NOT_FOUND, 'Cart item not found');
  }
  const result = await CartItem.findByIdAndDelete(id);
  return result;
};

const updateCartItemQuantity = async (id: string, userId: string, quantity: number) => {
  const item = await CartItem.findOne({ _id: id, userId });
  if (!item) {
    throw new ApiError(StatusCodes.NOT_FOUND, 'Cart item not found');
  }
  const result = await CartItem.findByIdAndUpdate(id, { quantity }, { new: true });
  return result;
};

export const CartService = {
  addToCart,
  getCartItems,
  removeCartItem,
  updateCartItemQuantity,
};
