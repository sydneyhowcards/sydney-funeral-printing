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

const authenticatedAccounts = auth(
  USER_ROLES.SUPER_ADMIN,
  USER_ROLES.ADMIN,
  USER_ROLES.EDITOR,
  USER_ROLES.USER,
);

router
  .route('/profile')
  .get(authenticatedAccounts, UserController.getUserProfile)
  .patch(
    authenticatedAccounts,
    cleanupFailedUploads,
    fileUploadHandler(),
    (req: Request, res: Response, next: NextFunction) => {
      try {
        let input = req.body;
        if (typeof req.body?.data === 'string') {
          try {
            input = JSON.parse(req.body.data);
          } catch {
            res.status(400).json({
              success: false,
              message: 'Invalid profile payload JSON',
            });
            return;
          }
        }
        req.body = UserValidation.updateUserZodSchema.parse(input);
        return UserController.updateProfile(req, res, next);
      } catch (error) {
        return next(error);
      }
    },
  );

router.post(
  '/email-change/request',
  authenticatedAccounts,
  authRateLimit,
  validateRequest(UserValidation.requestEmailChangeZodSchema),
  UserController.requestEmailChange,
);

router.post(
  '/email-change/verify',
  authenticatedAccounts,
  authRateLimit,
  validateRequest(UserValidation.verifyEmailChangeZodSchema),
  UserController.verifyEmailChange,
);

router
  .route('/register')
  .post(
    authRateLimit,
    validateRequest(UserValidation.createUserZodSchema),
    UserController.createUser,
  );

export const UserRoutes = router;
