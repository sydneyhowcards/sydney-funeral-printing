#!/usr/bin/env node
import crypto from 'node:crypto';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

const REQUIRED_PRODUCTION_KEYS = [
  'MONGO_INITDB_ROOT_PASSWORD',
  'DATABASE_URL',
  'JWT_SECRET',
  'JWT_REFRESH_SECRET',
  'STRIPE_SECRET_KEY',
  'STRIPE_WEBHOOK_SECRET',
  'NEXT_PUBLIC_SITE_URL',
  'NEXT_PUBLIC_API_URL',
];

const SSH_ONLY_KEYS = [
  'VPS_HOST',
  'VPS_USER',
  'VPS_PASSWORD',
  'VPS_SSH_KEY',
  'VPS_PORT',
];

const firstNonEmpty = values => {
  for (const value of values) {
    const cleaned = String(value ?? '').trim();
    if (cleaned) return cleaned;
  }
  return '';
};

const stripTrailingSlash = value => value.replace(/\/+$/, '');

const hostnameOf = urlString => {
  try {
    return new URL(urlString).hostname || '';
  } catch {
    return '';
  }
};

const isLoopbackHttp = urlString =>
  /^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(urlString);

const isReplacedTestDomain = (urlString, activeDomain) => {
  const host = hostnameOf(urlString).toLowerCase();
  const target = String(activeDomain || '').toLowerCase();
  return Boolean(
    host &&
    target &&
    !target.startsWith('test.') &&
    host === `test.${target}`,
  );
};

const extractLocalMongoPassword = databaseUrl => {
  try {
    const url = new URL(databaseUrl);
    if (url.hostname === 'mongodb' && url.password) {
      return decodeURIComponent(url.password);
    }
  } catch {
    return '';
  }
  return '';
};

/**
 * Normalizes a single .env value by stripping matching outer quotes or
 * unquoted inline comments and disallowing embedded line breaks.
 */
