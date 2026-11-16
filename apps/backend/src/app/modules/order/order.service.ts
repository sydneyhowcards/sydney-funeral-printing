import Stripe from 'stripe';
import { randomUUID } from 'crypto';
import config from '../../../config';
import { getStripe } from '../../../helpers/stripeHelper';
import { CartItem } from '../cart/cart.model';
import { CartService } from '../cart/cart.service';
import { UserDesignService } from '../userDesign/userDesign.service';
import { Order } from './order.model';
import { IOrderItem, IShippingAddress } from './order.interface';
import ApiError from '../../../errors/ApiError';
import { emailHelper } from '../../../helpers/emailHelper';
import { emailTemplate } from '../../../shared/emailTemplate';
import { debugError } from '../../../shared/debug';

const createCheckoutSession = async (
  userId: string,
  customerName: string,
  email: string,
  phone: string,
  shippingAddress: IShippingAddress,
  cartItemIds: string[],
  originUrl: string,
) => {
  const stripe = getStripe();
  const cartItems = await CartItem.find({ _id: { $in: cartItemIds }, userId });
  if (!cartItems.length || cartItems.length !== new Set(cartItemIds).size)
    throw new ApiError(400, 'Selected cart items are unavailable');
  const items: IOrderItem[] = [];
  const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = [];
  let totalCents = 0;
  for (const item of cartItems) {
    await CartService.quoteDesign(String(item.designId), userId, item.quantity);
    const copy = await UserDesignService.createOrderSnapshot(
      String(item.designId),
      userId,
    );
    const quote = await CartService.quoteSavedDesign(copy, item.quantity);
    if (Math.round(item.price * item.quantity * 100) !== quote.totalCents)
      throw new ApiError(
        409,
        'Pricing has changed. Refresh your cart before checking out.',
      );
    totalCents += quote.totalCents;
    items.push({
      sourceDesignId: item.designId,
      designId: copy._id,
      title: quote.design.title,
      category: quote.design.category || 'Custom Design',
      quantity: item.quantity,
      price: quote.price,
      pageCount: quote.design.pageCount || quote.design.pages?.length || 0,
      printingStatus: 'Pending',
    });
    // Tables specify the total for a print run. Charging it once avoids rounding each copy.
    lineItems.push({
      price_data: {
        currency: 'aud',
        unit_amount: quote.totalCents,
        product_data: {
          name: quote.design.title,
          description: `${item.quantity} copies${quote.design.isPdfUpload ? ' (incl. $30 PDF setup fee)' : ''}`,
        },
      },
      quantity: 1,
    });
  }
  const order = await Order.create({
    userId,
    orderNumber: `SFP-${randomUUID()}`,
    customerName,
    email,
    phone,
    shippingAddress,
    items,
    totalPrice: totalCents / 100,
    paymentStatus: 'Pending',
    status: 'Pending',
    cartItemIds: cartItems.map(item => item._id),
  });
  try {
    const session = await stripe.checkout.sessions.create(
      {
        payment_method_types: ['card'],
        line_items: lineItems,
        mode: 'payment',
        customer_email: email,
        success_url: `${originUrl}/checkout?session_id={CHECKOUT_SESSION_ID}&success=true`,
        cancel_url: `${originUrl}/checkout?session_id={CHECKOUT_SESSION_ID}&success=false`,
        metadata: { userId, orderId: String(order._id) },
      },
      { idempotencyKey: `checkout-${order._id}` },
    );
    order.stripeSessionId = session.id;
    await order.save();
    return session.url;
  } catch (error) {
    await Order.updateOne(
      { _id: order._id },
      { $set: { paymentStatus: 'Failed', status: 'Cancelled' } },
    );
    throw error;
  }
};

