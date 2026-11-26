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
const {
  WebsiteContentRoutes,
  WebsiteContent,
  artworkContentSchema,
  siteNoticeSchema,
} = require('../src/app/modules/websiteContent/websiteContent.route');
const { SocialRoutes } = require('../src/app/modules/social/social.route');
const {
  SocialService,
  SocialSession,
  encryptSocialToken,
  decryptSocialToken,
  isMetaImageUrl,
  isGoogleImageUrl,
  isApprovedImageUrl,
  socialConfiguration,
} = require('../src/app/modules/social/social.service');
const { User } = require('../src/app/modules/user/user.model');
const { jwtHelper } = require('../src/helpers/jwtHelper');
const { DEFAULT_ARTWORK_CONTENT } = require('@sfp/shared-types');
const express = require('express');
const { Media } = require('../src/app/modules/media/media.model');
const { MediaService } = require('../src/app/modules/media/media.service');
const templateMedia = require('../src/helpers/templateMedia');
const userId = '507f1f77bcf86cd799439011';
const connectionId = '507f1f77bcf86cd799439012';
function setEnvironment(t, key, value) {
  const previous = process.env[key];
  process.env[key] = value;
  t.after(() => {
    if (previous === undefined) delete process.env[key];
    else process.env[key] = previous;
  });
}
function environment(t) {
  for (const [key, value] of Object.entries({
    NODE_ENV: 'test',
    SOCIAL_FRONTEND_ORIGIN: 'http://localhost:5000',
    SOCIAL_CALLBACK_BASE_URL: 'http://localhost:5001/api/v1',
    META_GRAPH_API_VERSION: 'v25.0',
    FACEBOOK_APP_ID: 'test-app',
    FACEBOOK_APP_SECRET: 'test-secret',
    SOCIAL_TOKEN_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64'),
  }))
    setEnvironment(t, key, value);
}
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
    email: 'test@example.com',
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

test('public artwork content reads return only published page data', async t => {
  t.mock.method(WebsiteContent, 'findOne', () => ({
    lean: async () => ({
      content: DEFAULT_ARTWORK_CONTENT,
      internal: 'must not expose',
    }),
  }));
  const base = await server(t, WebsiteContentRoutes);
  const response = await fetch(`${base}/artwork`);
  const data = await response.json();
  assert.equal(data.data.title, 'Using AI & Artwork Specifications');
  assert.equal(data.internal, undefined);
  assert.equal(data.data.internal, undefined);
  assert.equal(response.headers.get('cache-control'), 'no-store');
});

test('customers cannot change website content', async t => {
  const headers = login(t, 'USER');
  const update = t.mock.method(
    WebsiteContent,
    'findOneAndUpdate',
    async () => ({}),
  );
  const base = await server(t, WebsiteContentRoutes);
  const response = await fetch(`${base}/artwork`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify(DEFAULT_ARTWORK_CONTENT),
  });
  assert.equal(response.status, 403);
  assert.equal(update.mock.callCount(), 0);
});

test('administrators can publish changed text and sample images', async t => {
  const headers = login(t);
  const update = t.mock.method(
    WebsiteContent,
    'findOneAndUpdate',
    async () => ({}),
  );
  const base = await server(t, WebsiteContentRoutes);
  const content = {
    ...DEFAULT_ARTWORK_CONTENT,
    title: 'Updated title',
    sections: DEFAULT_ARTWORK_CONTENT.sections.map(section => ({
      ...section,
      imageUrl: 'https://media.example.com/new.jpg',
    })),
  };
  const response = await fetch(`${base}/artwork`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify(content),
  });
  assert.equal(response.status, 200);
  assert.equal(
    update.mock.calls[0].arguments[1].$set.content.title,
    'Updated title',
  );
  assert.equal(
    (await response.json()).data.sections[0].imageUrl,
    'https://media.example.com/new.jpg',
  );
});

