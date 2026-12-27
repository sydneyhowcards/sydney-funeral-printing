import { Schema, model } from 'mongoose';
import { IOrder, IOrderItem, IShippingAddress } from './order.interface';

const ShippingAddressSchema = new Schema<IShippingAddress>(
  {
    street: { type: String, required: true },
    city: { type: String, required: true },
    state: { type: String, required: true },
    zipCode: { type: String, required: true },
    country: { type: String, required: true },
  },
  { _id: false },
);

const OrderItemSchema = new Schema<IOrderItem>(
  {
    sourceDesignId: { type: Schema.Types.ObjectId, ref: 'UserDesign' },
    designId: {
      type: Schema.Types.ObjectId,
      ref: 'UserDesign',
      required: true,
    },
    title: { type: String, required: true },
    category: { type: String, required: true },
    quantity: { type: Number, required: true },
    price: { type: Number, required: true },
    pageCount: { type: Number, required: false },
    printingStatus: {
      type: String,
      enum: ['Pending', 'Done'],
      default: 'Pending',
    },
    artworkDownloadedAt: { type: Date, required: false },
  },
  { _id: false },
);

const orderSchema = new Schema<IOrder>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    orderNumber: { type: String, required: true, unique: true },
    customerName: { type: String, required: true },
    email: { type: String, required: true },
    phone: { type: String, required: true },
    deliveryOption: {
      type: String,
      enum: ['pickup', 'post'],
      default: 'pickup',
    },
    shippingFee: {
      type: Number,
      default: 0,
    },
    shippingAddress: { type: ShippingAddressSchema, required: true },
    items: { type: [OrderItemSchema], required: true },
    totalPrice: { type: Number, required: true },
    paymentStatus: {
      type: String,
      enum: ['Pending', 'Paid', 'Failed', 'Refunded'],
      default: 'Pending',
    },
    status: {
      type: String,
      enum: [
        'Pending',
        'Processing',
        'Ready',
        'Dispatched',
        'Cancelled',
        'Refunded',
      ],
      default: 'Pending',
    },
    stripeSessionId: { type: String, required: false, index: true },
    stripePaymentIntentId: String,
    stripeRefundId: String,
    cartItemIds: [{ type: Schema.Types.ObjectId, ref: 'CartItem' }],
  },
  { timestamps: true },
);

export const Order = model<IOrder>('Order', orderSchema);
