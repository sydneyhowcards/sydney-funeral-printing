import { Document, Model } from 'mongoose';

export interface ICategoryField {
  id: string;
  name: string;
  key: string;
  type: string;
  values: string[];
  required: boolean;
}

export interface ICategory extends Document {
  id: string;
  name: string;
  description?: string;
  longDescription?: string;
  features?: string[];
  specifications?: {
    title: string;
    details: string;
  };
  image?: string;
  imageAlt?: string;
  url?: string;
  fields?: ICategoryField[];
  pricing?: {
    type: string;
    prices: any;
  };
  slug?: string;
}

export type CategoryModel = Model<ICategory>;