test('published Admin text and image edits are returned by the public endpoint', async t => {
  let published;
  const headers = login(t);
  t.mock.method(WebsiteContent, 'findOneAndUpdate', async (_filter, update) => {
    published = update.$set.content;
    return { content: published };
  });
  t.mock.method(WebsiteContent, 'findOne', () => ({
    lean: async () => (published ? { content: published } : null),
  }));
  const base = await server(t, WebsiteContentRoutes);
  const content = structuredClone(DEFAULT_ARTWORK_CONTENT);
  content.introduction = ['Client introduction updated in Admin.'];
  content.sections[0].imageUrl = '/uploads/new-memorial.jpg';
  content.sections[1].imageUrl = 'https://images.example.com/new-bookmark.jpg';
  content.sections[0].blocks[0].text = 'Updated instructions.';
  content.specifications = 'Updated artwork specifications.';
  const save = await fetch(`${base}/artwork`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify(content),
  });
  assert.equal(save.status, 200);
  const publicRead = await fetch(`${base}/artwork`);
  assert.equal(publicRead.status, 200);
  assert.deepEqual((await publicRead.json()).data, content);
  assert.equal(publicRead.headers.get('cache-control'), 'no-store');
});

test('published guidance photos cannot be deleted through the media gallery', async t => {
  t.mock.method(Media, 'findById', async () => ({
    provider: 'local',
    url: 'http://localhost:5001/uploads/published.jpg',
    uploadedBy: userId,
  }));
  t.mock.method(templateMedia, 'mediaUsedByTemplate', async () => false);
  const used = t.mock.method(WebsiteContent, 'exists', async () => ({
    _id: 'published-page',
  }));
  const remove = t.mock.method(Media, 'findByIdAndDelete', async () => ({}));
  await assert.rejects(
    () => MediaService.deleteMedia(connectionId, userId, 'ADMIN'),
    /Replace it in Website Content/,
  );
  assert.deepEqual(
    used.mock.calls[0].arguments[0]['content.sections.imageUrl'].$in,
    ['http://localhost:5001/uploads/published.jpg', '/uploads/published.jpg'],
  );
  assert.equal(remove.mock.callCount(), 0);
});

test('content validation rejects executable image URLs and invalid layouts', () => {
  assert.equal(
    artworkContentSchema.safeParse({ ...DEFAULT_ARTWORK_CONTENT, sections: [] })
      .success,
    false,
  );
  assert.equal(
    artworkContentSchema.safeParse({
      ...DEFAULT_ARTWORK_CONTENT,
      sections: DEFAULT_ARTWORK_CONTENT.sections.map(section => ({
        ...section,
        imageUrl: 'javascript:alert(1)',
      })),
    }).success,
    false,
  );
});

test('public site notice reads return published notice and cache-control no-store', async t => {
  t.mock.method(WebsiteContent, 'findOne', () => ({
    lean: async () => null,
  }));
  const base = await server(t, WebsiteContentRoutes);
  const response = await fetch(`${base}/site-notice`);
  const data = await response.json();
  assert.equal(data.success, true);
  assert.equal(data.data.enabled, true);
  assert.equal(data.data.title, 'Website Currently Under Development');
  assert.equal(response.headers.get('cache-control'), 'no-store');
});

test('customers cannot update site notice', async t => {
  const headers = login(t, 'USER');
  const update = t.mock.method(
    WebsiteContent,
    'findOneAndUpdate',
    async () => ({}),
  );
  const base = await server(t, WebsiteContentRoutes);
  const response = await fetch(`${base}/site-notice`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({
      enabled: false,
      title: 'Hacked',
      message: 'Hacked message',
      supportEmail: 'hacker@example.com',
      buttonLabel: 'Click',
    }),
  });
  assert.equal(response.status, 403);
  assert.equal(update.mock.callCount(), 0);
});

test('administrators can update site notice and schema validates fields', async t => {
  const headers = login(t);
  const update = t.mock.method(
    WebsiteContent,
    'findOneAndUpdate',
    async () => ({}),
  );
  const base = await server(t, WebsiteContentRoutes);
  const validNotice = {
    enabled: false,
    title: 'Site Launched',
    message: 'Welcome to our launched platform.',
    supportEmail: 'support@sydneyfuneralprinting.com.au',
    buttonLabel: 'Enter Store',
  };
  const response = await fetch(`${base}/site-notice`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify(validNotice),
  });
  assert.equal(response.status, 200);
  assert.equal(update.mock.callCount(), 1);

  // Zod schema rejects invalid email and empty title
  assert.equal(
    siteNoticeSchema.safeParse({ ...validNotice, supportEmail: 'not-an-email' }).success,
    false,
  );
  assert.equal(
    siteNoticeSchema.safeParse({ ...validNotice, title: '' }).success,
    false,
  );
});

