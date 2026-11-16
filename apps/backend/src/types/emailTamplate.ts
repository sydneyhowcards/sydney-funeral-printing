export type ICreateAccount = {
  name: string;
  email: string;
  otp: number;
};

export type IResetPassword = {
  email: string;
  otp: number;
};

export type IOrderConfirmationItem = {
  title: string;
  category?: string;
  quantity: number;
  price: number;
  pageCount?: number;
};

export type IOrderConfirmation = {
  orderNumber: string;
  customerName: string;
  email: string;
  items: IOrderConfirmationItem[];
  totalPrice: number;
  shippingAddress: {
    street: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
  };
};
