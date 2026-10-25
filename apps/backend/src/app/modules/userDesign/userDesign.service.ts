import { randomInt } from 'crypto';
import { designFields, createDesignFields } from './userDesign.validation';
import {
  localDesignPath,
  readDesignJson,
  publicObjectUrl,
} from '../../../helpers/storageHelper';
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

const saveJsonToCloud = async (
  id: string,
  pagesData: any,
  userId: string,
): Promise<string> => {
  const settings = await SettingsService.getSettings();
  const provider = settings?.activeStorageProvider || 'local';

  const jsonString = JSON.stringify(pagesData);
  const fileName = `userdesign-${id}-${Date.now()}${randomInt(100000, 1000000)}.json`;

  if (provider === 'local' || provider === 'imgbb') {
    const uploadsDir = path.join(process.cwd(), 'uploads', 'user', userId);
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }
    const filePath = path.join(uploadsDir, fileName);
    fs.writeFileSync(filePath, jsonString);
    return `/uploads/user/${userId}/${fileName}`;
  } else if (provider === 's3' || provider === 'r2') {
    const config: any =
      provider === 's3' ? settings?.s3Config : settings?.r2Config;
    if (
      !config ||
      !config.accessKeyId ||
      !config.secretAccessKey ||
      !config.bucket
    ) {
      throw new Error(
        `${provider} is not fully configured to save user designs`,
      );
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

    publicObjectUrl(provider, config, key);
    await s3Client.send(
      new PutObjectCommand({
        Bucket: config.bucket,
        Key: key,
        Body: jsonString,
        ContentType: 'application/json',
      }),
    );

    if (provider === 'r2') {
      return publicObjectUrl('r2', config, key);
    } else {
      return `https://${config.bucket}.s3.${config.region}.amazonaws.com/${key}`;
    }
  }

  return '';
};

const createUserDesign = async (
  payload: IUserDesign & { tempDesignId?: string },
) => {
  const { tempDesignId, pages, ...parsed } = createDesignFields.parse(payload);
  const designData = { ...parsed, userId: payload.userId };

  if (pages && pages.length > 0) {
    (designData as any).pageCount = pages.length;
  } else if (payload.pageCount) {
    (designData as any).pageCount = payload.pageCount;
  }

  const result = await UserDesign.create(designData);

  if (pages && pages.length > 0) {
    const cloudUrl = await saveJsonToCloud(
      result._id.toString(),
      pages,
      result.userId.toString(),
    );
    result.cloudJsonUrl = cloudUrl;
    await result.save();
  }

  if (result && tempDesignId) {
    try {
      await Media.updateMany(
        { templateId: tempDesignId, uploadedBy: payload.userId.toString() },
        { $set: { templateId: result._id.toString() } },
      );
    } catch (err) {
      console.error('Failed to migrate temp media references:', err);
    }
  }

  return result;
};

const getUserDesigns = async (userId: string) => {
  const result = await UserDesign.find({
    userId,
    isOrderSnapshot: { $ne: true },
  })
    .select('-pages.canvasData')
    .sort({ createdAt: -1 })
    .lean();

  const orderFilter = {
    userId,
    paymentStatus: 'Paid',
    status: { $ne: 'Refunded' },
  };
  const orderedDesignIds = [
    ...(await Order.distinct('items.designId', orderFilter)),
    ...(await Order.distinct('items.sourceDesignId', orderFilter)),
  ];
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
    result.pages = await readDesignJson(
      result.cloudJsonUrl,
      result.userId.toString(),
    );
  }

  return result;
};

const updateUserDesign = async (
  id: string,
  userId: string,
  payload: Partial<IUserDesign>,
  role?: string,
) => {
  if (!Types.ObjectId.isValid(id)) {
    throw new ApiError(StatusCodes.BAD_REQUEST, 'Invalid design ID');
  }

  const isAdmin = role === USER_ROLES.SUPER_ADMIN || role === USER_ROLES.ADMIN;
  const query = isAdmin ? { _id: id } : { _id: id, userId };
  const design = await UserDesign.findOne(query);
  if (!design) {
    throw new ApiError(StatusCodes.NOT_FOUND, 'Design not found');
  }

  const isOrdered = await Order.findOne({
    $or: [{ 'items.designId': id }, { 'items.sourceDesignId': id }],
    paymentStatus: 'Paid',
    status: { $ne: 'Refunded' },
  });
  // Normal users cannot edit ordered designs, but admins can adjust them for printing
  if ((isOrdered || design.isOrderSnapshot) && !isAdmin) {
    throw new ApiError(
      StatusCodes.CONFLICT,
      'This design has already been ordered and cannot be edited.',
    );
  }

  payload = designFields.partial().parse(payload);
  if (payload.pages && payload.pages.length > 0) {
    const ownerUserId = design.userId ? design.userId.toString() : userId;
    const cloudUrl = await saveJsonToCloud(id, payload.pages, ownerUserId);
    payload.cloudJsonUrl = cloudUrl;
    payload.pageCount = payload.pages.length;
    payload.pages = [];
  }

  const result = await UserDesign.findByIdAndUpdate(
    id,
    { $set: payload },
    { new: true, runValidators: true },
  );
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
      'This design is in your cart. Remove it from the cart first before deleting.',
    );
  }

  // Check if design is ordered
  const isOrdered = await Order.findOne({
    $or: [{ 'items.designId': id }, { 'items.sourceDesignId': id }],
    paymentStatus: 'Paid',
    status: { $ne: 'Refunded' },
  });
  if ((isOrdered || design.isOrderSnapshot) && !isAdmin) {
    throw new ApiError(
      StatusCodes.CONFLICT,
      'This design has already been ordered and cannot be deleted.',
    );
  }

  const result = await UserDesign.findByIdAndDelete(id);

  if (result && result.cloudJsonUrl) {
    try {
      if (result.cloudJsonUrl.includes('/uploads/')) {
        const filePath = localDesignPath(
          result.cloudJsonUrl,
          result.userId.toString(),
        );
        const shared = await UserDesign.exists({
          cloudJsonUrl: result.cloudJsonUrl,
        });
        if (filePath && !shared && fs.existsSync(filePath)) {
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

  const pages = design.cloudJsonUrl
    ? await readDesignJson(design.cloudJsonUrl, userId)
    : design.pages;
  const parsed = designFields.parse({
    ...design,
    pages,
    title: `${design.title || 'Untitled'} (Copy)`,
  });
  const newDesign = await createUserDesign({
    ...parsed,
    userId: design.userId,
  });
  return newDesign;
};

export const UserDesignService = {
  createUserDesign,
  getUserDesigns,
  getUserDesignById,
  updateUserDesign,
  deleteUserDesign,
  duplicateUserDesign,
  createOrderSnapshot: async (id: string, userId: string) => {
    const copy = await duplicateUserDesign(id, userId);
    copy.isOrderSnapshot = true;
    copy.title = copy.title.replace(/ \(Copy\)$/, '');
    await copy.save();
    return copy;
  },
};
