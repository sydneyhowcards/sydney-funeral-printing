import Stripe from 'stripe';
import { createHash, randomUUID } from 'crypto';
import fs from 'fs';
import { Types } from 'mongoose';
import config from '../../../config';
import { getStripe } from '../../../helpers/stripeHelper';
import { localDesignPath } from '../../../helpers/storageHelper';
import { CartItem } from '../cart/cart.model';
import { CartService } from '../cart/cart.service';
import { UserDesign } from '../userDesign/userDesign.model';
import { UserDesignService } from '../userDesign/userDesign.service';
import { User } from '../user/user.model';
import { USER_ROLES } from '@sfp/shared-types';
import { Order } from './order.model';
import { nextJobNumber } from './jobNumber';
import {
  buildArtworkInProgress,
  ProgressCartItem,
  ProgressDesign,
  ProgressOrder,
  ProgressUser,
} from './artworkInProgress';
import { IOrderItem, IShippingAddress } from './order.interface';
import ApiError from '../../../errors/ApiError';
import { emailHelper } from '../../../helpers/emailHelper';
import { emailTemplate } from '../../../shared/emailTemplate';

const cleanupOrderSnapshots = async (
  designIds: Array<Types.ObjectId | string>,
  userId: string,
) => {
  for (const rawId of designIds) {
    try {
      const deleted = await UserDesign.findOneAndDelete({
        _id: rawId,
        isOrderSnapshot: true,
      });
      if (deleted?.cloudJsonUrl && deleted.cloudJsonUrl.includes('/uploads/')) {
        const filePath = localDesignPath(deleted.cloudJsonUrl, userId);
        const shared = await UserDesign.exists({
          cloudJsonUrl: deleted.cloudJsonUrl,
        });
        if (filePath && !shared && fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      }
    } catch {
      /* Non-fatal cleanup of abandoned order snapshots. */
    }
  }
};

const createCheckoutSession = async (
  userId: string,
  customerName: string,
  email: string,
  phone: string,
  shippingAddress: IShippingAddress,
  cartItemIds: string[],
  originUrl: string,
  deliveryOption: 'pickup' | 'post' = 'pickup',
) => {
  const stripe = getStripe();
  const cartItems = await CartItem.find({ _id: { $in: cartItemIds }, userId });
  if (!cartItems.length || cartItems.length !== new Set(cartItemIds).size)
    throw new ApiError(400, 'Selected cart items are unavailable');
  const items: IOrderItem[] = [];
  const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = [];
  const createdSnapshotIds: Types.ObjectId[] = [];
  let totalCents = 0;
  try {
    for (const item of cartItems) {
      await CartService.quoteDesign(String(item.designId), userId, item.quantity);
      const copy = await UserDesignService.createOrderSnapshot(
        String(item.designId),
        userId,
      );
      createdSnapshotIds.push(copy._id);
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

    const isPost = deliveryOption === 'post';
    const shippingFeeCents = isPost ? 2000 : 0;
    totalCents += shippingFeeCents;

    if (isPost) {
      lineItems.push({
        price_data: {
          currency: 'aud',
          unit_amount: shippingFeeCents,
          product_data: {
            name: 'Postal Delivery',
            description: 'Australia Post - Sydney Metro Area Flat Rate',
          },
        },
        quantity: 1,
      });
    }
  } catch (err) {
    await cleanupOrderSnapshots(createdSnapshotIds, userId);
    throw err;
  }

  const isPost = deliveryOption === 'post';
  const order = await Order.create({
    userId,
    // Temporary: the real job number is given once the customer has paid.
    orderNumber: `SFP-${randomUUID()}`,
    customerName,
    email,
    phone,
    deliveryOption: isPost ? 'post' : 'pickup',
    shippingFee: isPost ? 20 : 0,
    shippingAddress,
    items,
    totalPrice: totalCents / 100,
    paymentStatus: 'Pending',
    status: 'Pending',
    cartItemIds: cartItems.map(item => item._id),
  });
  const selectedParam = encodeURIComponent(cartItemIds.join(','));
  const checkoutFingerprint = createHash('sha256')
    .update(
      JSON.stringify({
        userId,
        cartItemIds: [...cartItemIds].sort(),
        totalCents,
        email,
        street: shippingAddress.street,
        zipCode: shippingAddress.zipCode,
        window: Math.floor(Date.now() / 15000),
      }),
    )
    .digest('hex');
  try {
    const session = await stripe.checkout.sessions.create(
      {
        payment_method_types: ['card'],
        line_items: lineItems,
        mode: 'payment',
        customer_email: email,
        success_url: `${originUrl}/checkout?session_id={CHECKOUT_SESSION_ID}&success=true`,
        cancel_url: `${originUrl}/checkout?session_id={CHECKOUT_SESSION_ID}&success=false&items=${selectedParam}`,
        metadata: { userId, orderId: String(order._id) },
      },
      { idempotencyKey: `checkout-${checkoutFingerprint}` },
    );
    order.stripeSessionId = session.id;
    await order.save();
    return session.url;
  } catch (error) {
    await Order.updateOne(
      { _id: order._id },
      { $set: { paymentStatus: 'Failed', status: 'Cancelled' } },
    );
    await cleanupOrderSnapshots(createdSnapshotIds, userId);
    throw error;
  }
};

const markPaid = async (
  session: Stripe.Checkout.Session,
  { allowMissing = false }: { allowMissing?: boolean } = {},
) => {
  if (session.payment_status !== 'paid') return;
  const order = await Order.findOne(
    session.metadata?.orderId
      ? { _id: session.metadata.orderId }
      : { stripeSessionId: session.id },
  );
  if (!order) {
    if (allowMissing) return;
    throw new ApiError(404, 'Order not found');
  }
  if (
    session.currency !== 'aud' ||
    session.amount_total !== Math.round(order.totalPrice * 100)
  )
    throw new ApiError(409, 'Payment total does not match order');
  if (order.paymentStatus === 'Refunded') return;
  const paymentIntentId =
    typeof session.payment_intent === 'string'
      ? session.payment_intent
      : session.payment_intent?.id;
  const newlyPaid = await Order.findOneAndUpdate(
    { _id: order._id, paymentStatus: { $nin: ['Paid', 'Refunded'] } },
    {
      $set: {
        paymentStatus: 'Paid',
        ...(order.status === 'Cancelled' ? { status: 'Pending' } : {}),
        stripeSessionId: session.id,
        ...(paymentIntentId ? { stripePaymentIntentId: paymentIntentId } : {}),
      },
    },
    { new: true },
  );
  let jobNumber = order.orderNumber;
  if (newlyPaid) {
    // The payment is already recorded, so a numbering problem can never lose a paid order.
    try {
      const next = await nextJobNumber();
      await Order.updateOne({ _id: order._id }, { $set: { orderNumber: next } });
      jobNumber = next;
    } catch (err) {
      console.error('[order] Failed to give a job number:', err);
    }
  }
  // Only DB-owned cart references for this customer can be removed. Repeating a webhook is harmless.
  if (order.cartItemIds?.length)
    await CartItem.deleteMany({
      _id: { $in: order.cartItemIds },
      userId: order.userId,
    });

  if (newlyPaid && order.email) {
    try {
      await emailHelper.sendEmail(
        emailTemplate.orderConfirmation({
          orderNumber: jobNumber,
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
      console.error('[order] Failed to send confirmation email:', err);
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
    await markPaid(event.data.object as Stripe.Checkout.Session, {
      allowMissing: true,
    });
  } else if (
    event.type === 'checkout.session.expired' ||
    event.type === 'checkout.session.async_payment_failed'
  ) {
    const session = event.data.object as Stripe.Checkout.Session;
    const failedOrder = await Order.findOneAndUpdate(
      { stripeSessionId: session.id, paymentStatus: 'Pending' },
      { $set: { paymentStatus: 'Failed', status: 'Cancelled' } },
      { new: true },
    );
    if (failedOrder) {
      await cleanupOrderSnapshots(
        (failedOrder.items || []).map(i => i.designId),
        String(failedOrder.userId),
      );
    }
  } else if (event.type === 'charge.refunded') {
    const charge = event.data.object as Stripe.Charge;
    const paymentIntentId =
      typeof charge.payment_intent === 'string'
        ? charge.payment_intent
        : charge.payment_intent?.id;
    const refundId = charge.refunds?.data?.[0]?.id;
    if (charge.refunded && paymentIntentId) {
      await Order.updateOne(
        { stripePaymentIntentId: paymentIntentId },
        {
          $set: {
            paymentStatus: 'Refunded',
            status: 'Refunded',
            ...(refundId ? { stripeRefundId: refundId } : {}),
          },
        },
      );
    }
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
  if (session.status === 'open') {
    try {
      await getStripe().checkout.sessions.expire(stripeSessionId);
    } catch {
      /* Session may have expired concurrently. */
    }
  }
  const cancelled = await Order.findOneAndUpdate(
    { _id: order._id, paymentStatus: 'Pending' },
    { $set: { paymentStatus: 'Failed', status: 'Cancelled' } },
    { new: true },
  );
  if (cancelled) {
    await cleanupOrderSnapshots(
      (cancelled.items || []).map(i => i.designId),
      userId,
    );
  }
};
const getMyOrders = (userId: string) =>
  Order.find({ userId, paymentStatus: { $in: ['Paid', 'Refunded'] } })
    .sort({ createdAt: -1 })
    .limit(500);
const getAllOrders = () =>
  Order.find({ paymentStatus: { $in: ['Paid', 'Refunded'] } })
    .sort({ createdAt: -1 })
    .limit(500);
/** Read-only: customers who have signed up or saved artwork but have not ordered it. */
const getArtworkInProgress = async () => {
  const [users, designs, cartItems, orders] = await Promise.all([
    User.find({ role: USER_ROLES.USER, status: { $ne: 'delete' } })
      .select('name email verified createdAt')
      .lean<ProgressUser[]>(),
    // The artwork itself is large and private, so only the details for the list are read.
    UserDesign.find({ isOrderSnapshot: { $ne: true } })
      .select(
        'userId title category pageCount thumbnailUrl isPdfUpload createdAt updatedAt',
      )
      .lean<ProgressDesign[]>(),
    CartItem.find()
      .select('designId quantity updatedAt')
      .lean<ProgressCartItem[]>(),
    Order.find({ paymentStatus: { $in: ['Paid', 'Refunded'] } })
      .select('userId items.sourceDesignId items.designId')
      .lean<ProgressOrder[]>(),
  ]);
  return buildArtworkInProgress(users, designs, cartItems, orders);
};
const updateOrderStatus = async (orderId: string, status: string) => {
  if (!Types.ObjectId.isValid(orderId))
    throw new ApiError(400, 'Invalid order ID');
  if (
    !['Pending', 'Processing', 'Ready', 'Dispatched', 'Cancelled'].includes(
      status,
    )
  )
    throw new ApiError(400, 'Invalid order status');
  const order = await Order.findOneAndUpdate(
    {
      _id: orderId,
      paymentStatus: 'Paid',
      status: { $ne: 'Refunded' },
      stripeRefundId: { $exists: false },
    },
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
  if (!Types.ObjectId.isValid(orderId) || !Types.ObjectId.isValid(designId))
    throw new ApiError(400, 'Invalid order or design ID');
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
const markArtworkDownloaded = async (orderId: string, designId: string) => {
  if (!Types.ObjectId.isValid(orderId) || !Types.ObjectId.isValid(designId))
    throw new ApiError(400, 'Invalid order or design ID');
  const order = await Order.findOneAndUpdate(
    { _id: orderId, paymentStatus: 'Paid', 'items.designId': designId },
    { $set: { 'items.$.artworkDownloadedAt': new Date() } },
    { new: true, runValidators: true },
  );
  if (!order) throw new ApiError(404, 'Order item not found');
  if (order.items.every(item => item.artworkDownloadedAt)) {
    // Every print file has been downloaded, so the job is now printing.
    const printing = await Order.findOneAndUpdate(
      { _id: orderId, paymentStatus: 'Paid', status: 'Pending' },
      { $set: { status: 'Processing' } },
      { new: true, runValidators: true },
    );
    if (printing) return printing;
  }
  return order;
};
const deleteOrder = async (orderId: string) => {
  if (!Types.ObjectId.isValid(orderId))
    throw new ApiError(400, 'Invalid order ID');
  const order = await Order.findOneAndDelete({
    _id: orderId,
    paymentStatus: 'Failed',
  });
  if (!order)
    throw new ApiError(409, 'Only failed orders can be deleted');
  await cleanupOrderSnapshots(
    (order.items || []).map(i => i.designId),
    String(order.userId),
  );
  return order;
};
const refundOrder = async (orderId: string) => {
  if (!Types.ObjectId.isValid(orderId))
    throw new ApiError(400, 'Invalid order ID');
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
  let refund: Stripe.Response<Stripe.Refund>;
  try {
    refund = await getStripe().refunds.create(
      {
        payment_intent:
          typeof session.payment_intent === 'string'
            ? session.payment_intent
            : session.payment_intent.id,
      },
      { idempotencyKey: `refund-${orderId}` },
    );
  } catch (error) {
    await Order.updateOne(
      { _id: orderId, stripeRefundId: 'pending' },
      { $unset: { stripeRefundId: 1 } },
    );
    throw error;
  }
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
  getArtworkInProgress,
  updateOrderStatus,
  togglePrintingStatus,
  markArtworkDownloaded,
  deleteOrder,
  refundOrder,
};
