import { Schema, model } from 'mongoose';
import { ICartItem } from './cart.interface';

const cartItemSchema = new Schema<ICartItem>({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  designId: { type: Schema.Types.ObjectId, ref: 'UserDesign', required: true },
  quantity: { type: Number, required: true },
  price: { type: Number, required: true },
}, { timestamps: true });

export const CartItem = model<ICartItem>('CartItem', cartItemSchema);
