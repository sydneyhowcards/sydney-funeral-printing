import { Types } from 'mongoose';

export type IOrderItem = {
  sourceDesignId?: Types.ObjectId;
  designId: Types.ObjectId;
  title: string;
  category: string;
  quantity: number;
  price: number;
  pageCount?: number;
  printingStatus: 'Pending' | 'Done';
};

export type IShippingAddress = {
  street: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
};

export type IOrder = {
  userId: Types.ObjectId;
  orderNumber: string;
  customerName: string;
  email: string;
  phone: string;
  deliveryOption?: 'pickup' | 'post';
  shippingFee?: number;
  shippingAddress: IShippingAddress;
  items: IOrderItem[];
  totalPrice: number;
  paymentStatus: 'Pending' | 'Paid' | 'Failed' | 'Refunded';
  status: 'Pending' | 'Processing' | 'Dispatched' | 'Cancelled' | 'Refunded';
  stripeSessionId?: string;
  stripePaymentIntentId?: string;
  stripeRefundId?: string;
  cartItemIds?: Types.ObjectId[];
  createdAt?: Date;
  updatedAt?: Date;
};
