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
  resolveSshConfig,
  unquoteEnvValue,
} from '../scripts/prepare-env.mjs';

const BASE_ENV = `
# Production config
; Semicolon comment
DOMAIN="sydneyfuneralprinting.com.au"
NEXT_PUBLIC_SITE_URL="https://sydneyfuneralprinting.com.au/"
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
VPS_HOST=76.13.22.47
VPS_USER=root
VPS_PASSWORD=vps-secret-password
VPS_PORT=22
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
  assert.equal(parsed.get('DOMAIN'), 'sydneyfuneralprinting.com.au');
  assert.equal(
    parsed.get('NEXT_PUBLIC_SITE_URL'),
    'https://sydneyfuneralprinting.com.au/',
  );
  assert.equal(parsed.get('JWT_SECRET'), 'jwt_secret#123');
  assert.equal(parsed.get('JWT_REFRESH_SECRET'), 'refresh_secret_456');
});

test('resolvePublicConfig prefers ENV_VER and falls back to repo vars', () => {
  const fromEnvVer = resolvePublicConfig(
    parseEnvText('NEXT_PUBLIC_SITE_URL=https://sydneyfuneralprinting.com.au/\n'),
    {
      NEXT_PUBLIC_SITE_URL: 'https://fallback.example.com',
      NEXT_PUBLIC_API_URL: '',
    },
  );
  assert.deepEqual(fromEnvVer, {
    siteUrl: 'https://sydneyfuneralprinting.com.au',
    apiUrl: 'https://sydneyfuneralprinting.com.au/api/v1',
    domain: 'sydneyfuneralprinting.com.au',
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

test('buildDeployEnv normalizes defaults, Mongo URI, social credentials, and strips VPS SSH keys', () => {
  const result = buildDeployEnv(
    BASE_ENV +
      '\nNODE_ENV=development\nSOCIAL_FRONTEND_ORIGIN=http://localhost:5000\nSOCIAL_CALLBACK_BASE_URL=http://localhost:5001/api/v1\n',
  );
  const parsed = parseEnvText(result.content);

  assert.equal(parsed.get('NODE_ENV'), 'production');
  assert.equal(parsed.get('NEXT_PUBLIC_SITE_URL'), 'https://sydneyfuneralprinting.com.au');
  assert.equal(
    parsed.get('NEXT_PUBLIC_API_URL'),
    'https://sydneyfuneralprinting.com.au/api/v1',
  );
  assert.equal(parsed.get('SOCIAL_FRONTEND_ORIGIN'), 'https://sydneyfuneralprinting.com.au');
  assert.equal(
    parsed.get('SOCIAL_CALLBACK_BASE_URL'),
    'https://sydneyfuneralprinting.com.au/api/v1',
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

  // CI/CD SSH credentials must not be leaked into the runtime container .env file
  assert.equal(parsed.has('VPS_HOST'), false);
  assert.equal(parsed.has('VPS_USER'), false);
  assert.equal(parsed.has('VPS_PASSWORD'), false);
  assert.equal(parsed.has('VPS_PORT'), false);

  assert.deepEqual(result.ssh, {
    host: '76.13.22.47',
    user: 'root',
    password: 'vps-secret-password',
    sshKey: '',
    port: '22',
  });
});

test('buildDeployEnv rewrites stale test.<domain> social and CORS origins during production cutover', () => {
  const result = buildDeployEnv(
    BASE_ENV +
      '\nCORS_ORIGINS=https://test.sydneyfuneralprinting.com.au/\nSOCIAL_FRONTEND_ORIGIN=https://test.sydneyfuneralprinting.com.au/\nSOCIAL_CALLBACK_BASE_URL=https://test.sydneyfuneralprinting.com.au/api/v1\n',
  );
  const parsed = parseEnvText(result.content);
  assert.equal(
    parsed.get('SOCIAL_FRONTEND_ORIGIN'),
    'https://sydneyfuneralprinting.com.au',
  );
  assert.equal(
    parsed.get('SOCIAL_CALLBACK_BASE_URL'),
    'https://sydneyfuneralprinting.com.au/api/v1',
  );
  assert.equal(
    parsed.get('CORS_ORIGINS'),
    'https://sydneyfuneralprinting.com.au',
  );
});

test('resolveSshConfig falls back to standalone secrets and unescapes \\n SSH keys', () => {
  const ssh = resolveSshConfig(
    parseEnvText('VPS_HOST=1.2.3.4\nVPS_USER=deploy\nVPS_SSH_KEY="line1\\nline2"\n'),
    { VPS_PORT: '2222', VPS_PASSWORD: 'fallback-password' },
  );
  assert.deepEqual(ssh, {
    host: '1.2.3.4',
    user: 'deploy',
    password: 'fallback-password',
    sshKey: 'line1\nline2',
    port: '2222',
  });
});

test('buildDeployEnv extracts local mongodb password from DATABASE_URL when omitted', () => {
  const result = buildDeployEnv(`
