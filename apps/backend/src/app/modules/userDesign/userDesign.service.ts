import { UserDesign } from './userDesign.model';
import { IUserDesign } from './userDesign.interface';
import ApiError from '../../../errors/ApiError';
import { StatusCodes } from 'http-status-codes';

const createUserDesign = async (payload: IUserDesign) => {
  const result = await UserDesign.create(payload);
  return result;
};

const getUserDesigns = async (userId: string) => {
  const result = await UserDesign.find({ userId }).sort({ createdAt: -1 });
  return result;
};

const getUserDesignById = async (id: string, userId: string) => {
  const result = await UserDesign.findOne({ _id: id, userId });
  if (!result) {
    throw new ApiError(StatusCodes.NOT_FOUND, 'Design not found');
  }
  return result;
};

const updateUserDesign = async (id: string, userId: string, payload: Partial<IUserDesign>) => {
  const design = await UserDesign.findOne({ _id: id, userId });
  if (!design) {
    throw new ApiError(StatusCodes.NOT_FOUND, 'Design not found');
  }
  const result = await UserDesign.findByIdAndUpdate(id, payload, { new: true });
  return result;
};

const deleteUserDesign = async (id: string, userId: string) => {
  const design = await UserDesign.findOne({ _id: id, userId });
  if (!design) {
    throw new ApiError(StatusCodes.NOT_FOUND, 'Design not found');
  }
  const result = await UserDesign.findByIdAndDelete(id);
  return result;
};

export const UserDesignService = {
  createUserDesign,
  getUserDesigns,
  getUserDesignById,
  updateUserDesign,
  deleteUserDesign,
};
