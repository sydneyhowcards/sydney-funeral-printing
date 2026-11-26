import { Request, Response } from 'express';
import httpStatus from 'http-status-codes';
import catchAsync from '../../../shared/catchAsync';
import sendResponse from '../../../shared/sendResponse';
import { ITemplate } from './template.interface';
import { TemplateService } from './template.service';
import { ROLE_GROUPS } from '@sfp/shared-types';
import ApiError from '../../../errors/ApiError';

const createTemplate = catchAsync(async (req: Request, res: Response) => {
  const result = await TemplateService.createTemplate(req.body);

  sendResponse<ITemplate>(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: 'Template created/updated successfully',
    data: result,
  });
});

const getAllTemplates = catchAsync(async (req: Request, res: Response) => {
  const result = await TemplateService.getAllTemplates(
    req.query,
    ROLE_GROUPS.designers.some(role => role === req.user?.role),
  );

  sendResponse<ITemplate[]>(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: 'Templates retrieved successfully',
    data: result,
  });
});

const getSingleTemplate = catchAsync(async (req: Request, res: Response) => {
  const id = req.params.id;
  const result = await TemplateService.getSingleTemplate(id);
  if (
    !result ||
    (result.isPublic === false &&
      !ROLE_GROUPS.designers.some(role => role === req.user?.role))
  )
    throw new ApiError(404, 'Template not found');

  sendResponse<ITemplate | null>(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: 'Template retrieved successfully',
    data: result,
  });
});

const updateTemplate = catchAsync(async (req: Request, res: Response) => {
  const id = req.params.id;
  const updatedData = req.body;

  const result = await TemplateService.updateTemplate(id, updatedData);
  if (!result) throw new ApiError(404, 'Template not found');

  sendResponse<ITemplate | null>(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: 'Template updated successfully',
    data: result,
  });
});

const deleteTemplate = catchAsync(async (req: Request, res: Response) => {
  const id = req.params.id;
  const result = await TemplateService.deleteTemplate(id);
  if (!result) throw new ApiError(404, 'Template not found');

  sendResponse<ITemplate | null>(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: 'Template deleted successfully',
    data: result,
  });
});

export const TemplateController = {
  createTemplate,
  getAllTemplates,
  getSingleTemplate,
  updateTemplate,
  deleteTemplate,
};
