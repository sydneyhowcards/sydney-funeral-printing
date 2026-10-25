import { Schema, model } from 'mongoose';
import { IUserDesign } from './userDesign.interface';
import { ITemplatePage } from '../template/template.interface';

const TemplatePageSchema = new Schema<ITemplatePage>(
  {
    id: { type: Number, required: true },
    name: { type: String, required: true },
    width: { type: Number, required: true },
    height: { type: Number, required: true },
    backgroundImage: { type: String, default: null },
    hasContent: { type: Boolean, default: false },
    canvasData: { type: Schema.Types.Mixed, required: true },
  },
  { _id: false },
);

const userDesignSchema = new Schema<IUserDesign>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    isOrderSnapshot: { type: Boolean, default: false },
    title: { type: String, required: true },
    category: { type: String, required: false },
    categoryId: { type: String, required: false },
    canvasSize: {
      width: { type: Number, required: false },
      height: { type: Number, required: false },
    },
    bleed: { type: Number, required: false },
    finalSize: {
      width: { type: Number, required: false },
      height: { type: Number, required: false },
    },
    pages: { type: [TemplatePageSchema], required: false, default: [] },
    pageCount: { type: Number, required: false },
    thumbnailUrl: { type: String, required: false },
    cloudJsonUrl: { type: String, required: false },
    pdfUrl: { type: String, required: false },
    pdfOriginalName: { type: String, required: false },
    isPdfUpload: { type: Boolean, default: false },
    previewUrls: { type: [String], required: false, default: [] },
  },
  { timestamps: true },
);

export const UserDesign = model<IUserDesign>('UserDesign', userDesignSchema);
