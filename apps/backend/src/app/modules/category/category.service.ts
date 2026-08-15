import { ICategory } from './category.interface';
import { Category } from './category.model';
import { Pricing } from './pricing.model';
import ApiError from '../../../errors/ApiError';
import { StatusCodes } from 'http-status-codes';

const createCategoryIntoDB = async (payload: ICategory): Promise<ICategory> => {
  const pricingPayload = payload.pricing;
  
  // Create Category without nested pricing field first
  const categoryData = { ...payload };
  delete (categoryData as any).pricing;
  
  const categoryResult = await Category.create(categoryData);

  if (pricingPayload) {
    const pricingResult = await Pricing.create({
      categoryId: categoryResult.id,
      type: (pricingPayload as any).type || 'table',
      prices: (pricingPayload as any).prices || {},
    });
    
    // Assign reference
    categoryResult.pricing = pricingResult._id as any;
    await categoryResult.save();
  }

  return categoryResult;
};

const getAllCategoriesFromDB = async (): Promise<ICategory[]> => {
  // Exclude pricing populate to keep category list lightweight and extremely fast
  const result = await Category.find({}).sort({ position: 1 });
  return result;
};

const getSingleCategoryFromDB = async (id: string): Promise<ICategory | null> => {
  // Populate pricing details only when querying single category
  const result = await Category.findOne({ id }).populate('pricing');
  return result;
};

const updateCategoryInDB = async (id: string, payload: Partial<ICategory>): Promise<ICategory | null> => {
  const isExist = await Category.findOne({ id });
  if (!isExist) {
    throw new ApiError(StatusCodes.NOT_FOUND, 'Category not found!');
  }

  const pricingPayload = payload.pricing;
  
  // Clean up payload to exclude pricing and immutable Mongoose/MongoDB fields
  const categoryData = { ...payload };
  delete (categoryData as any).pricing;
  delete (categoryData as any)._id;
  delete (categoryData as any).__v;
  delete (categoryData as any).createdAt;
  delete (categoryData as any).updatedAt;

  const result = await Category.findOneAndUpdate({ id }, categoryData, {
    new: true,
  });

  if (pricingPayload && result) {
    const pricingResult = await Pricing.findOneAndUpdate(
      { categoryId: id },
      {
        type: (pricingPayload as any).type || 'table',
        prices: (pricingPayload as any).prices || {},
      },
      { upsert: true, new: true }
    );
    
    // Ensure Category pricing reference is updated
    if (!result.pricing) {
      result.pricing = pricingResult._id as any;
      await result.save();
    }
  }

  return result;
};

const deleteCategoryFromDB = async (id: string): Promise<ICategory | null> => {
  const isExist = await Category.findOne({ id });
  if (!isExist) {
    throw new ApiError(StatusCodes.NOT_FOUND, 'Category not found!');
  }
  const result = await Category.findOneAndDelete({ id });
  
  // Remove related pricing
  await Pricing.findOneAndDelete({ categoryId: id });
  
  return result;
};

export const CategoryService = {
  createCategoryIntoDB,
  getAllCategoriesFromDB,
  getSingleCategoryFromDB,
  updateCategoryInDB,
  deleteCategoryFromDB,
};
