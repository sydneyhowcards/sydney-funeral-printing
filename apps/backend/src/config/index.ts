import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

const findEnvPath = (): string | undefined => {
  const candidates = [
    path.join(process.cwd(), '.env'),
    path.resolve(process.cwd(), '../..', '.env'),
    path.resolve(process.cwd(), '..', '.env'),
    path.resolve(__dirname, '../../../../.env'),
    path.resolve(__dirname, '../../../.env'),
    path.resolve(__dirname, '../../.env'),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  let curr = process.cwd();
  while (curr && curr !== path.dirname(curr)) {
    const candidate = path.join(curr, '.env');
    if (fs.existsSync(candidate)) {
      return candidate;
    }
    curr = path.dirname(curr);
  }

  return undefined;
};

const envPath = findEnvPath();
dotenv.config(envPath ? { path: envPath } : undefined);

const node_env = process.env.NODE_ENV || 'development';
const isProduction = node_env === 'production';

/**
 * Fail fast on missing configuration.
 *
 * These used to fall back to literals: JWT_SECRET to 'dev-secret',
 * JWT_REFRESH_SECRET to 'dev-refresh-secret', and STRIPE_SECRET_KEY to a real
 * committed sk_test_ key. A deployment missing those env vars booted happily
 * with publicly-known signing keys — anyone could forge a SUPER_ADMIN token —
 * and billed a Stripe account nobody was watching. Crashing at boot is the
 * only safe behaviour.
 */
const required = (name: string, value: string | undefined): string => {
  if (!value) {
    throw new Error(
      `Missing required environment variable: ${name}. ` +
        `Set it in .env (see .env.production.example) — there is no default.`
    );
  }
  return value;
};

// Required in every environment: without these nothing works, and a silent
// default would be a security hole rather than a convenience.
const database_url = required('DATABASE_URL', process.env.DATABASE_URL);
const jwt_secret = required('JWT_SECRET', process.env.JWT_SECRET);
const jwt_refresh_secret = required(
  'JWT_REFRESH_SECRET',
  process.env.JWT_REFRESH_SECRET
);

// Required in production only, so local development can run the editor and
// admin surfaces without Stripe credentials. Payment operations initialize Stripe lazily and throw at call time
// in development if they are absent, which is the appropriate blast radius.
const stripe_secret_key = isProduction
  ? required('STRIPE_SECRET_KEY', process.env.STRIPE_SECRET_KEY)
  : process.env.STRIPE_SECRET_KEY || '';
const stripe_webhook_secret = isProduction
  ? required('STRIPE_WEBHOOK_SECRET', process.env.STRIPE_WEBHOOK_SECRET)
  : process.env.STRIPE_WEBHOOK_SECRET || '';

export default {
  ip_address: process.env.IP_ADDRESS,
  database_url,
  node_env,
  is_production: isProduction,
  port: process.env.PORT || '5001',
  bcrypt_salt_rounds: process.env.BCRYPT_SALT_ROUNDS || '10',
  // Comma-separated exact origins, e.g. https://example.com,https://www.example.com
  cors_origins: (process.env.CORS_ORIGINS || '')
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean),
  jwt: {
    jwt_secret,
    jwt_expire_in: process.env.JWT_EXPIRE_IN || '1h',
    jwt_refresh_secret,
    jwt_refresh_expire_in: process.env.JWT_REFRESH_EXPIRE_IN || '7d',
  },
  email: {
    from: process.env.EMAIL_FROM,
    user: process.env.EMAIL_USER,
    port: process.env.EMAIL_PORT,
    host: process.env.EMAIL_HOST,
    pass: process.env.EMAIL_PASS,
  },
  super_admin: {
    email: process.env.SUPER_ADMIN_EMAIL,
    password: process.env.SUPER_ADMIN_PASSWORD,
  },
  stripe_secret_key,
  stripe_webhook_secret,
};
