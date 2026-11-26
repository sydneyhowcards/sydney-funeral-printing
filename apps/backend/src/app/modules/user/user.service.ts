import { StatusCodes } from 'http-status-codes';
import { JwtPayload } from 'jsonwebtoken';
import { USER_ROLES } from '@sfp/shared-types';
import ApiError from '../../../errors/ApiError';
import { emailHelper } from '../../../helpers/emailHelper';
import { emailTemplate } from '../../../shared/emailTemplate';
import unlinkFile from '../../../shared/unlinkFile';
import generateOTP from '../../../util/generateOTP';
import { createSessionTokens } from '../auth/auth.service';
import { IUser } from './user.interface';
import { User } from './user.model';
import { UserValidation } from './user.validation';
import { debug } from '../../../shared/debug';

const createUserToDB = async (
  payload: Partial<IUser>,
): Promise<Partial<IUser>> => {
  //set role
  const parsed = UserValidation.createUserZodSchema.parse({
    body: payload,
  }).body;
  const createUser = await User.create({
    ...parsed,
    role: USER_ROLES.USER,
    verified: false,
    tokenVersion: 0,
  });
  if (!createUser) {
    throw new ApiError(StatusCodes.BAD_REQUEST, 'Failed to create user');
  }

  //save OTP before dispatching email so concurrent verification works immediately
  const otp = generateOTP();
  debug('user.register.otp_created', { email: createUser.email });
  const authentication = {
    attempts: 0,
    oneTimeCode: otp,
    expireAt: new Date(Date.now() + 3 * 60000),
  };
  await User.findOneAndUpdate(
    { _id: createUser._id },
    { $set: { authentication } },
  );
  debug('user.register.otp_saved', { email: createUser.email });

  const values = {
    name: createUser.name,
    otp: otp,
    email: createUser.email!,
  };
  const createAccountTemplate = emailTemplate.createAccount(values);
  await emailHelper.sendEmail(createAccountTemplate);
  debug('user.register.email_send_attempt', { email: createUser.email });

  return createUser;
};

const getUserProfileFromDB = async (
  user: JwtPayload,
): Promise<Partial<IUser>> => {
  const { id } = user;
  const isExistUser = await User.isExistUserById(id);
  if (!isExistUser) {
    throw new ApiError(StatusCodes.BAD_REQUEST, "User doesn't exist!");
  }

  return isExistUser;
};

const updateProfileToDB = async (
  user: JwtPayload,
  payload: Partial<IUser>,
): Promise<Partial<IUser | null>> => {
  const { id } = user;
  const isExistUser = await User.isExistUserById(id);
  if (!isExistUser) {
    throw new ApiError(StatusCodes.BAD_REQUEST, "User doesn't exist!");
  }

  const editable = UserValidation.updateUserZodSchema.parse(payload);
  // Changing the login address needs a separate verified-email flow.
  if (editable.email && editable.email !== isExistUser.email) {
    throw new ApiError(
      StatusCodes.BAD_REQUEST,
      'Email changes require verification.',
    );
  }

  if (
    editable.image &&
    !new RegExp(`^(/uploads)?/image/${id}-[0-9]+-[a-zA-Z0-9]+\\.(png|jpe?g|webp)$`).test(editable.image)
  ) {
    throw new ApiError(400, 'Use a profile image upload');
  }

  const { shippingAddress, ...restEditable } = editable;
  const setFields: Record<string, unknown> = { ...restEditable };
  if (shippingAddress && typeof shippingAddress === 'object') {
    for (const [key, val] of Object.entries(shippingAddress)) {
      if (val !== undefined) {
        setFields[`shippingAddress.${key}`] = val;
      }
    }
  }

  const updateDoc = await User.findOneAndUpdate(
    { _id: id },
    { $set: setFields },
    {
      runValidators: true,
      new: true,
    },
  );

  if (payload.image && isExistUser.image && payload.image !== isExistUser.image)
    unlinkFile(isExistUser.image);
  return updateDoc;
};

