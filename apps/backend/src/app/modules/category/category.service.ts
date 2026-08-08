import { ICategory } from './category.interface';
import { Category } from './category.model';
import ApiError from '../../../errors/ApiError';
import { StatusCodes } from 'http-status-codes';

const createCategoryIntoDB = async (payload: ICategory): Promise<ICategory> => {
  const result = await Category.create(payload);
  return result;
};

const getAllCategoriesFromDB = async (): Promise<ICategory[]> => {
  const result = await Category.find({});
  return result;
};

const getSingleCategoryFromDB = async (id: string): Promise<ICategory | null> => {
  const result = await Category.findOne({ id });
  return result;
};

const updateCategoryInDB = async (id: string, payload: Partial<ICategory>): Promise<ICategory | null> => {
  const isExist = await Category.findOne({ id });
  if (!isExist) {
    throw new ApiError(StatusCodes.NOT_FOUND, 'Category not found!');
  }
  const result = await Category.findOneAndUpdate({ id }, payload, {
    new: true,
  });
  return result;
};

const deleteCategoryFromDB = async (id: string): Promise<ICategory | null> => {
  const isExist = await Category.findOne({ id });
  if (!isExist) {
    throw new ApiError(StatusCodes.NOT_FOUND, 'Category not found!');
  }
  const result = await Category.findOneAndDelete({ id });
  return result;
};

export const CategoryService = {
  createCategoryIntoDB,
  getAllCategoriesFromDB,
  getSingleCategoryFromDB,
  updateCategoryInDB,
  deleteCategoryFromDB,
};
