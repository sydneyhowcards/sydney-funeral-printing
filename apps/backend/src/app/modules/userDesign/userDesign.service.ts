import { UserDesign } from './userDesign.model';
import { IUserDesign } from './userDesign.interface';
import ApiError from '../../../errors/ApiError';
import { StatusCodes } from 'http-status-codes';
import { Media } from '../media/media.model';
import { SettingsService } from '../settings/settings.service';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { CartItem } from '../cart/cart.model';
import { Order } from '../order/order.model';
import fs from 'fs';
import path from 'path';
import { USER_ROLES } from '@sfp/shared-types';
import { Types } from 'mongoose';

const saveJsonToCloud = async (id: string, pagesData: any, userId: string): Promise<string> => {
  const settings = await SettingsService.getSettings();
  const provider = settings?.activeStorageProvider || 'local';
  
  const jsonString = JSON.stringify(pagesData);
  const fileName = `userdesign-${id}-${Date.now()}.json`;

  if (provider === 'local' || provider === 'imgbb') {
    const uploadsDir = path.join(process.cwd(), 'uploads', 'user', userId);
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }
    const filePath = path.join(uploadsDir, fileName);
    fs.writeFileSync(filePath, jsonString);
    return `/uploads/user/${userId}/${fileName}`;
  } 
  else if (provider === 's3' || provider === 'r2') {
    const config: any = provider === 's3' ? settings?.s3Config : settings?.r2Config;
    if (!config || !config.accessKeyId || !config.secretAccessKey || !config.bucket) {
      throw new Error(`${provider} is not fully configured to save user designs`);
    }

    let endpoint;
    if (provider === 'r2' && config.accountId) {
      endpoint = `https://${config.accountId}.r2.cloudflarestorage.com`;
    }

    const s3Client = new S3Client({
      region: config.region || 'auto',
      endpoint,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
    });

    const key = `userdesigns/${fileName}`;

    await s3Client.send(new PutObjectCommand({
      Bucket: config.bucket,
      Key: key,
      Body: jsonString,
      ContentType: 'application/json',
    }));

    if (provider === 'r2') {
      return `${endpoint}/${config.bucket}/${key}`; 
    } else {
      return `https://${config.bucket}.s3.${config.region}.amazonaws.com/${key}`;
    }
  }

  return '';
};

const createUserDesign = async (payload: IUserDesign & { tempDesignId?: string }) => {
  const { tempDesignId, pages, ...designData } = payload;
  
  if (pages && pages.length > 0) {
    (designData as any).pageCount = pages.length;
  }

  const result = await UserDesign.create(designData);
  
  if (pages && pages.length > 0) {
    const cloudUrl = await saveJsonToCloud(result._id.toString(), pages, result.userId.toString());
    result.cloudJsonUrl = cloudUrl;
    await result.save();
  }
  
  if (result && tempDesignId) {
    try {
      await Media.updateMany(
        { templateId: tempDesignId },
        { $set: { templateId: result._id.toString() } }
      );
    } catch (err) {
      console.error('Failed to migrate temp media references:', err);
    }
  }
  
  return result;
};

const getUserDesigns = async (userId: string) => {
  const result = await UserDesign.find({ userId }).select('-pages.canvasData').sort({ createdAt: -1 }).lean();
  
  const orderedDesignIds = await Order.distinct('items.designId', { userId });
  const orderedSet = new Set(orderedDesignIds.map(id => id.toString()));

  const mappedResult = result.map((design: any) => ({
    ...design,
    isOrdered: orderedSet.has(design._id.toString()),
  }));

  return mappedResult;
};

const getUserDesignById = async (id: string, userId: string, role?: string) => {
  if (!Types.ObjectId.isValid(id)) {
    throw new ApiError(StatusCodes.BAD_REQUEST, 'Invalid design ID');
  }

  const isAdmin = role === USER_ROLES.SUPER_ADMIN || role === USER_ROLES.ADMIN;
  const query = isAdmin ? { _id: id } : { _id: id, userId };
  const result = await UserDesign.findOne(query);
  if (!result) {
    throw new ApiError(StatusCodes.NOT_FOUND, 'Design not found');
  }

  if (result.cloudJsonUrl) {
    try {
      let urlToFetch = result.cloudJsonUrl;
      if (urlToFetch.includes('/uploads/')) {
        const relativePart = urlToFetch.substring(urlToFetch.indexOf('/uploads/'));
        const filePath = path.join(process.cwd(), relativePart);
        if (fs.existsSync(filePath)) {
          const fileContent = fs.readFileSync(filePath, 'utf-8');
          result.pages = JSON.parse(fileContent);
        }
      } else if (urlToFetch.startsWith('http://') || urlToFetch.startsWith('https://')) {
        const response = await fetch(urlToFetch);
        if (response.ok) {
          result.pages = await response.json();
        } else {
          console.error('Failed to fetch user design JSON from cloud:', await response.text());
        }
      }
    } catch (error) {
      console.error('Error fetching user design JSON:', error);
    }
  }

  return result;
};

