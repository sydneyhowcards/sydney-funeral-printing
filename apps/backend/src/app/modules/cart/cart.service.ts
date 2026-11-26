import { Types } from 'mongoose';
import { CartItem } from './cart.model';
import { ICartItem } from './cart.interface';
import { UserDesign } from '../userDesign/userDesign.model';
import { IUserDesign } from '../userDesign/userDesign.interface';
import { Category } from '../category/category.model';
import { Pricing } from '../category/pricing.model';
import { priceInCents } from '../../../helpers/pricingHelper';
import ApiError from '../../../errors/ApiError';

const quoteDesign = async (
  designId: string,
  userId: string,
  quantity: number,
) => {
  if (!Types.ObjectId.isValid(designId))
    throw new ApiError(400, 'Invalid design ID');
  const design = await UserDesign.findOne({
    _id: designId,
    userId,
    isOrderSnapshot: { $ne: true },
  });
  if (!design) throw new ApiError(404, 'Design not found');
  return quoteSavedDesign(design, quantity);
};

// Checkout prices the actual frozen print copy, avoiding concurrent edits of the original.
const quoteSavedDesign = async (design: IUserDesign, quantity: number) => {
  const category = await Category.findOne({ id: design.categoryId });
  const pricing =
    category && (await Pricing.findOne({ categoryId: category.id }));
  if (!category || !pricing || !['table', 'fixed'].includes(pricing.type))
    throw new ApiError(400, 'Category pricing is unavailable');
  const pageCount = design.pageCount || design.pages?.length || 0;
  if (!Number.isInteger(pageCount) || pageCount < 1)
    throw new ApiError(400, 'Design has no printable pages');
  const expectedPages = category.editorConfig?.initialPageCount;
  if (
    expectedPages &&
    category.editorConfig?.canAddPages === false &&
    pageCount !== expectedPages
  )
    throw new ApiError(
      400,
      'Page count does not match the selected print product',
    );
  const quantities = category.fields?.find(
    field => field.key === 'quantity' || field.key === 'qty',
  )?.values;
  let totalCents = priceInCents(
    pricing.prices as unknown as Record<string, unknown>,
    quantity,
    pageCount,
    quantities,
  );
  if (design.isPdfUpload || design.pdfUrl) {
    totalCents += 3000; // Flat $30 AUD fee for uploaded PDF designs
  }
  return { design, totalCents, price: totalCents / 100 / quantity };
};

const addToCart = async (payload: ICartItem) => {
  const quote = await quoteDesign(
    String(payload.designId),
    String(payload.userId),
    payload.quantity,
  );
  return CartItem.create({
    userId: payload.userId,
    designId: payload.designId,
    quantity: payload.quantity,
    price: quote.price,
  });
};
const getCartItems = async (userId: string) => {
  const items = await CartItem.find({ userId })
    .populate({ path: 'designId', match: { userId } })
    .sort({ createdAt: -1 });
  const owned = items.filter(item => item.designId);
  const available = [];
  for (const item of owned) {
    try {
      const { price } = await quoteDesign(
        String((item.designId as unknown as { _id: Types.ObjectId })._id),
        userId,
        item.quantity,
      );
      item.price = price;
      await CartItem.updateOne({ _id: item._id, userId }, { $set: { price } });
      available.push(item);
    } catch {
      // Keep other cart items accessible even if one item references a modified/deleted product.
      available.push(item);
    }
  }
  return available;
};
const removeCartItem = async (id: string, userId: string) => {
  if (!Types.ObjectId.isValid(id)) {
    throw new ApiError(400, 'Invalid cart item ID');
  }
  const result = await CartItem.findOneAndDelete({ _id: id, userId });
  if (!result) throw new ApiError(404, 'Cart item not found');
  return result;
};
const updateCartItemQuantity = async (
  id: string,
  userId: string,
  quantity: number,
) => {
  if (!Types.ObjectId.isValid(id)) {
    throw new ApiError(400, 'Invalid cart item ID');
  }
  const item = await CartItem.findOne({ _id: id, userId });
  if (!item) throw new ApiError(404, 'Cart item not found');
  const { price } = await quoteDesign(String(item.designId), userId, quantity);
  return CartItem.findOneAndUpdate(
    { _id: id, userId },
    { $set: { quantity, price } },
    { new: true, runValidators: true },
  );
};
export const CartService = {
  addToCart,
  getCartItems,
  removeCartItem,
  updateCartItemQuantity,
  quoteDesign,
  quoteSavedDesign,
};
