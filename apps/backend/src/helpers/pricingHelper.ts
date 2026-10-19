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
  const row = prices[String(pageCount)];
  const value =
    row && typeof row === 'object'
      ? (row as Record<string, unknown>)[String(quantity)]
      : prices[String(quantity)];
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
