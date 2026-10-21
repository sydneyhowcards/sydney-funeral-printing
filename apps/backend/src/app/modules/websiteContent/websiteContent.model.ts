import { model, Schema } from 'mongoose';

export const WebsiteContent = model(
  'WebsiteContent',
  new Schema(
    {
      key: { type: String, required: true, unique: true },
      content: { type: Schema.Types.Mixed, required: true },
    },
    { timestamps: true },
  ),
);
