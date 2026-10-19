import { StatusCodes } from 'http-status-codes';
import { USER_ROLES } from '@sfp/shared-types';
import ApiError from '../../../errors/ApiError';
import { User } from '../user/user.model';
import { IUser } from '../user/user.interface';
import bcrypt from 'bcryptjs';
import config from '../../../config';

const getAdminsFromDB = async (): Promise<IUser[]> => {
  const admins = await User.find({
    role: {
      $in: [USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN, USER_ROLES.EDITOR],
    },
    status: { $ne: 'delete' },
  }).sort({ createdAt: -1 });
  return admins;
};

const createAdminToDB = async (payload: Partial<IUser>): Promise<IUser> => {
  // Validate role
  if (
    ![USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN, USER_ROLES.EDITOR].includes(
      payload.role as any,
    )
  ) {
    throw new ApiError(StatusCodes.BAD_REQUEST, 'Invalid role');
  }

  const createdAdmin = await User.create(payload);
  if (!createdAdmin) {
    throw new ApiError(StatusCodes.BAD_REQUEST, 'Failed to create admin');
  }

  return createdAdmin;
};

const updateAdminToDB = async (
  id: string,
  payload: Partial<IUser>,
): Promise<IUser | null> => {
  const isExistUser = await User.findById(id);
  if (!isExistUser) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Admin doesn't exist!");
  }

  // Prevent changing to non-admin roles
  if (
    payload.role &&
    ![USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN, USER_ROLES.EDITOR].includes(
      payload.role as any,
    )
  ) {
    throw new ApiError(
      StatusCodes.BAD_REQUEST,
      'Cannot change role to non-admin role',
    );
  }

  // Hash password if updating
  if (payload.password) {
    payload.password = await bcrypt.hash(
      payload.password,
      Number(config.bcrypt_salt_rounds),
    );
  }

  const { name, email, role, password, verified } = payload;
  const fields = Object.fromEntries(
    Object.entries({ name, email, role, password, verified }).filter(
      ([, value]) => value !== undefined,
    ),
  );
  const updatedAdmin = await User.findOneAndUpdate(
    { _id: id },
    { $set: fields, $inc: { tokenVersion: 1 } },
    {
      runValidators: true,
      new: true,
    },
  );

  return updatedAdmin;
};

const deleteAdminFromDB = async (id: string): Promise<IUser | null> => {
  const isExistUser = await User.findById(id);
  if (!isExistUser) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Admin doesn't exist!");
  }

  const deletedAdmin = await User.findOneAndUpdate(
    { _id: id },
    { $set: { status: 'delete' }, $inc: { tokenVersion: 1 } },
    { new: true },
  );

  return deletedAdmin;
};

export const AdminService = {
  getAdminsFromDB,
  createAdminToDB,
  updateAdminToDB,
  deleteAdminFromDB,
};