const markPaid = async (session: Stripe.Checkout.Session) => {
  if (session.payment_status !== 'paid') return;
  const order = await Order.findOne(
    session.metadata?.orderId
      ? { _id: session.metadata.orderId }
      : { stripeSessionId: session.id },
  );
  if (!order) throw new ApiError(404, 'Order not found');
  if (
    session.currency !== 'aud' ||
    session.amount_total !== Math.round(order.totalPrice * 100)
  )
    throw new ApiError(409, 'Payment total does not match order');
  if (order.paymentStatus === 'Refunded') return;
  const wasAlreadyPaid = order.paymentStatus === 'Paid';
  await Order.updateOne(
    { _id: order._id, paymentStatus: { $ne: 'Refunded' } },
    {
      $set: {
        paymentStatus: 'Paid',
        stripeSessionId: session.id,
        stripePaymentIntentId:
          typeof session.payment_intent === 'string'
            ? session.payment_intent
            : session.payment_intent?.id,
      },
    },
  );
  // Only DB-owned cart references for this customer can be removed. Repeating a webhook is harmless.
  if (order.cartItemIds?.length)
    await CartItem.deleteMany({
      _id: { $in: order.cartItemIds },
      userId: order.userId,
    });

  if (!wasAlreadyPaid && order.email) {
    try {
      await emailHelper.sendEmail(
        emailTemplate.orderConfirmation({
          orderNumber: order.orderNumber,
          customerName: order.customerName,
          email: order.email,
          items: (order.items || []).map(item => ({
            title: item.title,
            category: item.category,
            quantity: item.quantity,
            price: item.price,
            pageCount: item.pageCount,
          })),
          totalPrice: order.totalPrice,
          shippingAddress: order.shippingAddress,
        }),
      );
    } catch (err) {
      debugError('order.confirmation_email.failed', err);
    }
  }
};

const handleWebhook = async (sig: string, rawBody: Buffer) => {
  let event: Stripe.Event;
  if (!config.stripe_webhook_secret)
    throw new ApiError(503, 'Payment webhooks are not configured');
  try {
    event = getStripe().webhooks.constructEvent(
      rawBody,
      sig,
      config.stripe_webhook_secret,
    );
  } catch {
    throw new ApiError(400, 'Invalid webhook signature');
  }
  if (
    event.type === 'checkout.session.completed' ||
    event.type === 'checkout.session.async_payment_succeeded'
  ) {
    await markPaid(event.data.object as Stripe.Checkout.Session);
  } else if (
    event.type === 'checkout.session.expired' ||
    event.type === 'checkout.session.async_payment_failed'
  ) {
    const session = event.data.object as Stripe.Checkout.Session;
    await Order.updateOne(
      { stripeSessionId: session.id, paymentStatus: 'Pending' },
      { $set: { paymentStatus: 'Failed', status: 'Cancelled' } },
    );
  } else if (event.type === 'charge.refunded') {
    const charge = event.data.object as Stripe.Charge;
    if (charge.refunded)
      await Order.updateOne(
        { stripePaymentIntentId: charge.payment_intent },
        { $set: { paymentStatus: 'Refunded', status: 'Refunded' } },
      );
  }
  return { received: true };
};

const verifyCheckoutSession = async (
  stripeSessionId: string,
  userId: string,
) => {
  const order = await Order.findOne({ stripeSessionId, userId });
  if (!order) throw new ApiError(404, 'Order not found');
  const session = await getStripe().checkout.sessions.retrieve(stripeSessionId);
  await markPaid(session);
  const current = await Order.findById(order._id);
  return { success: true, paymentStatus: current?.paymentStatus || 'Pending' };
};
const cancelCheckoutSession = async (
  stripeSessionId: string,
  userId: string,
) => {
  const order = await Order.findOne({ stripeSessionId, userId });
  if (!order) throw new ApiError(404, 'Order not found');
  const session = await getStripe().checkout.sessions.retrieve(stripeSessionId);
  if (session.payment_status === 'paid') {
    await markPaid(session);
    return;
  }
  if (session.status === 'open')
    await getStripe().checkout.sessions.expire(stripeSessionId);
  await Order.updateOne(
    { _id: order._id, paymentStatus: 'Pending' },
    { $set: { paymentStatus: 'Failed', status: 'Cancelled' } },
  );
};
const getMyOrders = (userId: string) =>
  Order.find({ userId, paymentStatus: { $in: ['Paid', 'Refunded'] } }).sort({
    createdAt: -1,
  });
