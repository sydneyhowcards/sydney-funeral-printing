import express from 'express';
import { UserDesignController } from './userDesign.controller';
import auth from '../../middlewares/auth';
import { USER_ROLES } from '@sfp/shared-types';

const router = express.Router();

router.post(
  '/',
  auth(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN, USER_ROLES.USER),
  UserDesignController.createUserDesign
);

router.get(
  '/',
  auth(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN, USER_ROLES.USER),
  UserDesignController.getUserDesigns
);

router.get(
  '/:id',
  auth(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN, USER_ROLES.USER),
  UserDesignController.getUserDesignById
);

router.patch(
  '/:id',
  auth(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN, USER_ROLES.USER),
  UserDesignController.updateUserDesign
);

router.delete(
  '/:id',
  auth(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN, USER_ROLES.USER),
  UserDesignController.deleteUserDesign
);

router.post(
  '/:id/duplicate',
  auth(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN, USER_ROLES.USER),
  UserDesignController.duplicateUserDesign
);

export const UserDesignRoutes = router;
