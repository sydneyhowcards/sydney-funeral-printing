import bcrypt from 'bcryptjs';
import { StatusCodes } from 'http-status-codes';
import { JwtPayload } from 'jsonwebtoken';
import type { StringValue } from 'ms';
import config from '../../../config';
import ApiError from '../../../errors/ApiError';
import { emailHelper } from '../../../helpers/emailHelper';
import { jwtHelper } from '../../../helpers/jwtHelper';
import { requireCurrentSession } from '../../../helpers/sessionHelper';
import { emailTemplate } from '../../../shared/emailTemplate';
import {
  IAuthResetPassword,
  IChangePassword,
  ILoginData,
  IVerifyEmail,
} from '../../../types/auth';
import cryptoToken from '../../../util/cryptoToken';
import generateOTP from '../../../util/generateOTP';
import { ResetToken } from '../resetToken/resetToken.model';
import { User } from '../user/user.model';

export const createSessionTokens = (user: {
  _id: unknown;
  email: string;
  role: string;
  tokenVersion?: number;
}) => {
  const basePayload = {
    id: user._id,
    email: user.email,
    role: user.role,
    tokenVersion: user.tokenVersion ?? 0,
  };
  return {
    accessToken: jwtHelper.createToken(
      { ...basePayload, tokenType: 'access' },
      config.jwt.jwt_secret,
      config.jwt.jwt_expire_in as StringValue,
    ),
    refreshToken: jwtHelper.createToken(
      { ...basePayload, tokenType: 'refresh' },
      config.jwt.jwt_refresh_secret,
      config.jwt.jwt_refresh_expire_in as StringValue,
    ),
  };
};

const loginUserFromDB = async ({ email, password, portal }: ILoginData) => {
  const user = await User.findOne({ email }).select('+password');
  if (
    !user ||
    !password ||
    !(await User.isMatchPassword(password, user.password))
  ) {
    throw new ApiError(
      StatusCodes.UNAUTHORIZED,
      'Email or password is incorrect',
    );
  }
  if (!user.verified || user.status !== 'active') {
    throw new ApiError(
      StatusCodes.FORBIDDEN,
      'Please verify an active account before signing in',
    );
  }
  if (portal === 'user' && user.role !== 'USER') {
    throw new ApiError(
      StatusCodes.FORBIDDEN,
      'Admin accounts must sign in via the admin login portal',
    );
  }
  if (portal === 'admin' && user.role === 'USER') {
    throw new ApiError(
      StatusCodes.FORBIDDEN,
      'Unauthorized. Only admins can access this portal',
    );
  }
  return createSessionTokens(user);
};

const sendCode = async (email: string, registration: boolean) => {
  const user = await User.findOne({ email, status: 'active' });
  if (!user || (registration && user.verified)) return;
  const otp = generateOTP();
  await User.updateOne(
    { _id: user._id },
    {
      $set: {
        authentication: {
          oneTimeCode: otp,
          expireAt: new Date(Date.now() + 3 * 60000),
          attempts: 0,
          isResetPassword: false,
        },
      },
    },
  );
  await ResetToken.deleteMany({ user: user._id });
  const values = { name: user.name, email: user.email, otp };
  await emailHelper.sendEmail(
    registration
      ? emailTemplate.createAccount(values)
      : emailTemplate.resetPassword(values),
  );
};

const verifyEmailToDB = async ({ email, oneTimeCode }: IVerifyEmail) => {
  // Increment before comparing, atomically, so concurrent guesses cannot bypass the cap.
  const user = await User.findOneAndUpdate(
    {
      email,
      status: 'active',
      'authentication.expireAt': { $gt: new Date() },
      'authentication.attempts': { $lt: 5 },
    },
    { $inc: { 'authentication.attempts': 1 } },
    { new: true },
  ).select('+authentication');
  if (
    !user ||
    !oneTimeCode ||
    user.authentication?.oneTimeCode !== oneTimeCode
  ) {
    throw new ApiError(
      StatusCodes.BAD_REQUEST,
      'Invalid or expired verification code',
    );
  }
  const consumed = await User.updateOne(
    {
      _id: user._id,
      'authentication.oneTimeCode': oneTimeCode,
      'authentication.expireAt': { $gt: new Date() },
      'authentication.attempts': { $lte: 5 },
    },
    {
      $set: {
        verified: true,
        'authentication.oneTimeCode': null,
        'authentication.expireAt': null,
        'authentication.isResetPassword': user.verified,
      },
    },
  );
  if (consumed.modifiedCount !== 1)
    throw new ApiError(400, 'Verification code already used');
  if (!user.verified)
    return {
      message: 'Email verified successfully',
      data: createSessionTokens(user),
    };
  const token = cryptoToken();
  await ResetToken.create({
    user: user._id,
    token,
    expireAt: new Date(Date.now() + 5 * 60000),
  });
  return { message: 'Verification successful', data: token };
};

