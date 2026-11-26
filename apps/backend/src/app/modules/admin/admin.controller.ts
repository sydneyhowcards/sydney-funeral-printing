import { NextFunction, Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import catchAsync from '../../../shared/catchAsync';
import sendResponse from '../../../shared/sendResponse';
import { AdminService } from './admin.service';

const getAdmins = catchAsync(async (req: Request, res: Response) => {
  const result = await AdminService.getAdminsFromDB();

  sendResponse(res, {
    success: true,
    statusCode: StatusCodes.OK,
    message: 'Admins retrieved successfully',
    data: result,
  });
});

const createAdmin = catchAsync(
  async (req: Request, res: Response, _next: NextFunction) => {
    const result = await AdminService.createAdminToDB(req.body, req.user);

    sendResponse(res, {
      success: true,
      statusCode: StatusCodes.CREATED,
      message: 'Admin created successfully',
      data: result,
    });
  },
);

const updateAdmin = catchAsync(
  async (req: Request, res: Response, _next: NextFunction) => {
    const { id } = req.params;
    const result = await AdminService.updateAdminToDB(id, req.body, req.user);

    sendResponse(res, {
      success: true,
      statusCode: StatusCodes.OK,
      message: 'Admin updated successfully',
      data: result,
    });
  },
);

const deleteAdmin = catchAsync(
  async (req: Request, res: Response, _next: NextFunction) => {
    const { id } = req.params;
    const result = await AdminService.deleteAdminFromDB(id, req.user);

    sendResponse(res, {
      success: true,
      statusCode: StatusCodes.OK,
      message: 'Admin deleted successfully',
      data: result,
    });
  },
);

export const AdminController = {
  getAdmins,
  createAdmin,
  updateAdmin,
  deleteAdmin,
};
