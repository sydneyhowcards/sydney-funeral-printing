import ApiError from '../errors/ApiError';

export const priceInCents = (
  prices: Record<string, unknown>,
  quantity: number,
  pageCount: number,
  allowedQuantities?: string[],
) => {
  if (
    !Number.isSafeInteger(quantity) ||
    quantity < 1 ||
    (allowedQuantities?.length && !allowedQuantities.includes(String(quantity)))
  ) {
    throw new ApiError(400, 'Unsupported quantity');
  }
  const rowByPages = prices[String(pageCount)];
  const rowByQty = prices[String(quantity)];
  let value: unknown;
  if (rowByPages && typeof rowByPages === 'object') {
    value = (rowByPages as Record<string, unknown>)[String(quantity)];
  } else if (rowByQty && typeof rowByQty === 'object') {
    value = (rowByQty as Record<string, unknown>)[String(pageCount)];
  } else {
    value = prices[String(quantity)];
  }
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new ApiError(
      400,
      'Pricing is unavailable for this page count and quantity',
    );
  }
  const cents = Math.round(value * 100);
  if (!Number.isSafeInteger(cents) || cents < 1)
    throw new ApiError(400, 'Invalid configured price');
  return cents;
};
