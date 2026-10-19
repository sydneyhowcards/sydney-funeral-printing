import { StatusCodes } from 'http-status-codes';
import { JwtPayload } from 'jsonwebtoken';
import { USER_ROLES } from '@sfp/shared-types';
import ApiError from '../../../errors/ApiError';
import { emailHelper } from '../../../helpers/emailHelper';
import { emailTemplate } from '../../../shared/emailTemplate';
import unlinkFile from '../../../shared/unlinkFile';
import generateOTP from '../../../util/generateOTP';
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

  //send email
  const otp = generateOTP();
  debug('user.register.otp_created', { email: createUser.email });
  const values = {
    name: createUser.name,
    otp: otp,
    email: createUser.email!,
  };
  const createAccountTemplate = emailTemplate.createAccount(values);
  emailHelper.sendEmail(createAccountTemplate);
  debug('user.register.email_send_attempt', { email: createUser.email });

  //save to DB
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
    !new RegExp(`^/image/${id}-[0-9]+-[0-9]+\\.(png|jpg)$`).test(editable.image)
  ) {
    throw new ApiError(400, 'Use a profile image upload');
  }

  const updateDoc = await User.findOneAndUpdate(
    { _id: id },
    { $set: editable },
    {
      runValidators: true,
      new: true,
    },
  );

  if (payload.image && isExistUser.image && payload.image !== isExistUser.image)
    unlinkFile(isExistUser.image);
  return updateDoc;
};

export const UserService = {
  createUserToDB,
  getUserProfileFromDB,
  updateProfileToDB,
};
