import { Request, Response } from 'express';
import catchAsync from '../../../shared/catchAsync';
import sendResponse from '../../../shared/sendResponse';
import { StatusCodes } from 'http-status-codes';
import { UserDesignService } from './userDesign.service';

const createUserDesign = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user.id;
  const result = await UserDesignService.createUserDesign({ ...req.body, userId });
  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: 'Design saved successfully',
    data: result,
  });
});

const getUserDesigns = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user.id;
  const result = await UserDesignService.getUserDesigns(userId);
  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: 'User designs retrieved successfully',
    data: result,
  });
});

const getUserDesignById = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.params;
  const userId = req.user.id;
  const role = req.user.role;
  const result = await UserDesignService.getUserDesignById(id, userId, role);
  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: 'User design retrieved successfully',
    data: result,
  });
});

const updateUserDesign = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.params;
  const userId = req.user.id;
  const role = req.user.role;
  const result = await UserDesignService.updateUserDesign(id, userId, req.body, role);
  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: 'User design updated successfully',
    data: result,
  });
});

const deleteUserDesign = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.params;
  const userId = req.user.id;
  const role = req.user.role;
  const result = await UserDesignService.deleteUserDesign(id, userId, role);
  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: 'User design deleted successfully',
    data: result,
  });
});

const duplicateUserDesign = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.params;
  const userId = req.user.id;
  const result = await UserDesignService.duplicateUserDesign(id, userId);
  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: 'User design duplicated successfully',
    data: result,
  });
});

export const UserDesignController = {
  createUserDesign,
  getUserDesigns,
  getUserDesignById,
  updateUserDesign,
  deleteUserDesign,
  duplicateUserDesign,
};