test('social tokens are authenticated-encrypted with a random nonce', () => {
  const key = Buffer.alloc(32, 1);
  const a = encryptSocialToken('private-provider-token', key);
  const b = encryptSocialToken('private-provider-token', key);
  assert.notEqual(a, b);
  assert.ok(!a.includes('private-provider-token'));
  assert.equal(decryptSocialToken(a, key), 'private-provider-token');
  const tampered = Buffer.from(a, 'base64');
  tampered[tampered.length - 1] ^= 1;
  assert.throws(() => decryptSocialToken(tampered.toString('base64'), key));
});

test('unconfigured provider fails explicitly without creating an OAuth session', async t => {
  setEnvironment(t, 'FACEBOOK_APP_ID', '');
  const create = t.mock.method(SocialSession, 'create', async () => ({}));
  await assert.rejects(
    SocialService.connect('facebook', userId),
    /not configured/,
  );
  assert.equal(create.mock.callCount(), 0);
});

test('OAuth state is bound server-side to the customer and not stored as plaintext', async t => {
  environment(t);
  const create = t.mock.method(SocialSession, 'create', async () => ({
    _id: connectionId,
  }));
  const result = await SocialService.connect('facebook', userId);
  const url = new URL(result.url);
  const state = url.searchParams.get('state');
  assert.equal(url.hostname, 'www.facebook.com');
  assert.equal(url.searchParams.get('scope'), 'user_photos');
  assert.equal(
    url.searchParams.get('redirect_uri'),
    'http://localhost:5001/api/v1/social/facebook/callback',
  );
  assert.ok(!url.searchParams.has('client_secret'));
  assert.notEqual(create.mock.calls[0].arguments[0].stateHash, state);
  assert.equal(create.mock.calls[0].arguments[0].userId, userId);
});

test('expired or replayed OAuth states cannot exchange a code', async t => {
  environment(t);
  t.mock.method(SocialSession, 'findOneAndUpdate', async () => null);
  const network = t.mock.method(global, 'fetch', async () => {
    throw new Error('must not fetch');
  });
  await assert.rejects(
    SocialService.callback('facebook', 'a'.repeat(64), 'code'),
    /expired or already used/,
  );
  assert.equal(network.mock.callCount(), 0);
});

test('a social connection belonging to another customer cannot be browsed', async t => {
  environment(t);
  const find = t.mock.method(SocialSession, 'findOne', filter => ({
    select: async () => {
      assert.equal(filter.userId, userId);
      return null;
    },
  }));
  const network = t.mock.method(global, 'fetch', async () => {
    throw new Error('must not fetch');
  });
  await assert.rejects(
    SocialService.photos('facebook', userId, connectionId),
    /expired/,
  );
  assert.equal(find.mock.callCount(), 1);
  assert.equal(network.mock.callCount(), 0);
});

test('social imports reject unselected photos and non-Meta download locations', async t => {
  t.mock.method(SocialSession, 'findOne', () => ({
    select: async () => ({
      token: 'encrypted',
      photos: [{ id: '123', url: 'http://127.0.0.1/private' }],
    }),
  }));
  const network = t.mock.method(global, 'fetch', async () => {
    throw new Error('must not fetch');
  });
  await assert.rejects(
    SocialService.importPhoto(
      'facebook',
      userId,
      'USER',
      connectionId,
      '999',
      undefined,
      'http://localhost',
    ),
    /Select a photo/,
  );
  await assert.rejects(
    SocialService.importPhoto(
      'facebook',
      userId,
      'USER',
      connectionId,
      '123',
      undefined,
      'http://localhost',
    ),
    /approved social image host/,
  );
  assert.equal(network.mock.callCount(), 0);
  for (const url of [
    'http://a.fbcdn.net/file.jpg',
    'https://a.fbcdn.net.evil.com/a.jpg',
    'https://user@a.fbcdn.net/a.jpg',
    'https://127.0.0.1/a.jpg',
  ])
    assert.equal(isMetaImageUrl(url), false);
  assert.equal(
    isMetaImageUrl('https://scontent.example.fbcdn.net/photo.jpg'),
    true,
  );
});

