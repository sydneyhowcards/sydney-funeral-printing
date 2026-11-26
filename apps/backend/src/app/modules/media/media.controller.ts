import { Request, Response } from 'express';
import { Types } from 'mongoose';
import catchAsync from '../../../shared/catchAsync';
import sendResponse from '../../../shared/sendResponse';
import httpStatus from 'http-status';
import ApiError from '../../../errors/ApiError';
import { MediaService } from './media.service';

const uploadMedia = catchAsync(async (req: Request, res: Response) => {
  if (!req.file) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'No file provided');
  }

  const hostUrl = `${req.protocol}://${req.get('host')}`;
  const templateId = req.body.templateId; // Optional
  const result = await MediaService.uploadMedia(
    req.file,
    hostUrl,
    templateId,
    req.user.id,
    req.user.role,
  );

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: 'Media uploaded successfully',
    data: result,
  });
});

const getAllMedia = catchAsync(async (req: Request, res: Response) => {
  const templateId = req.query.templateId as string | undefined;
  const result = await MediaService.getAllMedia(
    templateId,
    req.user.id,
    req.user.role,
  );

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: 'Media retrieved successfully',
    data: result,
  });
});

const deleteMedia = catchAsync(async (req: Request, res: Response) => {
  if (!Types.ObjectId.isValid(req.params.id)) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid media id');
  }
  const result = await MediaService.deleteMedia(
    req.params.id,
    req.user.id,
    req.user.role,
  );

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: 'Media deleted successfully',
    data: result,
  });
});

export const MediaController = {
  uploadMedia,
  getAllMedia,
  deleteMedia,
};
