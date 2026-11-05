import { model, Schema } from 'mongoose';

export interface ICustomFont {
  name: string;
  category: 'script' | 'serif' | 'sans' | 'display' | 'mono';
  addedBy?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

const customFontSchema = new Schema<ICustomFont>(
  {
    name: { type: String, required: true, unique: true, trim: true },
    category: {
      type: String,
      enum: ['script', 'serif', 'sans', 'display', 'mono'],
      default: 'script',
      required: true,
    },
    addedBy: { type: String },
  },
  { timestamps: true },
);

export const CustomFont = model<ICustomFont>('CustomFont', customFontSchema);
