import { Model } from 'mongoose';
import { USER_ROLES } from '@sfp/shared-types';

export type IUser = {
  name: string;
  role: USER_ROLES;
  email: string;
  password: string;
  image?: string;
  status: 'active' | 'inactive' | 'delete';
  verified: boolean;
  tokenVersion: number;
  phone?: string;
  shippingAddress?: {
    street: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
  };
  authentication?: {
    attempts?: number;
    isResetPassword: boolean;
    oneTimeCode: number;
    expireAt: Date;
  };
  pendingEmailChange?: {
    email: string;
    oneTimeCode: number;
    expireAt: Date;
    attempts?: number;
  };
};

export type UserModal = {
  isExistUserById(id: string): Promise<IUser | null>;
  isExistUserByEmail(email: string): Promise<IUser | null>;
  isMatchPassword(password: string, hashPassword: string): Promise<boolean>;
} & Model<IUser>;
