import { Schema, model } from 'mongoose';
import { ISettings } from './settings.interface';

const settingsSchema = new Schema<ISettings>(
  {
    activeStorageProvider: {
      type: String,
      enum: ['local', 'imgbb', 's3', 'r2'],
      default: 'local',
      required: true,
    },
    imgbbConfig: {
      apiKey: { type: String },
    },
    s3Config: {
      bucket: { type: String },
      region: { type: String },
      accessKeyId: { type: String },
      secretAccessKey: { type: String },
    },
    r2Config: {
      bucket: { type: String },
      accountId: { type: String },
      publicBaseUrl: { type: String },
      accessKeyId: { type: String },
      secretAccessKey: { type: String },
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
    },
  },
);

export const Settings = model<ISettings>('Settings', settingsSchema);
