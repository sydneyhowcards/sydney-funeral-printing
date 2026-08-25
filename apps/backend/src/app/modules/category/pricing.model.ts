import { Schema, model, Document, Model } from 'mongoose';

export interface IPricing extends Document {
  categoryId: string;
  type: string;
  prices: Schema.Types.Mixed;
}

const pricingSchema = new Schema<IPricing>({
  categoryId: { type: String, required: true, unique: true },
  type: { type: String, required: false, default: 'table' },
  prices: { type: Schema.Types.Mixed, required: false, default: {} },
}, { timestamps: true });

export const Pricing = model<IPricing>('Pricing', pricingSchema);