const validateNewPassword = (password: string, confirmation: string) => {
  if (
    !password ||
    Buffer.byteLength(password, 'utf8') > 72 ||
    password.length < 8 ||
    password !== confirmation
  ) {
    throw new ApiError(
      400,
      'Matching passwords between 8 and 72 bytes are required',
    );
  }
};

const resetPasswordToDB = async (
  token: string,
  { newPassword, confirmPassword }: IAuthResetPassword,
) => {
  validateNewPassword(newPassword, confirmPassword);
  const hash = await bcrypt.hash(
    newPassword,
    Number(config.bcrypt_salt_rounds),
  );
  // Consume the token before updating. It cannot be replayed by concurrent requests.
  const reset = await ResetToken.findOneAndDelete({
    token,
    expireAt: { $gt: new Date() },
  });
  if (!reset) throw new ApiError(401, 'Invalid or expired reset token');
  const result = await User.updateOne(
    {
      _id: reset.user,
      status: 'active',
      'authentication.isResetPassword': true,
    },
    {
      $set: { password: hash, authentication: { isResetPassword: false } },
      $inc: { tokenVersion: 1 },
    },
  );
  if (result.modifiedCount !== 1)
    throw new ApiError(401, 'Password reset is not authorized');
  await ResetToken.deleteMany({ user: reset.user });
};

const changePasswordToDB = async (
  claims: JwtPayload,
  { currentPassword, newPassword, confirmPassword }: IChangePassword,
) => {
  validateNewPassword(newPassword, confirmPassword);
  const user = await User.findById(claims.id).select('+password');
  if (
    !user ||
    !currentPassword ||
    !(await User.isMatchPassword(currentPassword, user.password))
  ) {
    throw new ApiError(401, 'Current password is incorrect');
  }
  if (currentPassword === newPassword)
    throw new ApiError(400, 'Please use a different password');
  const password = await bcrypt.hash(
    newPassword,
    Number(config.bcrypt_salt_rounds),
  );
  const result = await User.updateOne(
    { _id: user._id, password: user.password },
    {
      $set: { password, authentication: { isResetPassword: false } },
      $inc: { tokenVersion: 1 },
    },
  );
  if (result.modifiedCount !== 1)
    throw new ApiError(409, 'Password changed. Please sign in again.');
  await ResetToken.deleteMany({ user: user._id });
};

export const AuthService = {
  loginUserFromDB,
  verifyEmailToDB,
  resetPasswordToDB,
  changePasswordToDB,
  forgetPasswordToDB: (email: string) => sendCode(email, false),
  resendVerifyEmailToDB: (email: string) => sendCode(email, true),
  refreshTokenToDB: async (token: string) => {
    if (!token) throw new ApiError(401, 'Session Expired');
    const claims = jwtHelper.verifyToken(token, config.jwt.jwt_refresh_secret);
    if (claims.tokenType && claims.tokenType !== 'refresh') {
      throw new ApiError(401, 'Invalid refresh token');
    }
    const user = await requireCurrentSession(claims);
    return jwtHelper.createToken(
      {
        id: user._id,
        role: user.role,
        email: user.email,
        tokenVersion: user.tokenVersion ?? 0,
        tokenType: 'access',
      },
      config.jwt.jwt_secret,
      config.jwt.jwt_expire_in as StringValue,
    );
  },
};
