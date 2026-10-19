import express, { NextFunction, Request, Response } from 'express';
import { cleanupFailedUploads } from '../../middlewares/cleanupUploads';
import { USER_ROLES } from '@sfp/shared-types';
import auth from '../../middlewares/auth';
import fileUploadHandler from '../../middlewares/fileUploadHandler';
import { authRateLimit } from '../../middlewares/authRateLimit';
import validateRequest from '../../middlewares/validateRequest';
import { UserController } from './user.controller';
import { UserValidation } from './user.validation';
const router = express.Router();

router
  .route('/profile')
  .get(
    auth(
      USER_ROLES.SUPER_ADMIN,
      USER_ROLES.ADMIN,
      USER_ROLES.EDITOR,
      USER_ROLES.USER,
    ),
    UserController.getUserProfile,
  )
  .patch(
    auth(
      USER_ROLES.SUPER_ADMIN,
      USER_ROLES.ADMIN,
      USER_ROLES.EDITOR,
      USER_ROLES.USER,
    ),
    cleanupFailedUploads,
    fileUploadHandler(),
    (req: Request, res: Response, next: NextFunction) => {
      try {
        const input = req.body.data ? JSON.parse(req.body.data) : req.body;
        req.body = UserValidation.updateUserZodSchema.parse(input);
        return UserController.updateProfile(req, res, next);
      } catch (error) {
        return next(error);
      }
    },
  );

router
  .route('/register')
  .post(
    authRateLimit,
    validateRequest(UserValidation.createUserZodSchema),
    UserController.createUser,
  );

export const UserRoutes = router;
