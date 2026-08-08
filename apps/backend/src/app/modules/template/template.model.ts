import { Schema, model } from 'mongoose';
import { ITemplate, ITemplatePage } from './template.interface';

const TemplatePageSchema = new Schema<ITemplatePage>({
  id: { type: Number, required: true },
  name: { type: String, required: true },
  width: { type: Number, required: true },
  height: { type: Number, required: true },
  backgroundImage: { type: String, default: null },
  hasContent: { type: Boolean, default: false },
  canvasData: { type: Schema.Types.Mixed, required: true },
}, { _id: false });

const templateSchema = new Schema<ITemplate>({
  id: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  description: { type: String, required: false },
  category: { type: String, required: true },
  categoryId: { type: String, required: false },
  canvasSize: {
    width: { type: Number, required: true },
    height: { type: Number, required: true },
  },
  bleed: { type: Number, required: true },
  finalSize: {
    width: { type: Number, required: true },
    height: { type: Number, required: true },
  },
  pages: { type: [TemplatePageSchema], required: false },
  isPublic: { type: Boolean, default: true },
  version: { type: String, default: '1.0.0' },
  thumbnailUrl: { type: String, required: false },
  cloudJsonUrl: { type: String, required: false },
}, { timestamps: true });

export const Template = model<ITemplate>('Template', templateSchema);