NEXT_PUBLIC_SITE_URL=https://sydneyfuneralprinting.com.au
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
NEXT_PUBLIC_SITE_URL=https://sydneyfuneralprinting.com.au
DATABASE_URL=mongodb+srv://u:p@cluster/db
`),
    /Missing required production variable\(s\) in ENV_VER: MONGO_INITDB_ROOT_PASSWORD, JWT_SECRET, JWT_REFRESH_SECRET, STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET/,
  );
});

test('CLI supports --mode=frontend and --mode=deploy with SSH secrets from ENV_VER', () => {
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
      'https://sydneyfuneralprinting.com.au',
    );
    assert.equal(
      frontendOutput.get('NEXT_PUBLIC_API_URL'),
      'https://sydneyfuneralprinting.com.au/api/v1',
    );

    fs.writeFileSync(githubOutput, '', 'utf8');
    const deployStdout = execFileSync(
      process.execPath,
      [scriptPath, '--mode=deploy', `--out=${outFile}`],
      {
        env: {
          ...process.env,
          ENV_VER: BASE_ENV,
          GITHUB_OUTPUT: githubOutput,
        },
        encoding: 'utf8',
      },
    );

    assert.match(deployStdout, /::add-mask::vps-secret-password/);

    const deployOutput = parseEnvText(fs.readFileSync(githubOutput, 'utf8'));
    assert.equal(deployOutput.get('DOMAIN'), 'sydneyfuneralprinting.com.au');
    assert.equal(
      deployOutput.get('NEXT_PUBLIC_SITE_URL'),
      'https://sydneyfuneralprinting.com.au',
    );
    assert.equal(deployOutput.get('VPS_HOST'), '76.13.22.47');
    assert.equal(deployOutput.get('VPS_USER'), 'root');
    assert.equal(deployOutput.get('VPS_PASSWORD'), 'vps-secret-password');
    assert.equal(deployOutput.get('VPS_PORT'), '22');

    const writtenEnv = parseEnvText(fs.readFileSync(outFile, 'utf8'));
    assert.equal(writtenEnv.get('GOOGLE_CLIENT_ID'), 'google-client-id');
    assert.equal(writtenEnv.has('VPS_PASSWORD'), false);
    if (process.platform !== 'win32') {
      assert.equal(fs.statSync(outFile).mode & 0o777, 0o644);
    }

    assert.throws(
      () =>
        execFileSync(
          process.execPath,
          [scriptPath, '--mode=deploy', `--out=${outFile}`],
          {
            env: {
              ...process.env,
              ENV_VER: BASE_ENV.replace(/^VPS_HOST=.*$/m, ''),
              FALLBACK_VPS_HOST: '',
            },
            stdio: 'pipe',
          },
        ),
      /Missing VPS SSH credentials/,
    );
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