const getAllOrders = () =>
  Order.find({ paymentStatus: { $in: ['Paid', 'Refunded'] } }).sort({
    createdAt: -1,
  });
const updateOrderStatus = async (orderId: string, status: string) => {
  if (!['Pending', 'Processing', 'Dispatched', 'Cancelled'].includes(status))
    throw new ApiError(400, 'Invalid order status');
  const order = await Order.findOneAndUpdate(
    { _id: orderId, paymentStatus: 'Paid', stripeRefundId: { $exists: false } },
    { $set: { status } },
    { new: true, runValidators: true },
  );
  if (!order) throw new ApiError(409, 'Order cannot be updated');
  return order;
};
const togglePrintingStatus = async (
  orderId: string,
  designId: string,
  status: 'Pending' | 'Done',
) => {
  if (!['Pending', 'Done'].includes(status))
    throw new ApiError(400, 'Invalid printing status');
  const order = await Order.findOneAndUpdate(
    { _id: orderId, paymentStatus: 'Paid', 'items.designId': designId },
    { $set: { 'items.$.printingStatus': status } },
    { new: true, runValidators: true },
  );
  if (!order) throw new ApiError(404, 'Order item not found');
  return order;
};
const deleteOrder = async (orderId: string) => {
  const order = await Order.findOneAndDelete({
    _id: orderId,
    paymentStatus: { $in: ['Failed', 'Refunded'] },
  });
  if (!order)
    throw new ApiError(409, 'Only failed or refunded orders can be deleted');
  return order;
};
const refundOrder = async (orderId: string) => {
  const order = await Order.findById(orderId);
  if (
    !order ||
    order.status !== 'Pending' ||
    order.paymentStatus !== 'Paid' ||
    !order.stripeSessionId
  )
    throw new ApiError(
      400,
      'Only paid orders awaiting processing can be refunded',
    );
  const session = await getStripe().checkout.sessions.retrieve(
    order.stripeSessionId,
  );
  if (!session.payment_intent)
    throw new ApiError(400, 'Payment intent not found');
  // Reserve the order before contacting Stripe, so processing cannot race a refund.
  const reserved = await Order.findOneAndUpdate(
    { _id: orderId, status: 'Pending', paymentStatus: 'Paid' },
    { $set: { stripeRefundId: order.stripeRefundId || 'pending' } },
    { new: true },
  );
  if (!reserved) throw new ApiError(409, 'Order is already processing');
  const refund = await getStripe().refunds.create(
    {
      payment_intent:
        typeof session.payment_intent === 'string'
          ? session.payment_intent
          : session.payment_intent.id,
    },
    { idempotencyKey: `refund-${orderId}` },
  );
  if (refund.status === 'failed' || refund.status === 'canceled') {
    await Order.updateOne({ _id: orderId }, { $unset: { stripeRefundId: 1 } });
    throw new ApiError(502, 'Refund failed');
  }
  return Order.findByIdAndUpdate(
    orderId,
    {
      $set: {
        stripeRefundId: refund.id,
        ...(refund.status === 'succeeded'
          ? { status: 'Refunded', paymentStatus: 'Refunded' }
          : {}),
      },
    },
    { new: true },
  );
};
export const OrderService = {
  createCheckoutSession,
  handleWebhook,
  verifyCheckoutSession,
  cancelCheckoutSession,
  getMyOrders,
  getAllOrders,
  updateOrderStatus,
  togglePrintingStatus,
  deleteOrder,
  refundOrder,
};
