import { User } from '../app/modules/user/user.model';
import config from '../config';
import { USER_ROLES } from '@sfp/shared-types';

export const seedSuperAdmin = async () => {
  const email = config.super_admin.email?.trim().toLowerCase();
  const password = config.super_admin.password;
  if (!email || !password) {
    console.warn(
      'Skipping Super Admin seed: SUPER_ADMIN_EMAIL or SUPER_ADMIN_PASSWORD is not configured.',
    );
    return;
  }
  if (password.length < 8) {
    console.warn(
      'Skipping Super Admin seed: SUPER_ADMIN_PASSWORD must be at least 8 characters.',
    );
    return;
  }

  const isExistSuperAdmin = await User.findOne({
    email,
    role: USER_ROLES.SUPER_ADMIN,
  });
  if (!isExistSuperAdmin) {
    const existingAccount = await User.findOne({ email });
    if (existingAccount) {
      console.warn(
        `Skipping Super Admin seed: ${email} already exists with role ${existingAccount.role}.`,
      );
      return;
    }
    await User.create({
      name: 'Administrator',
      email,
      role: USER_ROLES.SUPER_ADMIN,
      password,
      verified: true,
      status: 'active',
      tokenVersion: 0,
    });
  }
};
