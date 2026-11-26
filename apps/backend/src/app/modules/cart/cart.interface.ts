import { Types } from 'mongoose';

export type ICartItem = {
  userId: Types.ObjectId;
  designId: Types.ObjectId; // References UserDesign
  quantity: number;
  price: number;
};
