import { Types } from 'mongoose';

export interface ICartItem {
  userId: Types.ObjectId;
  designId: Types.ObjectId; // References UserDesign
  quantity: number;
  price: number;
}
