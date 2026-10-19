import Stripe from 'stripe';
import config from '../config';
import ApiError from '../errors/ApiError';
let client: Stripe | undefined;
export const getStripe = (): Stripe => {
  if (!config.stripe_secret_key)
    throw new ApiError(503, 'Payments are not configured');
  return client ?? (client = new Stripe(config.stripe_secret_key));
};
