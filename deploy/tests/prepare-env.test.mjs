import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  buildDeployEnv,
  parseEnvText,
  resolvePublicConfig,
  unquoteEnvValue,
} from '../scripts/prepare-env.mjs';

const BASE_ENV = `
# Production config
; Semicolon comment
DOMAIN="test.sydneyfuneralprinting.com.au"
NEXT_PUBLIC_SITE_URL="https://test.sydneyfuneralprinting.com.au/"
export JWT_SECRET='jwt_secret#123'
JWT_REFRESH_SECRET=refresh_secret_456 # inline comment
STRIPE_SECRET_KEY=sk_live_123
STRIPE_WEBHOOK_SECRET=whsec_123
MONGO_PASSWORD=db_pass_789
GOOGLE_CLIENT_ID=google-client-id
GOOGLE_CLIENT_SECRET=google-client-secret
FACEBOOK_APP_ID=fb-app-id
FACEBOOK_APP_SECRET=fb-app-secret
META_GRAPH_API_VERSION=v27.0
SOCIAL_TOKEN_ENCRYPTION_KEY=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=
`;

test('unquoteEnvValue strips outer quotes and inline comments safely', () => {
  assert.equal(unquoteEnvValue('"hello world"'), 'hello world');
  assert.equal(unquoteEnvValue("'secret#hash'"), 'secret#hash');
  assert.equal(unquoteEnvValue('5001 # port comment'), '5001');
  assert.equal(unquoteEnvValue('abc#def'), 'abc#def');
  assert.equal(unquoteEnvValue('# only comment'), '');
});

test('parseEnvText handles CRLF, comments, export, and blank lines', () => {
  const parsed = parseEnvText(BASE_ENV.replace(/\n/g, '\r\n'));
  assert.equal(parsed.get('DOMAIN'), 'test.sydneyfuneralprinting.com.au');
  assert.equal(
    parsed.get('NEXT_PUBLIC_SITE_URL'),
    'https://test.sydneyfuneralprinting.com.au/',
  );
  assert.equal(parsed.get('JWT_SECRET'), 'jwt_secret#123');
  assert.equal(parsed.get('JWT_REFRESH_SECRET'), 'refresh_secret_456');
});

test('resolvePublicConfig prefers ENV_VER and falls back to repo vars', () => {
  const fromEnvVer = resolvePublicConfig(
    parseEnvText('NEXT_PUBLIC_SITE_URL=https://test.sydneyfuneralprinting.com.au/\n'),
    {
      NEXT_PUBLIC_SITE_URL: 'https://fallback.example.com',
      NEXT_PUBLIC_API_URL: '',
    },
  );
  assert.deepEqual(fromEnvVer, {
    siteUrl: 'https://test.sydneyfuneralprinting.com.au',
    apiUrl: 'https://test.sydneyfuneralprinting.com.au/api/v1',
    domain: 'test.sydneyfuneralprinting.com.au',
  });

  const fromFallback = resolvePublicConfig(parseEnvText(''), {
    NEXT_PUBLIC_SITE_URL: 'https://fallback.example.com',
    NEXT_PUBLIC_API_URL: 'https://fallback.example.com/api/v1',
  });
  assert.deepEqual(fromFallback, {
    siteUrl: 'https://fallback.example.com',
    apiUrl: 'https://fallback.example.com/api/v1',
    domain: 'fallback.example.com',
  });
});

