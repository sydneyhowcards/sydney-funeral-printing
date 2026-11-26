import { StatusCodes } from 'http-status-codes';
import { JwtPayload } from 'jsonwebtoken';
import { Types } from 'mongoose';
import { USER_ROLES } from '@sfp/shared-types';
import ApiError from '../../../errors/ApiError';
import { User } from '../user/user.model';
import { IUser } from '../user/user.interface';
import bcrypt from 'bcryptjs';
import config from '../../../config';

const ADMIN_ROLES = [
  USER_ROLES.SUPER_ADMIN,
  USER_ROLES.ADMIN,
  USER_ROLES.EDITOR,
] as const;

const isAdminRole = (role: unknown): role is (typeof ADMIN_ROLES)[number] =>
  ADMIN_ROLES.includes(role as (typeof ADMIN_ROLES)[number]);

const getAdminsFromDB = async (): Promise<IUser[]> => {
  const admins = await User.find({
    role: { $in: [...ADMIN_ROLES] },
    status: { $ne: 'delete' },
  }).sort({ createdAt: -1 });
  return admins;
};

const createAdminToDB = async (
  payload: Partial<IUser>,
  actor?: JwtPayload,
): Promise<IUser> => {
  if (!isAdminRole(payload.role)) {
    throw new ApiError(StatusCodes.BAD_REQUEST, 'Invalid role');
  }

  if (
    payload.role === USER_ROLES.SUPER_ADMIN &&
    actor?.role !== USER_ROLES.SUPER_ADMIN
  ) {
    throw new ApiError(
      StatusCodes.FORBIDDEN,
      'Only a Super Admin can create a Super Admin account',
    );
  }

  if (
    !payload.password ||
    payload.password.length < 8 ||
    Buffer.byteLength(payload.password, 'utf8') > 72
  ) {
    throw new ApiError(
      StatusCodes.BAD_REQUEST,
      'Password must be between 8 and 72 bytes',
    );
  }

  const createdAdmin = await User.create({
    name: payload.name,
    email: payload.email?.trim().toLowerCase(),
    password: payload.password,
    role: payload.role,
    status: payload.status === 'inactive' ? 'inactive' : 'active',
    verified: true,
    tokenVersion: 0,
  });
  if (!createdAdmin) {
    throw new ApiError(StatusCodes.BAD_REQUEST, 'Failed to create admin');
  }

  return createdAdmin;
};

const updateAdminToDB = async (
  id: string,
  payload: Partial<IUser>,
  actor?: JwtPayload,
): Promise<IUser | null> => {
  if (!Types.ObjectId.isValid(id)) {
    throw new ApiError(StatusCodes.BAD_REQUEST, 'Invalid admin ID');
  }

  const isExistUser = await User.findById(id);
  if (!isExistUser || !isAdminRole(isExistUser.role)) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Admin doesn't exist!");
  }

  if (
    (isExistUser.role === USER_ROLES.SUPER_ADMIN ||
      payload.role === USER_ROLES.SUPER_ADMIN) &&
    actor?.role !== USER_ROLES.SUPER_ADMIN
  ) {
    throw new ApiError(
      StatusCodes.FORBIDDEN,
      'Only a Super Admin can modify a Super Admin account',
    );
  }

  if (payload.role && !isAdminRole(payload.role)) {
    throw new ApiError(
      StatusCodes.BAD_REQUEST,
      'Cannot change role to non-admin role',
    );
  }

  let hashedPassword: string | undefined;
  if (payload.password !== undefined) {
    if (
      payload.password.length < 8 ||
      Buffer.byteLength(payload.password, 'utf8') > 72
    ) {
      throw new ApiError(
        StatusCodes.BAD_REQUEST,
        'Password must be between 8 and 72 bytes',
      );
    }
    hashedPassword = await bcrypt.hash(
      payload.password,
      Number(config.bcrypt_salt_rounds),
    );
  }

  const normalizedEmail = payload.email
    ? payload.email.trim().toLowerCase()
    : undefined;
  if (normalizedEmail && normalizedEmail !== isExistUser.email) {
    const duplicate = await User.findOne({
      email: normalizedEmail,
      _id: { $ne: id },
    });
    if (duplicate) {
      throw new ApiError(StatusCodes.CONFLICT, 'Email already exist!');
    }
  }

  const fields = Object.fromEntries(
    Object.entries({
      name: payload.name,
      email: normalizedEmail,
      role: payload.role,
      password: hashedPassword,
      status: payload.status,
      verified: payload.verified,
    }).filter(([, value]) => value !== undefined),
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

const deleteAdminFromDB = async (
  id: string,
  actor?: JwtPayload,
): Promise<IUser | null> => {
  if (!Types.ObjectId.isValid(id)) {
    throw new ApiError(StatusCodes.BAD_REQUEST, 'Invalid admin ID');
  }

  if (actor?.id && String(actor.id) === String(id)) {
    throw new ApiError(
      StatusCodes.BAD_REQUEST,
      'You cannot delete your own account',
    );
  }

  const isExistUser = await User.findById(id);
  if (!isExistUser || !isAdminRole(isExistUser.role)) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Admin doesn't exist!");
  }

  if (
    isExistUser.role === USER_ROLES.SUPER_ADMIN &&
    actor?.role !== USER_ROLES.SUPER_ADMIN
  ) {
    throw new ApiError(
      StatusCodes.FORBIDDEN,
      'Only a Super Admin can delete a Super Admin account',
    );
  }

  if (isExistUser.role === USER_ROLES.SUPER_ADMIN) {
    const activeSuperAdmins = await User.countDocuments({
      role: USER_ROLES.SUPER_ADMIN,
      status: { $ne: 'delete' },
      _id: { $ne: id },
    });
    if (activeSuperAdmins === 0) {
      throw new ApiError(
        StatusCodes.CONFLICT,
        'Cannot delete the last remaining Super Admin',
      );
    }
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
