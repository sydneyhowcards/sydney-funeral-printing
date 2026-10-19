import express from 'express';
import { authRateLimit } from '../../middlewares/authRateLimit';
import { USER_ROLES } from '@sfp/shared-types';
import auth from '../../middlewares/auth';
import validateRequest from '../../middlewares/validateRequest';
import { AuthController } from './auth.controller';
import { AuthValidation } from './auth.validation';

const router = express.Router();
router.use(authRateLimit);

router.post(
  '/login',
  validateRequest(AuthValidation.createLoginZodSchema),
  AuthController.loginUser,
);

router.post(
  '/refresh',
  validateRequest(AuthValidation.createRefreshTokenZodSchema),
  AuthController.refreshToken,
);

router.post(
  '/forget-password',
  validateRequest(AuthValidation.createForgetPasswordZodSchema),
  AuthController.forgetPassword,
);

router.post(
  '/verify-email',
  validateRequest(AuthValidation.createVerifyEmailZodSchema),
  AuthController.verifyEmail,
);

router.post(
  '/resend-verify-email',
  validateRequest(AuthValidation.createResendVerifyEmailZodSchema),
  AuthController.resendVerifyEmail,
);

router.post(
  '/reset-password',
  validateRequest(AuthValidation.createResetPasswordZodSchema),
  AuthController.resetPassword,
);

router.post(
  '/change-password',
  auth(
    USER_ROLES.SUPER_ADMIN,
    USER_ROLES.ADMIN,
    USER_ROLES.EDITOR,
    USER_ROLES.USER,
  ),
  validateRequest(AuthValidation.createChangePasswordZodSchema),
  AuthController.changePassword,
);

export const AuthRoutes = router;