const updateUserDesign = async (id: string, userId: string, payload: Partial<IUserDesign>, role?: string) => {
  if (!Types.ObjectId.isValid(id)) {
    throw new ApiError(StatusCodes.BAD_REQUEST, 'Invalid design ID');
  }

  const isAdmin = role === USER_ROLES.SUPER_ADMIN || role === USER_ROLES.ADMIN;
  const query = isAdmin ? { _id: id } : { _id: id, userId };
  const design = await UserDesign.findOne(query);
  if (!design) {
    throw new ApiError(StatusCodes.NOT_FOUND, 'Design not found');
  }

  const isOrdered = await Order.findOne({ 'items.designId': id });
  // Normal users cannot edit ordered designs, but admins can adjust them for printing
  if (isOrdered && !isAdmin) {
    throw new ApiError(
      StatusCodes.CONFLICT,
      'This design has already been ordered and cannot be edited.'
    );
  }

  if (payload.pages && payload.pages.length > 0) {
    const ownerUserId = design.userId ? design.userId.toString() : userId;
    const cloudUrl = await saveJsonToCloud(id, payload.pages, ownerUserId);
    payload.cloudJsonUrl = cloudUrl;
    payload.pageCount = payload.pages.length;
    payload.pages = [];
  }

  const result = await UserDesign.findByIdAndUpdate(id, payload, { new: true });
  return result;
};

const deleteUserDesign = async (id: string, userId: string, role?: string) => {
  if (!Types.ObjectId.isValid(id)) {
    throw new ApiError(StatusCodes.BAD_REQUEST, 'Invalid design ID');
  }

  const isAdmin = role === USER_ROLES.SUPER_ADMIN || role === USER_ROLES.ADMIN;
  const query = isAdmin ? { _id: id } : { _id: id, userId };
  const design = await UserDesign.findOne(query);
  if (!design) {
    throw new ApiError(StatusCodes.NOT_FOUND, 'Design not found');
  }

  // Check if design is in cart
  const inCart = await CartItem.findOne({ designId: id });
  if (inCart && !isAdmin) {
    throw new ApiError(
      StatusCodes.CONFLICT,
      'This design is in your cart. Remove it from the cart first before deleting.'
    );
  }

  // Check if design is ordered
  const isOrdered = await Order.findOne({ 'items.designId': id });
  if (isOrdered && !isAdmin) {
    throw new ApiError(
      StatusCodes.CONFLICT,
      'This design has already been ordered and cannot be deleted.'
    );
  }

  const result = await UserDesign.findByIdAndDelete(id);

  if (result && result.cloudJsonUrl) {
    try {
      if (result.cloudJsonUrl.includes('/uploads/')) {
        const relativePart = result.cloudJsonUrl.substring(result.cloudJsonUrl.indexOf('/uploads/'));
        const filePath = path.join(process.cwd(), relativePart);
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      }
    } catch (err) {
      console.error('Failed to delete user design file:', err);
    }
  }

  return result;
};

const duplicateUserDesign = async (id: string, userId: string) => {
  const design = await UserDesign.findOne({ _id: id, userId }).lean();
  if (!design) {
    throw new ApiError(StatusCodes.NOT_FOUND, 'Design not found');
  }

  const designData = { ...design } as any;
  delete designData._id;
  delete designData.createdAt;
  delete designData.updatedAt;
  
  const duplicatedData = {
    ...designData,
    title: `${designData.title || 'Untitled'} (Copy)`,
  };

  const newDesign = await UserDesign.create(duplicatedData);
  return newDesign;
};

export const UserDesignService = {
  createUserDesign,
  getUserDesigns,
  getUserDesignById,
  updateUserDesign,
  deleteUserDesign,
  duplicateUserDesign,
};