test('OAuth callback never exposes a provider error or token to the browser', async t => {
  const callback = t.mock.method(SocialService, 'callback', async () => {
    throw new Error('SECRET-PROVIDER-RESPONSE');
  });
  const base = await server(t, SocialRoutes);
  const response = await fetch(
    `${base}/facebook/callback?state=${'a'.repeat(64)}&code=sensitive-code`,
  );
  const html = await response.text();
  assert.equal(callback.mock.callCount(), 1);
  assert.ok(!html.includes('SECRET-PROVIDER-RESPONSE'));
  assert.ok(!html.includes('sensitive-code'));
  assert.ok(
    response.headers
      .get('content-security-policy')
      .includes("default-src 'none'"),
  );
});

test('unconfigured Google Drive provider fails explicitly without creating an OAuth session', async t => {
  setEnvironment(t, 'GOOGLE_CLIENT_ID', '');
  setEnvironment(t, 'GOOGLE_CLIENT_SECRET', '');
  setEnvironment(t, 'GOOGLE_PICKER_API_KEY', '');
  const create = t.mock.method(SocialSession, 'create', async () => ({}));
  await assert.rejects(
    SocialService.connect('google', userId),
    /Google Drive photo import is not configured yet/,
  );
  assert.equal(create.mock.callCount(), 0);
});

test('Google Drive OAuth connect URL generation sets drive.file scope, derives appId, and binds state', async t => {
  setEnvironment(t, 'NODE_ENV', 'test');
  setEnvironment(t, 'SOCIAL_FRONTEND_ORIGIN', 'http://localhost:5000');
  setEnvironment(t, 'SOCIAL_CALLBACK_BASE_URL', 'http://localhost:5001/api/v1');
  setEnvironment(
    t,
    'GOOGLE_CLIENT_ID',
    '133850107014-test.apps.googleusercontent.com',
  );
  setEnvironment(t, 'GOOGLE_CLIENT_SECRET', 'test-google-secret');
  setEnvironment(t, 'GOOGLE_PICKER_API_KEY', 'AIzaTestPickerKey');
  setEnvironment(t, 'GOOGLE_APP_ID', '');
  setEnvironment(
    t,
    'SOCIAL_TOKEN_ENCRYPTION_KEY',
    Buffer.alloc(32, 7).toString('base64'),
  );

  const cfg = socialConfiguration('google');
  assert.equal(cfg.enabled, true);
  assert.equal(cfg.googleAppId, '133850107014');

  const create = t.mock.method(SocialSession, 'create', async () => ({
    _id: connectionId,
  }));
  const result = await SocialService.connect('google', userId);
  const url = new URL(result.url);
  const state = url.searchParams.get('state');

  assert.equal(url.hostname, 'accounts.google.com');
  assert.equal(url.pathname, '/o/oauth2/v2/auth');
  assert.ok(url.searchParams.get('scope').includes('drive.file'));
  assert.ok(!url.searchParams.get('scope').includes('drive.readonly'));
  assert.equal(
    url.searchParams.get('redirect_uri'),
    'http://localhost:5001/api/v1/social/google/callback',
  );
  assert.equal(url.searchParams.get('response_type'), 'code');
  assert.equal(url.searchParams.get('access_type'), 'offline');
  assert.ok(url.searchParams.get('prompt').includes('consent'));
  assert.ok(!url.searchParams.has('client_secret'));
  assert.notEqual(create.mock.calls[0].arguments[0].stateHash, state);
  assert.equal(create.mock.calls[0].arguments[0].userId, userId);
});

