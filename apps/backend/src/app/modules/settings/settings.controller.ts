import { Request, Response } from 'express';
import catchAsync from '../../../shared/catchAsync';
import sendResponse from '../../../shared/sendResponse';
import httpStatus from 'http-status';
import { SettingsService } from './settings.service';

// getPublicSettings(), not getSettings() — the raw document holds live S3/R2/
// imgbb credentials and must never be serialised to a response.
const getSettings = catchAsync(async (req: Request, res: Response) => {
  const result = await SettingsService.getPublicSettings();

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: 'Settings retrieved successfully',
    data: result,
  });
});

const updateSettings = catchAsync(async (req: Request, res: Response) => {
  const result = await SettingsService.updateSettings(req.body);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: 'Settings updated successfully',
    data: result,
  });
});

export const SettingsController = {
  getSettings,
  updateSettings,
};
