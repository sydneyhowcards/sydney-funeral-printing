import { NextFunction, Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import config from '../../config';
import ApiError from '../../errors/ApiError';
import { jwtHelper } from '../../helpers/jwtHelper';
import { requireCurrentSession } from '../../helpers/sessionHelper';
import { debug } from '../../shared/debug';

const auth =
  (...roles: string[]) =>
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const tokenWithBearer = req.headers.authorization;
      if (!tokenWithBearer) {
        throw new ApiError(StatusCodes.UNAUTHORIZED, 'You are not authorized');
      }

      if (tokenWithBearer && tokenWithBearer.startsWith('Bearer ')) {
        const token = tokenWithBearer.slice(7).trim();
        if (!token) {
          throw new ApiError(StatusCodes.UNAUTHORIZED, 'You are not authorized');
        }

        //verify token
        const verifyUser = jwtHelper.verifyToken(
          token,
          config.jwt.jwt_secret as string,
        );
        if (verifyUser.tokenType === 'refresh') {
          throw new ApiError(StatusCodes.UNAUTHORIZED, 'Invalid access token');
        }
        const currentUser = await requireCurrentSession(verifyUser);
        verifyUser.role = currentUser.role;
        debug('auth', {
          path: req.originalUrl,
          role: verifyUser.role,
        });
        //set user to header
        req.user = verifyUser;

        //guard user
        if (roles.length && !roles.includes(verifyUser.role)) {
          throw new ApiError(
            StatusCodes.FORBIDDEN,
            "You don't have permission to access this api",
          );
        }

        next();
      } else {
        throw new ApiError(StatusCodes.UNAUTHORIZED, 'Invalid token format');
      }
    } catch (error) {
      next(error);
    }
  };

export default auth;