test('GET /google/picker returns Picker launch config only for session owner with no-store header', async t => {
  const headers = login(t, 'USER');
  const encryptionKey = Buffer.alloc(32, 7);
  setEnvironment(t, 'NODE_ENV', 'test');
  setEnvironment(t, 'SOCIAL_FRONTEND_ORIGIN', 'http://localhost:5000');
  setEnvironment(t, 'SOCIAL_CALLBACK_BASE_URL', 'http://localhost:5001/api/v1');
  setEnvironment(
    t,
    'GOOGLE_CLIENT_ID',
    '133850107014-test.apps.googleusercontent.com',
  );
  setEnvironment(t, 'GOOGLE_CLIENT_SECRET', 'test-google-secret');
  setEnvironment(t, 'GOOGLE_PICKER_API_KEY', 'AIzaTestPickerKey');
  setEnvironment(
    t,
    'SOCIAL_TOKEN_ENCRYPTION_KEY',
    encryptionKey.toString('base64'),
  );

  const encrypted = encryptSocialToken('google-oauth-access-token', encryptionKey);
  t.mock.method(SocialSession, 'findOne', filter => ({
    select: async () => {
      assert.equal(filter.userId, userId);
      assert.equal(filter.provider, 'google');
      return { token: encrypted };
    },
  }));

  const base = await server(t, SocialRoutes);
  const response = await fetch(`${base}/google/picker?connectionId=${connectionId}`, {
    headers,
  });
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(body.data, {
    oauthToken: 'google-oauth-access-token',
    developerKey: 'AIzaTestPickerKey',
    appId: '133850107014',
  });
});