export const unquoteEnvValue = rawValue => {
  const value = String(rawValue ?? '')
    .replace(/[\r\n]/g, '')
    .trim();
  if (
    value.length >= 2 &&
    ((value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'")))
  ) {
    return value.slice(1, -1);
  }
  if (value.startsWith('#')) return '';
  return value.replace(/\s+#.*$/, '').trim();
};

/**
 * Parses raw .env text into an ordered Map of KEY -> normalized value,
 * stripping CRLF, comments (# or ;), blank lines, and optional `export`.
 */
export const parseEnvText = rawText => {
  const entries = new Map();
  if (!rawText) return entries;

  for (const rawLine of String(rawText).split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith(';')) {
      continue;
    }
    const withoutExport = trimmed.replace(/^export\s+/, '');
    const equalsAt = withoutExport.indexOf('=');
    if (equalsAt <= 0) continue;

    const key = withoutExport.slice(0, equalsAt).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;

    entries.set(key, unquoteEnvValue(withoutExport.slice(equalsAt + 1)));
  }

  return entries;
};

/**
 * Resolves public frontend/API build settings from parsed ENV_VER entries
 * with fallback to legacy repository variables during migration.
 */
export const resolvePublicConfig = (entries, fallbacks = {}) => {
  const explicitDomain = firstNonEmpty([entries.get('DOMAIN'), fallbacks.DOMAIN]);
  const siteUrl = stripTrailingSlash(
    firstNonEmpty([
      entries.get('NEXT_PUBLIC_SITE_URL'),
      fallbacks.NEXT_PUBLIC_SITE_URL,
      explicitDomain ? `https://${explicitDomain}` : '',
      entries.get('SOCIAL_FRONTEND_ORIGIN'),
    ]),
  );
  const apiUrl = stripTrailingSlash(
    firstNonEmpty([
      entries.get('NEXT_PUBLIC_API_URL'),
      fallbacks.NEXT_PUBLIC_API_URL,
      siteUrl ? `${siteUrl}/api/v1` : '',
    ]),
  );
  const domain = firstNonEmpty([explicitDomain, hostnameOf(siteUrl)]);

  if (!siteUrl || !apiUrl) {
    throw new Error(
      'Missing NEXT_PUBLIC_SITE_URL or NEXT_PUBLIC_API_URL. Set them inside secret ENV_VER (Settings → Secrets and variables → Actions → Secrets).',
    );
  }

  return { siteUrl, apiUrl, domain };
};

/**
 * Resolves VPS SSH connection settings from ENV_VER entries with fallback to
 * standalone VPS_* GitHub Secrets.
 */
export const resolveSshConfig = (entries, fallbacks = {}) => {
  const rawKey = firstNonEmpty([
    entries.get('VPS_SSH_KEY'),
    fallbacks.VPS_SSH_KEY,
  ]);
  return {
    host: firstNonEmpty([entries.get('VPS_HOST'), fallbacks.VPS_HOST]),
    user: firstNonEmpty([entries.get('VPS_USER'), fallbacks.VPS_USER]),
    password: firstNonEmpty([
      entries.get('VPS_PASSWORD'),
      fallbacks.VPS_PASSWORD,
    ]),
    sshKey: rawKey.replace(/\\n/g, '\n'),
    port: firstNonEmpty([entries.get('VPS_PORT'), fallbacks.VPS_PORT, '22']),
  };
};

/**
 * Validates and normalizes the full production .env file from ENV_VER while
 * keeping CI-only SSH credentials out of the runtime container .env file.
 */
export const buildDeployEnv = (rawText, fallbacks = {}) => {
  if (!String(rawText ?? '').trim()) {
    throw new Error(
      'Secret ENV_VER is empty. Copy your production .env variables and paste them into GitHub secret ENV_VER (Settings → Secrets and variables → Actions → Secrets).',
    );
  }

  const out = parseEnvText(rawText);
  const { siteUrl, apiUrl, domain } = resolvePublicConfig(out, fallbacks);
  const ssh = resolveSshConfig(out, fallbacks);

  for (const key of SSH_ONLY_KEYS) {
    out.delete(key);
  }

  out.set('NODE_ENV', 'production');
  if (!out.get('PORT')) out.set('PORT', '5001');
  if (!out.get('IP_ADDRESS')) out.set('IP_ADDRESS', '0.0.0.0');
  if (!out.get('BCRYPT_SALT_ROUNDS')) out.set('BCRYPT_SALT_ROUNDS', '12');
  if (!out.get('JWT_EXPIRE_IN')) out.set('JWT_EXPIRE_IN', '1d');
  if (!out.get('JWT_REFRESH_EXPIRE_IN')) out.set('JWT_REFRESH_EXPIRE_IN', '365d');

  const mongoUser = out.get('MONGO_INITDB_ROOT_USERNAME') || 'sfp_admin';
  const mongoDb = out.get('MONGO_INITDB_DATABASE') || 'sfp_prod';
  const mongoPassword = firstNonEmpty([
    out.get('MONGO_INITDB_ROOT_PASSWORD'),
    out.get('MONGO_PASSWORD'),
    fallbacks.MONGO_PASSWORD,
    extractLocalMongoPassword(out.get('DATABASE_URL') || ''),
  ]);

  out.set('MONGO_INITDB_ROOT_USERNAME', mongoUser);
  out.set('MONGO_INITDB_DATABASE', mongoDb);
  if (mongoPassword) {
    out.set('MONGO_INITDB_ROOT_PASSWORD', mongoPassword);
  }
  if (!out.get('DATABASE_URL') && mongoPassword) {
    out.set(
      'DATABASE_URL',
      `mongodb://${encodeURIComponent(mongoUser)}:${encodeURIComponent(mongoPassword)}@mongodb:27017/${encodeURIComponent(mongoDb)}?authSource=admin`,
    );
  }

  out.set('NEXT_PUBLIC_SITE_URL', siteUrl);
  out.set('NEXT_PUBLIC_API_URL', apiUrl);
  if (domain) out.set('DOMAIN', domain);

  const rawSocialFrontend = stripTrailingSlash(
    out.get('SOCIAL_FRONTEND_ORIGIN') || '',
  );
  if (
    siteUrl &&
    (!rawSocialFrontend ||
      (siteUrl.startsWith('https://') && isLoopbackHttp(rawSocialFrontend)) ||
      isReplacedTestDomain(rawSocialFrontend, domain))
  ) {
    out.set('SOCIAL_FRONTEND_ORIGIN', siteUrl);
  } else if (rawSocialFrontend) {
    out.set('SOCIAL_FRONTEND_ORIGIN', rawSocialFrontend);
  }

  const rawSocialCallback = stripTrailingSlash(
    out.get('SOCIAL_CALLBACK_BASE_URL') || '',
  );
  if (
    apiUrl &&
    (!rawSocialCallback ||
      (apiUrl.startsWith('https://') && isLoopbackHttp(rawSocialCallback)) ||
      isReplacedTestDomain(rawSocialCallback, domain))
  ) {
    out.set('SOCIAL_CALLBACK_BASE_URL', apiUrl);
  } else if (rawSocialCallback) {
    out.set('SOCIAL_CALLBACK_BASE_URL', rawSocialCallback);
  }

  const rawCorsOrigins = (out.get('CORS_ORIGINS') || '')
    .split(',')
    .map(origin => stripTrailingSlash(origin.trim()))
    .filter(Boolean);
  if (rawCorsOrigins.length > 0 && domain && !domain.startsWith('test.')) {
    const cleanedCors = Array.from(
      new Set(
        rawCorsOrigins.map(origin =>
          isReplacedTestDomain(origin, domain) ? siteUrl : origin,
        ),
      ),
    );
    out.set('CORS_ORIGINS', cleanedCors.join(','));
  } else if (rawCorsOrigins.length === 0 && siteUrl) {
    out.set('CORS_ORIGINS', siteUrl);
  }

  const missing = REQUIRED_PRODUCTION_KEYS.filter(key => !out.get(key));
  if (missing.length > 0) {
    throw new Error(
      `Missing required production variable(s) in ENV_VER: ${missing.join(', ')}`,
    );
  }

  const content =
    Array.from(out.entries())
      .map(([key, value]) => `${key}=${value}`)
      .join('\n') + '\n';

  return {
    content,
    keys: Array.from(out.keys()),
    siteUrl,
    apiUrl,
    domain,
    ssh,
  };
};

const maskSecret = value => {
  if (!value) return;
  for (const line of String(value).split(/\r?\n/)) {
    if (line.trim()) {
      console.log(`::add-mask::${line}`);
    }
  }
};

const writeGithubOutput = (outputPath, values) => {
  if (!outputPath) return;
  const blocks = Object.entries(values).map(([key, value]) => {
    const str = String(value ?? '');
    if (!str.includes('\n') && !str.includes('\r')) {
      return `${key}=${str}`;
    }
    const delimiter = `__SFP_EOF_${crypto.randomBytes(8).toString('hex')}__`;
    return `${key}<<${delimiter}\n${str}\n${delimiter}`;
  });
  fs.appendFileSync(outputPath, blocks.join('\n') + '\n', 'utf8');
};

const parseCliArgs = argv => {
  const args = {};
  for (const arg of argv) {
    if (arg.startsWith('--mode=')) args.mode = arg.slice('--mode='.length);
    if (arg.startsWith('--out=')) args.out = arg.slice('--out='.length);
  }
  return args;
};

const runCli = () => {
  const { mode = 'deploy', out = 'deploy.generated.env' } = parseCliArgs(
    process.argv.slice(2),
  );
  const fallbacks = {
    DOMAIN: process.env.FALLBACK_DOMAIN,
    NEXT_PUBLIC_SITE_URL: process.env.FALLBACK_NEXT_PUBLIC_SITE_URL,
    NEXT_PUBLIC_API_URL: process.env.FALLBACK_NEXT_PUBLIC_API_URL,
    MONGO_PASSWORD: process.env.FALLBACK_MONGO_PASSWORD,
    VPS_HOST: process.env.FALLBACK_VPS_HOST,
    VPS_USER: process.env.FALLBACK_VPS_USER,
    VPS_PASSWORD: process.env.FALLBACK_VPS_PASSWORD,
    VPS_SSH_KEY: process.env.FALLBACK_VPS_SSH_KEY,
    VPS_PORT: process.env.FALLBACK_VPS_PORT,
  };

  if (mode === 'frontend') {
    const entries = parseEnvText(process.env.ENV_VER || '');
    const { siteUrl, apiUrl } = resolvePublicConfig(entries, fallbacks);
    writeGithubOutput(process.env.GITHUB_OUTPUT, {
      NEXT_PUBLIC_SITE_URL: siteUrl,
      NEXT_PUBLIC_API_URL: apiUrl,
    });
    console.log('Loaded NEXT_PUBLIC_SITE_URL and NEXT_PUBLIC_API_URL.');
    return;
  }

  if (mode === 'deploy') {
    const result = buildDeployEnv(process.env.ENV_VER || '', fallbacks);
    const { ssh } = result;
    if (!ssh.host || !ssh.user || (!ssh.password && !ssh.sshKey)) {
      throw new Error(
        'Missing VPS SSH credentials (VPS_HOST, VPS_USER, and VPS_PASSWORD or VPS_SSH_KEY). Add them inside secret ENV_VER or as VPS_* GitHub repository secrets.',
      );
    }

    maskSecret(ssh.password);
    maskSecret(ssh.sshKey);

    fs.writeFileSync(out, result.content, { encoding: 'utf8', mode: 0o644 });
    fs.chmodSync(out, 0o644);
    writeGithubOutput(process.env.GITHUB_OUTPUT, {
      DOMAIN: result.domain,
      NEXT_PUBLIC_SITE_URL: result.siteUrl,
      VPS_HOST: ssh.host,
      VPS_USER: ssh.user,
      VPS_PASSWORD: ssh.password,
      VPS_SSH_KEY: ssh.sshKey,
      VPS_PORT: ssh.port,
    });
    console.log(
      `Prepared ${out} with ${result.keys.length} keys: ${result.keys.join(', ')}`,
    );
    return;
  }

  throw new Error(`Unsupported mode: ${mode}`);
};

const isMainModule =
  process.argv[1] &&
  import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href;

if (isMainModule) {
  try {
    runCli();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`::error::${message}`);
    process.exit(1);
  }
}
