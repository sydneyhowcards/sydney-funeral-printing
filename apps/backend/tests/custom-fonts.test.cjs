const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');

require.extensions['.ts'] = (module, filename) =>
  module._compile(
    ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
      fileName: filename,
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
        esModuleInterop: true,
      },
    }).outputText,
    filename,
  );

const configPath = require.resolve('../src/config/index.ts');
require.cache[configPath] = {
  id: configPath,
  filename: configPath,
  loaded: true,
  exports: {
    __esModule: true,
    default: {
      node_env: 'test',
      is_production: false,
      cors_origins: [],
      bcrypt_salt_rounds: '4',
      jwt: {
        jwt_secret: 'test-access',
        jwt_refresh_secret: 'test-refresh',
        jwt_expire_in: '1h',
      },
      email: {},
      super_admin: {},
    },
  },
};

const express = require('express');
const {
  CustomFontRoutes,
} = require('../src/app/modules/customFont/customFont.route');
const {
  CustomFont,
} = require('../src/app/modules/customFont/customFont.model');
const { User } = require('../src/app/modules/user/user.model');
const { jwtHelper } = require('../src/helpers/jwtHelper');

const userId = '507f1f77bcf86cd799439011';

async function server(t, routes) {
  const app = express();
  app.use(express.json());
  app.use(routes);
  app.use((error, _req, res, _next) =>
    res
      .status(error.statusCode || 400)
      .json({ success: false, message: error.message }),
  );
  const http = app.listen(0, '127.0.0.1');
  await new Promise(resolve => http.once('listening', resolve));
  t.after(() => new Promise(resolve => http.close(resolve)));
  return `http://127.0.0.1:${http.address().port}`;
}

function login(t, role = 'ADMIN') {
  t.mock.method(User, 'findById', async () => ({
    _id: userId,
    email: 'admin@example.com',
    role,
    status: 'active',
    verified: true,
    tokenVersion: 0,
  }));
  const token = jwtHelper.createToken(
    { id: userId, role, tokenVersion: 0 },
    'test-access',
    '1h',
  );
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

test('GET /fonts returns public custom font list', async t => {
  const mockFonts = [
    { _id: 'font-1', name: 'Italianno', category: 'script', createdAt: new Date() },
    { _id: 'font-2', name: 'Cinzel', category: 'serif', createdAt: new Date() },
  ];
  t.mock.method(CustomFont, 'find', () => ({
    sort: () => ({
      lean: async () => mockFonts,
    }),
  }));

  const base = await server(t, CustomFontRoutes);
  const res = await fetch(`${base}/`);
  const body = await res.json();

  assert.equal(res.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.data.length, 2);
  assert.equal(body.data[0].name, 'Italianno');
});

test('POST /fonts requires administrator authorization', async t => {
  const base = await server(t, CustomFontRoutes);

  // No auth token
  const unauthRes = await fetch(`${base}/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Birthstone', category: 'script' }),
  });
  assert.equal(unauthRes.status, 401);

  // Customer user token
  const userHeaders = login(t, 'USER');
  const forbiddenRes = await fetch(`${base}/`, {
    method: 'POST',
    headers: userHeaders,
    body: JSON.stringify({ name: 'Birthstone', category: 'script' }),
  });
  assert.equal(forbiddenRes.status, 403);
});

test('POST /fonts allows administrator to add a valid font and prevents duplicates', async t => {
  const base = await server(t, CustomFontRoutes);
  const adminHeaders = login(t, 'ADMIN');

  let existingFound = null;
  t.mock.method(CustomFont, 'findOne', () => ({
    lean: async () => existingFound,
  }));

  const createdFont = {
    _id: 'font-3',
    name: 'WindSong',
    category: 'script',
    addedBy: userId,
  };
  t.mock.method(CustomFont, 'create', async doc => ({
    ...createdFont,
    ...doc,
  }));

  // Success case
  const res = await fetch(`${base}/`, {
    method: 'POST',
    headers: adminHeaders,
    body: JSON.stringify({ name: 'WindSong', category: 'script' }),
  });
  const body = await res.json();

  assert.equal(res.status, 201);
  assert.equal(body.success, true);
  assert.equal(body.data.name, 'WindSong');

  // Duplicate case
  existingFound = createdFont;
  const duplicateRes = await fetch(`${base}/`, {
    method: 'POST',
    headers: adminHeaders,
    body: JSON.stringify({ name: 'windsong', category: 'script' }),
  });
  const dupBody = await duplicateRes.json();

  assert.equal(duplicateRes.status, 409);
  assert.match(dupBody.message, /already in the font library/i);
});

test('DELETE /fonts/:id allows administrator to remove a custom font by ObjectId or name', async t => {
  const base = await server(t, CustomFontRoutes);
  const adminHeaders = login(t, 'ADMIN');

  const fontId = '507f1f77bcf86cd799439022';
  t.mock.method(CustomFont, 'findByIdAndDelete', () => ({
    lean: async () => ({ _id: fontId, name: 'WindSong' }),
  }));

  const res = await fetch(`${base}/${fontId}`, {
    method: 'DELETE',
    headers: adminHeaders,
  });
  const body = await res.json();

  assert.equal(res.status, 200);
  assert.equal(body.success, true);
  assert.match(body.message, /removed from library/i);

  let deletedFilter;
  t.mock.method(CustomFont, 'findOneAndDelete', filter => {
    deletedFilter = filter;
    return { lean: async () => ({ _id: fontId, name: 'WindSong' }) };
  });

  const byNameRes = await fetch(`${base}/WindSong`, {
    method: 'DELETE',
    headers: adminHeaders,
  });
  assert.equal(byNameRes.status, 200);
  assert.deepEqual(deletedFilter, { name: 'WindSong' });

  t.mock.method(CustomFont, 'findOneAndDelete', () => ({
    lean: async () => null,
  }));
  const missingRes = await fetch(`${base}/MissingFont`, {
    method: 'DELETE',
    headers: adminHeaders,
  });
  assert.equal(missingRes.status, 404);
});