test('Google Drive import validates metadata MIME type and size before downloading', async t => {
  const encryptionKey = Buffer.alloc(32, 7);
  setEnvironment(t, 'NODE_ENV', 'test');
  setEnvironment(t, 'SOCIAL_FRONTEND_ORIGIN', 'http://localhost:5000');
  setEnvironment(t, 'SOCIAL_CALLBACK_BASE_URL', 'http://localhost:5001/api/v1');
  setEnvironment(
    t,
    'GOOGLE_CLIENT_ID',
    '133850107014-test.apps.googleusercontent.com',
  );
  setEnvironment(t, 'GOOGLE_CLIENT_SECRET', 'test-google-secret');
  setEnvironment(t, 'GOOGLE_PICKER_API_KEY', 'AIzaTestPickerKey');
  setEnvironment(
    t,
    'SOCIAL_TOKEN_ENCRYPTION_KEY',
    encryptionKey.toString('base64'),
  );

  const encrypted = encryptSocialToken('drive-token', encryptionKey);
  t.mock.method(SocialSession, 'findOne', () => ({
    select: async () => ({ token: encrypted }),
  }));

  let fetchCount = 0;
  let allowJpeg = false;
  const fetchedUrls = [];
  t.mock.method(global, 'fetch', async url => {
    const href = String(url);
    if (!allowJpeg) {
      fetchCount++;
      return new Response(
        JSON.stringify({
          id: 'file-pdf',
          name: 'order.pdf',
          mimeType: 'application/pdf',
          size: '1024',
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }
    fetchedUrls.push(href);
    if (href.includes('fields=')) {
      return new Response(
        JSON.stringify({
          id: 'file-jpg',
          name: 'portrait.jpg',
          mimeType: 'image/jpeg',
          size: '2048',
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }
    return new Response(Uint8Array.from([0xff, 0xd8, 0xff, 0xd9]), {
      status: 200,
      headers: { 'content-type': 'image/jpeg' },
    });
  });

  await assert.rejects(
    SocialService.importPhoto(
      'google',
      userId,
      'USER',
      connectionId,
      'file-pdf',
      undefined,
      'http://localhost',
    ),
    /Select a JPEG, PNG, WebP, or GIF image/,
  );
  assert.equal(fetchCount, 1);

  allowJpeg = true;
  let uploadedName = '';
  t.mock.method(MediaService, 'uploadMedia', async file => {
    uploadedName = file.originalname;
    return { _id: 'media-1', url: 'https://test.example/uploads/portrait.jpg' };
  });

  const imported = await SocialService.importPhoto(
    'google',
    userId,
    'USER',
    connectionId,
    'file-jpg',
    'template-1',
    'http://localhost',
  );
  assert.equal(imported._id, 'media-1');
  assert.equal(uploadedName, 'google-file-jpg.jpg');
  assert.equal(fetchedUrls.length, 2);
  assert.ok(fetchedUrls[1].includes('alt=media'));
});

test('Google Drive image URLs and hosts are validated while rejecting non-approved hosts', () => {
  for (const url of [
    'https://www.googleapis.com/drive/v3/files/abc123_xyz?alt=media',
    'https://lh3.googleusercontent.com/u/0/d/123456=s220',
    'https://drive.google.com/thumbnail?id=abc123_xyz&sz=w400',
  ]) {
    assert.equal(isGoogleImageUrl(url), true);
    assert.equal(isApprovedImageUrl(url), true);
  }

  for (const invalidUrl of [
    'http://www.googleapis.com/file.jpg',
    'https://drive.google.com.attacker.com/file.jpg',
    'https://user@googleapis.com/file.jpg',
    'https://127.0.0.1/drive/file.jpg',
  ]) {
    assert.equal(isGoogleImageUrl(invalidUrl), false);
    assert.equal(isApprovedImageUrl(invalidUrl), false);
  }
});

test('GET /:provider/connection restores active connected session only for the authenticated owner with no-store header', async t => {
  const headers = login(t, 'USER');
  setEnvironment(t, 'NODE_ENV', 'test');
  setEnvironment(t, 'SOCIAL_FRONTEND_ORIGIN', 'http://localhost:5000');
  setEnvironment(t, 'SOCIAL_CALLBACK_BASE_URL', 'http://localhost:5001/api/v1');
  setEnvironment(
    t,
    'GOOGLE_CLIENT_ID',
    '133850107014-test.apps.googleusercontent.com',
  );
  setEnvironment(t, 'GOOGLE_CLIENT_SECRET', 'test-google-secret');
  setEnvironment(t, 'GOOGLE_PICKER_API_KEY', 'AIzaTestPickerKey');
  setEnvironment(
    t,
    'SOCIAL_TOKEN_ENCRYPTION_KEY',
    Buffer.alloc(32, 7).toString('base64'),
  );

  const expiresAt = new Date(Date.now() + 20 * 60000);
  let activeRecord = { _id: connectionId, expiresAt };
  t.mock.method(SocialSession, 'findOne', filter => {
    assert.equal(filter.provider, 'google');
    assert.equal(filter.userId, userId);
    assert.equal(filter.status, 'connected');
    assert.ok(filter.expiresAt.$gt instanceof Date);
    return {
      sort: sortSpec => {
        assert.deepEqual(sortSpec, { expiresAt: -1 });
        return {
          select: async () => activeRecord,
        };
      },
    };
  });

  const base = await server(t, SocialRoutes);
  const response = await fetch(`${base}/google/connection`, { headers });
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(body.data.connected, true);
  assert.equal(body.data.connectionId, connectionId);
  assert.equal(body.data.expiresAt, expiresAt.toISOString());

  activeRecord = null;
  const emptyResponse = await fetch(`${base}/google/connection`, { headers });
  assert.deepEqual((await emptyResponse.json()).data, { connected: false });
});

test('DELETE /:provider/connections/:id clears all sessions for that user and provider', async t => {
  const headers = login(t, 'USER');
  const removed = t.mock.method(SocialSession, 'deleteMany', async filter => ({
    deletedCount: 1,
    filter,
  }));
  const base = await server(t, SocialRoutes);
  const response = await fetch(`${base}/google/connections/${connectionId}`, {
    method: 'DELETE',
    headers,
  });
  assert.equal(response.status, 200);
  assert.equal(removed.mock.callCount(), 1);
  assert.deepEqual(removed.mock.calls[0].arguments[0], {
    provider: 'google',
    userId,
  });
});

test('Google Drive callback stores encrypted refresh token and 24-hour session lifetime', async t => {
  const encryptionKey = Buffer.alloc(32, 7);
  setEnvironment(t, 'NODE_ENV', 'test');
  setEnvironment(t, 'SOCIAL_FRONTEND_ORIGIN', 'http://localhost:5000');
  setEnvironment(t, 'SOCIAL_CALLBACK_BASE_URL', 'http://localhost:5001/api/v1');
  setEnvironment(
    t,
    'GOOGLE_CLIENT_ID',
    '133850107014-test.apps.googleusercontent.com',
  );
  setEnvironment(t, 'GOOGLE_CLIENT_SECRET', 'test-google-secret');
  setEnvironment(t, 'GOOGLE_PICKER_API_KEY', 'AIzaTestPickerKey');
  setEnvironment(
    t,
    'SOCIAL_TOKEN_ENCRYPTION_KEY',
    encryptionKey.toString('base64'),
  );

  const sessionDoc = {
    _id: connectionId,
    provider: 'google',
    userId,
    token: undefined,
    refreshToken: undefined,
    tokenExpiresAt: undefined,
    accountId: undefined,
    status: 'exchanging',
    expiresAt: undefined,
    save: async () => sessionDoc,
  };
  t.mock.method(SocialSession, 'findOneAndUpdate', async () => sessionDoc);
  t.mock.method(SocialSession, 'deleteMany', async () => ({ deletedCount: 0 }));
  t.mock.method(global, 'fetch', async url => {
    const href = String(url);
    if (href.includes('oauth2.googleapis.com/token')) {
      return new Response(
        JSON.stringify({
          access_token: 'short-access-token',
          expires_in: 3600,
          refresh_token: 'long-refresh-token',
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }
    return new Response(JSON.stringify({ sub: 'google-user-123' }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  });

  const before = Date.now();
  const savedId = await SocialService.callback('google', 'a'.repeat(64), 'code');
  assert.equal(savedId, connectionId);
  assert.equal(
    decryptSocialToken(sessionDoc.token, encryptionKey),
    'short-access-token',
  );
  assert.equal(
    decryptSocialToken(sessionDoc.refreshToken, encryptionKey),
    'long-refresh-token',
  );
  const ttlMs = sessionDoc.expiresAt.getTime() - before;
  assert.ok(ttlMs >= 23.9 * 60 * 60000 && ttlMs <= 24.1 * 60 * 60000);
});

test('Google Drive pickerSession silently refreshes expired access tokens and clears revoked sessions', async t => {
  const encryptionKey = Buffer.alloc(32, 7);
  setEnvironment(t, 'NODE_ENV', 'test');
  setEnvironment(t, 'SOCIAL_FRONTEND_ORIGIN', 'http://localhost:5000');
  setEnvironment(t, 'SOCIAL_CALLBACK_BASE_URL', 'http://localhost:5001/api/v1');
  setEnvironment(
    t,
    'GOOGLE_CLIENT_ID',
    '133850107014-test.apps.googleusercontent.com',
  );
  setEnvironment(t, 'GOOGLE_CLIENT_SECRET', 'test-google-secret');
  setEnvironment(t, 'GOOGLE_PICKER_API_KEY', 'AIzaTestPickerKey');
  setEnvironment(
    t,
    'SOCIAL_TOKEN_ENCRYPTION_KEY',
    encryptionKey.toString('base64'),
  );

  let savedCount = 0;
  const sessionDoc = {
    _id: connectionId,
    token: encryptSocialToken('stale-access-token', encryptionKey),
    refreshToken: encryptSocialToken('valid-refresh-token', encryptionKey),
    tokenExpiresAt: new Date(Date.now() - 10 * 60000),
    save: async () => {
      savedCount++;
      return sessionDoc;
    },
  };
  t.mock.method(SocialSession, 'findOne', () => ({
    select: async () => sessionDoc,
  }));

  let refreshStatus = 200;
  t.mock.method(global, 'fetch', async () => {
    if (refreshStatus !== 200) {
      return new Response(JSON.stringify({ error: 'invalid_grant' }), {
        status: 400,
        headers: { 'content-type': 'application/json' },
      });
    }
    return new Response(
      JSON.stringify({
        access_token: 'fresh-access-token',
        expires_in: 3600,
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  });

  const config = await SocialService.pickerSession(userId, connectionId);
  assert.equal(config.oauthToken, 'fresh-access-token');
  assert.equal(savedCount, 1);
  assert.equal(
    decryptSocialToken(sessionDoc.token, encryptionKey),
    'fresh-access-token',
  );
  assert.ok(sessionDoc.tokenExpiresAt.getTime() > Date.now() + 50 * 60000);

  // When Google revokes the refresh token, the dead session is deleted and 401 is raised
  sessionDoc.tokenExpiresAt = new Date(Date.now() - 1000);
  refreshStatus = 400;
  const deleted = t.mock.method(SocialSession, 'deleteOne', async () => ({
    deletedCount: 1,
  }));
  await assert.rejects(
    SocialService.pickerSession(userId, connectionId),
    /Social connection expired/,
  );
  assert.equal(deleted.mock.callCount(), 1);
});
