import { Document, Model } from 'mongoose';
import { ICategoryField, ICategoryBase } from '@sfp/shared-types';

export type { ICategoryField };

export interface ICategory extends Document, Omit<ICategoryBase, 'id'> {
  id: string;
}

export type CategoryModel = Model<ICategory>;

