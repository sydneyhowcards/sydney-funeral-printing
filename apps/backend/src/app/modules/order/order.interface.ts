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
  /** When the print file was last downloaded; cleared if the artwork is changed afterwards. */
  artworkDownloadedAt?: Date;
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
  /** Pending: artwork to download. Processing: printing. Ready: labelled, waiting for pick-up or post. */
  status:
    | 'Pending'
    | 'Processing'
    | 'Ready'
    | 'Dispatched'
    | 'Cancelled'
    | 'Refunded';
  stripeSessionId?: string;
  stripePaymentIntentId?: string;
  stripeRefundId?: string;
  cartItemIds?: Types.ObjectId[];
  createdAt?: Date;
  updatedAt?: Date;
};
