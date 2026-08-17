import Stripe from 'stripe';
import config from '../../../config';
import { CartItem } from '../cart/cart.model';
import { Order } from './order.model';
import { IOrder, IOrderItem, IShippingAddress } from './order.interface';
import ApiError from '../../../errors/ApiError';
import { StatusCodes } from 'http-status-codes';
import { Types } from 'mongoose';

const stripe = new Stripe(config.stripe_secret_key, {
  apiVersion: '2023-10-16' as any,
});

const createCheckoutSession = async (
  userId: string,
  customerName: string,
  email: string,
  phone: string,
  shippingAddress: IShippingAddress,
  cartItemIds: string[],
  originUrl: string
) => {
  // 1. Fetch Selected Cart Items
  const cartItems = await CartItem.find({
    _id: { $in: cartItemIds.map(id => new Types.ObjectId(id)) },
    userId: new Types.ObjectId(userId),
  }).populate('designId');

  if (!cartItems || cartItems.length === 0) {
    throw new ApiError(StatusCodes.BAD_REQUEST, 'No matching items found in your cart.');
  }

  // 2. Prepare Order Items and Total Price
  let totalPrice = 0;
  const orderItems: IOrderItem[] = [];
  const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = [];

  for (const cartItem of cartItems) {
    const design = cartItem.designId as any;
    if (!design) continue;

    const itemTotalPrice = cartItem.price * cartItem.quantity;
    totalPrice += itemTotalPrice;

    orderItems.push({
      designId: design._id,
      title: design.title || 'Custom Design',
      category: design.category || 'Custom Design',
      quantity: cartItem.quantity,
      price: cartItem.price,
      printingStatus: 'Pending',
    });

    lineItems.push({
      price_data: {
        currency: 'aud',
        product_data: {
          name: design.title || 'Custom Design',
          description: design.category || 'Custom Design',
        },
        unit_amount: Math.round(cartItem.price * 100), // Stripe expects cents
      },
      quantity: cartItem.quantity,
    });
  }

  // 3. Generate sequential-like order number
  const randNum = Math.floor(100000 + Math.random() * 900000);
  const orderNumber = `SFP-${randNum}`;

  // 4. Create Stripe Checkout Session
  const session = await stripe.checkout.sessions.create({
    payment_method_types: ['card'],
    line_items: lineItems,
    mode: 'payment',
    success_url: `${originUrl}/checkout?session_id={CHECKOUT_SESSION_ID}&success=true`,
    cancel_url: `${originUrl}/checkout?success=false`,
    customer_email: email,
    metadata: {
      userId,
      orderNumber,
      cartItemIds: cartItemIds.join(','),
    },
  });

  // 5. Create Pending Order in Database
  await Order.create({
    userId: new Types.ObjectId(userId),
    orderNumber,
    customerName,
    email,
    phone,
    shippingAddress,
    items: orderItems,
    totalPrice,
    paymentStatus: 'Pending',
    status: 'Pending',
    stripeSessionId: session.id,
  });

  return session.url;
};

const handleWebhook = async (sig: string, rawBody: Buffer) => {
  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(rawBody, sig, config.stripe_webhook_secret);
  } catch (err: any) {
    console.error('Webhook signature verification failed:', err.message);
    throw new ApiError(StatusCodes.BAD_REQUEST, `Webhook Error: ${err.message}`);
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object as Stripe.Checkout.Session;
    const stripeSessionId = session.id;

    // Retrieve order and update status
    const order = await Order.findOne({ stripeSessionId });
    if (order) {
      order.paymentStatus = 'Paid';
      order.status = 'Processing';
      await order.save();

      // Clear checked-out items from cart
      const cartItemIdsStr = session.metadata?.cartItemIds;
      if (cartItemIdsStr) {
        const cartItemIds = cartItemIdsStr.split(',').map(id => new Types.ObjectId(id));
        await CartItem.deleteMany({ _id: { $in: cartItemIds } });
      }
    }
  }

  return { received: true };
};

const getMyOrders = async (userId: string) => {
  return await Order.find({ userId: new Types.ObjectId(userId) }).sort({ createdAt: -1 });
};

const getAllOrders = async () => {
  return await Order.find({}).sort({ createdAt: -1 });
};

const updateOrderStatus = async (orderId: string, status: string) => {
  const order = await Order.findById(orderId);
  if (!order) {
    throw new ApiError(StatusCodes.NOT_FOUND, 'Order not found');
  }
  order.status = status as any;
  await order.save();
  return order;
};

const togglePrintingStatus = async (orderId: string, designId: string, status: 'Pending' | 'Done') => {
  const order = await Order.findById(orderId);
  if (!order) {
    throw new ApiError(StatusCodes.NOT_FOUND, 'Order not found');
  }

  const item = order.items.find(i => i.designId.toString() === designId);
  if (!item) {
    throw new ApiError(StatusCodes.NOT_FOUND, 'Item not found in order');
  }

  item.printingStatus = status;
  await order.save();
  return order;
};

const deleteOrder = async (orderId: string) => {
  return await Order.findByIdAndDelete(orderId);
};

export const OrderService = {
  createCheckoutSession,
  handleWebhook,
  getMyOrders,
  getAllOrders,
  updateOrderStatus,
  togglePrintingStatus,
  deleteOrder,
};