const requestEmailChangeToDB = async (
  claims: JwtPayload,
  newEmail: string,
): Promise<{ pendingEmail: string }> => {
  const normalizedEmail = newEmail.trim().toLowerCase();
  const user = await User.findById(claims.id);
  if (!user || user.status !== 'active') {
    throw new ApiError(StatusCodes.BAD_REQUEST, "User doesn't exist!");
  }

  if (normalizedEmail === user.email.toLowerCase()) {
    throw new ApiError(
      StatusCodes.BAD_REQUEST,
      'This is already your current email address',
    );
  }

  const existing = await User.findOne({
    email: normalizedEmail,
    _id: { $ne: claims.id },
  });
  if (existing) {
    throw new ApiError(
      StatusCodes.CONFLICT,
      'An account with this email already exists',
    );
  }

  const otp = generateOTP();
  await User.updateOne(
    { _id: claims.id, status: 'active' },
    {
      $set: {
        pendingEmailChange: {
          email: normalizedEmail,
          oneTimeCode: otp,
          expireAt: new Date(Date.now() + 3 * 60000),
          attempts: 0,
        },
      },
    },
  );
  debug('user.email_change.otp_saved', { userId: claims.id });

  await emailHelper.sendEmail(
    emailTemplate.verifyEmailChange({
      name: user.name,
      email: normalizedEmail,
      otp,
    }),
  );

  return { pendingEmail: normalizedEmail };
};

const verifyEmailChangeToDB = async (
  claims: JwtPayload,
  { newEmail, oneTimeCode }: { newEmail: string; oneTimeCode: number },
) => {
  const normalizedEmail = newEmail.trim().toLowerCase();
  const user = await User.findOneAndUpdate(
    {
      _id: claims.id,
      status: 'active',
      'pendingEmailChange.email': normalizedEmail,
      'pendingEmailChange.expireAt': { $gt: new Date() },
      'pendingEmailChange.attempts': { $lt: 5 },
    },
    { $inc: { 'pendingEmailChange.attempts': 1 } },
    { new: true },
  ).select('+pendingEmailChange');

  if (
    !user ||
    !oneTimeCode ||
    user.pendingEmailChange?.oneTimeCode !== oneTimeCode
  ) {
    throw new ApiError(
      StatusCodes.BAD_REQUEST,
      'Invalid or expired verification code',
    );
  }

  const existing = await User.findOne({
    email: normalizedEmail,
    _id: { $ne: claims.id },
  });
  if (existing) {
    throw new ApiError(
      StatusCodes.CONFLICT,
      'An account with this email already exists',
    );
  }

  let updatedUser;
  try {
    updatedUser = await User.findOneAndUpdate(
      {
        _id: claims.id,
        status: 'active',
        'pendingEmailChange.email': normalizedEmail,
        'pendingEmailChange.oneTimeCode': oneTimeCode,
        'pendingEmailChange.expireAt': { $gt: new Date() },
        'pendingEmailChange.attempts': { $lte: 5 },
      },
      {
        $set: { email: normalizedEmail, verified: true },
        $unset: { pendingEmailChange: 1 },
        $inc: { tokenVersion: 1 },
      },
      { new: true },
    );
  } catch (error: unknown) {
    if ((error as { code?: number })?.code === 11000) {
      throw new ApiError(
        StatusCodes.CONFLICT,
        'An account with this email already exists',
      );
    }
    throw error;
  }

  if (!updatedUser) {
    throw new ApiError(StatusCodes.BAD_REQUEST, 'Verification code already used');
  }

  const tokens = createSessionTokens({
    _id: updatedUser._id,
    email: updatedUser.email,
    role: updatedUser.role,
    tokenVersion: updatedUser.tokenVersion,
  });

  return {
    user: updatedUser,
    ...tokens,
  };
};

export const UserService = {
  createUserToDB,
  getUserProfileFromDB,
  updateProfileToDB,
  requestEmailChangeToDB,
  verifyEmailChangeToDB,
};
