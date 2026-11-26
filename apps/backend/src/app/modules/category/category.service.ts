import { ICategory } from './category.interface';
import { Category } from './category.model';
import { Pricing } from './pricing.model';
import ApiError from '../../../errors/ApiError';
import { StatusCodes } from 'http-status-codes';

type PricingInput = {
  type?: string;
  prices?: Record<string, unknown>;
};

const createCategoryIntoDB = async (payload: ICategory): Promise<ICategory> => {
  const pricingPayload = payload.pricing as unknown as PricingInput | undefined;

  // Create Category without nested pricing field first
  const categoryData = { ...(payload as unknown as Record<string, unknown>) };
  delete categoryData.pricing;

  const categoryResult = await Category.create(categoryData);

  if (pricingPayload) {
    const pricingResult = await Pricing.create({
      categoryId: categoryResult.id,
      type: pricingPayload.type || 'table',
      prices: pricingPayload.prices || {},
    });

    // Assign reference
    categoryResult.pricing = pricingResult._id as unknown as ICategory['pricing'];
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

  const pricingPayload = payload.pricing as unknown as PricingInput | undefined;

  // Clean up payload to exclude pricing and immutable Mongoose/MongoDB fields
  const categoryData = { ...(payload as unknown as Record<string, unknown>) };
  delete categoryData.pricing;
  delete categoryData._id;
  delete categoryData.__v;
  delete categoryData.createdAt;
  delete categoryData.updatedAt;

  const result = await Category.findOneAndUpdate({ id }, categoryData, {
    new: true,
    runValidators: true,
  });

  if (pricingPayload && result) {
    const pricingResult = await Pricing.findOneAndUpdate(
      { categoryId: id },
      {
        type: pricingPayload.type || 'table',
        prices: pricingPayload.prices || {},
      },
      { upsert: true, new: true }
    );

    // Ensure Category pricing reference is updated
    if (!result.pricing) {
      result.pricing = pricingResult._id as unknown as ICategory['pricing'];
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