test('buildDeployEnv normalizes defaults, Mongo URI, and social credentials', () => {
  const result = buildDeployEnv(
    BASE_ENV +
      '\nNODE_ENV=development\nSOCIAL_FRONTEND_ORIGIN=http://localhost:5000\nSOCIAL_CALLBACK_BASE_URL=http://localhost:5001/api/v1\n',
  );
  const parsed = parseEnvText(result.content);

  assert.equal(parsed.get('NODE_ENV'), 'production');
  assert.equal(parsed.get('NEXT_PUBLIC_SITE_URL'), 'https://test.sydneyfuneralprinting.com.au');
  assert.equal(
    parsed.get('NEXT_PUBLIC_API_URL'),
    'https://test.sydneyfuneralprinting.com.au/api/v1',
  );
  assert.equal(parsed.get('SOCIAL_FRONTEND_ORIGIN'), 'https://test.sydneyfuneralprinting.com.au');
  assert.equal(
    parsed.get('SOCIAL_CALLBACK_BASE_URL'),
    'https://test.sydneyfuneralprinting.com.au/api/v1',
  );
  assert.equal(parsed.get('MONGO_INITDB_ROOT_USERNAME'), 'sfp_admin');
  assert.equal(parsed.get('MONGO_INITDB_ROOT_PASSWORD'), 'db_pass_789');
  assert.equal(
    parsed.get('DATABASE_URL'),
    'mongodb://sfp_admin:db_pass_789@mongodb:27017/sfp_prod?authSource=admin',
  );
  assert.equal(parsed.get('GOOGLE_CLIENT_ID'), 'google-client-id');
  assert.equal(parsed.get('GOOGLE_CLIENT_SECRET'), 'google-client-secret');
  assert.equal(parsed.get('FACEBOOK_APP_ID'), 'fb-app-id');
});

test('buildDeployEnv extracts local mongodb password from DATABASE_URL when omitted', () => {
  const result = buildDeployEnv(`
NEXT_PUBLIC_SITE_URL=https://test.sydneyfuneralprinting.com.au
DATABASE_URL=mongodb://sfp_admin:inline%40pass@mongodb:27017/sfp_prod?authSource=admin
JWT_SECRET=jwt
JWT_REFRESH_SECRET=refresh
STRIPE_SECRET_KEY=sk
STRIPE_WEBHOOK_SECRET=whsec
`);
  const parsed = parseEnvText(result.content);
  assert.equal(parsed.get('MONGO_INITDB_ROOT_PASSWORD'), 'inline@pass');
});

test('buildDeployEnv throws loudly when ENV_VER is empty or incomplete', () => {
  assert.throws(() => buildDeployEnv('   '), /Secret ENV_VER is empty/);
  assert.throws(
    () =>
      buildDeployEnv(`
NEXT_PUBLIC_SITE_URL=https://test.sydneyfuneralprinting.com.au
DATABASE_URL=mongodb+srv://u:p@cluster/db
`),
    /Missing required production variable\(s\) in ENV_VER: JWT_SECRET, JWT_REFRESH_SECRET, STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET/,
  );
});

test('CLI supports --mode=frontend and --mode=deploy', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sfp-prepare-env-'));
  try {
    const githubOutput = path.join(tempDir, 'github_output.txt');
    const outFile = path.join(tempDir, 'deploy.generated.env');
    const scriptPath = path.resolve('deploy/scripts/prepare-env.mjs');

    execFileSync(process.execPath, [scriptPath, '--mode=frontend'], {
      env: {
        ...process.env,
        ENV_VER: BASE_ENV,
        GITHUB_OUTPUT: githubOutput,
      },
      stdio: 'pipe',
    });

    const frontendOutput = parseEnvText(fs.readFileSync(githubOutput, 'utf8'));
    assert.equal(
      frontendOutput.get('NEXT_PUBLIC_SITE_URL'),
      'https://test.sydneyfuneralprinting.com.au',
    );
    assert.equal(
      frontendOutput.get('NEXT_PUBLIC_API_URL'),
      'https://test.sydneyfuneralprinting.com.au/api/v1',
    );

    fs.writeFileSync(githubOutput, '', 'utf8');
    execFileSync(
      process.execPath,
      [scriptPath, '--mode=deploy', `--out=${outFile}`],
      {
        env: {
          ...process.env,
          ENV_VER: BASE_ENV,
          GITHUB_OUTPUT: githubOutput,
        },
        stdio: 'pipe',
      },
    );

    const deployOutput = parseEnvText(fs.readFileSync(githubOutput, 'utf8'));
    assert.equal(deployOutput.get('DOMAIN'), 'test.sydneyfuneralprinting.com.au');
    assert.equal(
      deployOutput.get('NEXT_PUBLIC_SITE_URL'),
      'https://test.sydneyfuneralprinting.com.au',
    );
    const writtenEnv = parseEnvText(fs.readFileSync(outFile, 'utf8'));
    assert.equal(writtenEnv.get('GOOGLE_CLIENT_ID'), 'google-client-id');
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
