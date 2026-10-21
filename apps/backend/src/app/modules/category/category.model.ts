import { Schema, model } from 'mongoose';
import { ICategory, CategoryModel } from './category.interface';

const categoryFieldSchema = new Schema({
  id: { type: String, required: true },
  name: { type: String, required: true },
  key: { type: String, required: true },
  type: { type: String, required: true },
  values: { type: [String], required: true },
  required: { type: Boolean, required: true, default: false },
});

const categorySchema = new Schema<ICategory, CategoryModel>(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    description: { type: String, required: false },
    paperDescription: { type: String, required: false },
    longDescription: { type: String, required: false },
    features: { type: [String], required: false },
    specifications: {
      title: { type: String, required: false },
      details: { type: String, required: false },
    },
    image: { type: String, required: false },
    images: { type: [String], required: false, default: [] },
    imageAlt: { type: String, required: false },
    url: { type: String, required: false },
    fields: { type: [categoryFieldSchema], required: false, default: [] },
    pricing: {
      type: Schema.Types.ObjectId,
      ref: 'Pricing',
      required: false,
    },
    editorConfig: {
      canvasWidth: { type: Number, required: false },
      canvasHeight: { type: Number, required: false },
      initialPageCount: { type: Number, required: false },
      canAddPages: { type: Boolean, required: false },
      canDeletePages: { type: Boolean, required: false },
      minPages: { type: Number, required: false },
    },
    slug: { type: String, required: false },
    position: { type: Number, required: false, default: 0 },
  },
  { timestamps: true, id: false },
);

export const Category = model<ICategory, CategoryModel>(
  'Category',
  categorySchema,
);
