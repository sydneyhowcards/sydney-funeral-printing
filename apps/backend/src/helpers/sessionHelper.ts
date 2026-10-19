import { JwtPayload } from 'jsonwebtoken';
import { User } from '../app/modules/user/user.model';
import ApiError from '../errors/ApiError';
import { StatusCodes } from 'http-status-codes';

export const requireCurrentSession = async (claims: JwtPayload) => {
  const user = await User.findById(claims.id);
  if (
    !user ||
    user.status !== 'active' ||
    !user.verified ||
    claims.tokenVersion !== (user.tokenVersion ?? 0) ||
    claims.role !== user.role
  ) {
    throw new ApiError(StatusCodes.UNAUTHORIZED, 'Session Expired');
  }
  return user;
};
