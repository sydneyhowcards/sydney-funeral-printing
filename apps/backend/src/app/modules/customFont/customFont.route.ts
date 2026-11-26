import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { StatusCodes } from 'http-status-codes';
import { CustomFont } from './customFont.model';
import auth from '../../middlewares/auth';
import { ROLE_GROUPS } from '@sfp/shared-types';
import validateRequest from '../../middlewares/validateRequest';
import catchAsync from '../../../shared/catchAsync';
import ApiError from '../../../errors/ApiError';

const fontNameRegex = /^[a-zA-Z0-9\s+'-]{1,60}$/;

const addFontSchema = z.object({
  body: z.object({
    name: z
      .string({ required_error: 'Font name is required' })
      .trim()
      .min(1, 'Font name cannot be empty')
      .max(60, 'Font name cannot exceed 60 characters')
      .regex(fontNameRegex, 'Font name contains invalid characters'),
    category: z
      .enum(['script', 'serif', 'sans', 'display', 'mono'], {
        required_error: 'Valid font category is required',
      })
      .default('script'),
  }),
});

export const CustomFontRoutes = Router();

// Public: Get all custom fonts
CustomFontRoutes.get(
  '/',
  catchAsync(async (_req, res) => {
    const fonts = await CustomFont.find()
      .sort({ createdAt: -1 })
      .lean();

    res.set('Cache-Control', 'no-store').json({
      success: true,
      data: fonts,
    });
  }),
);

// Admin-only: Add a new custom font
CustomFontRoutes.post(
  '/',
  auth(...ROLE_GROUPS.administrators),
  validateRequest(addFontSchema),
  catchAsync(async (req, res) => {
    const { name, category } = req.body;
    const trimmedName = name.trim();

    // Check for existing font case-insensitively
    const existing = await CustomFont.findOne({
      name: { $regex: new RegExp(`^${trimmedName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
    }).lean();

    if (existing) {
      throw new ApiError(
        StatusCodes.CONFLICT,
        `Font "${trimmedName}" is already in the font library`,
      );
    }

    const newFont = await CustomFont.create({
      name: trimmedName,
      category,
      addedBy: req.user?.id || req.user?.userId,
    });

    res.status(StatusCodes.CREATED).json({
      success: true,
      message: `Font "${trimmedName}" added successfully`,
      data: newFont,
    });
  }),
);

// Admin-only: Delete a custom font
CustomFontRoutes.delete(
  '/:id',
  auth(...ROLE_GROUPS.administrators),
  catchAsync(async (req, res) => {
    const { id } = req.params;

    const deleted = Types.ObjectId.isValid(id)
      ? await CustomFont.findByIdAndDelete(id).lean()
      : null;
    if (!deleted) {
      // Also allow deleting by font name if id was passed as name
      const deletedByName = await CustomFont.findOneAndDelete({ name: id }).lean();
      if (!deletedByName) {
        throw new ApiError(StatusCodes.NOT_FOUND, 'Font not found');
      }
    }

    res.status(StatusCodes.OK).json({
      success: true,
      message: 'Font removed from library successfully',
    });
  }),
);
