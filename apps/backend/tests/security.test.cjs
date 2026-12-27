const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const ts = require('typescript');
// Exercise source directly without contacting MongoDB, SMTP, Stripe or loading .env.
require.extensions['.ts'] = (module, filename) => {
  const output = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
    fileName: filename,
  });
  module._compile(output.outputText, filename);
};
const configPath = require.resolve('../src/config/index.ts');
const config = {
  node_env: 'test',
  is_production: false,
  cors_origins: [],
  bcrypt_salt_rounds: '4',
  stripe_secret_key: '',
  stripe_webhook_secret: 'test-only',
  jwt: {
    jwt_secret: 'test-access',
    jwt_refresh_secret: 'test-refresh',
    jwt_expire_in: '1h',
    jwt_refresh_expire_in: '1d',
  },
  email: {},
  super_admin: {},
  database_url: 'mongodb://127.0.0.1:1/unused',
};
require.cache[configPath] = {
  id: configPath,
  filename: configPath,
  loaded: true,
  exports: { __esModule: true, default: config },
};
const { User } = require('../src/app/modules/user/user.model');
const { UserService } = require('../src/app/modules/user/user.service');
const { AuthService } = require('../src/app/modules/auth/auth.service');
const { AuthValidation } = require('../src/app/modules/auth/auth.validation');
const validateRequest =
  require('../src/app/middlewares/validateRequest').default;
const { requireCurrentSession } = require('../src/helpers/sessionHelper');
const { jwtHelper } = require('../src/helpers/jwtHelper');
const { emailHelper } = require('../src/helpers/emailHelper');
const {
  ResetToken,
} = require('../src/app/modules/resetToken/resetToken.model');
const { CartService } = require('../src/app/modules/cart/cart.service');
const { CartItem } = require('../src/app/modules/cart/cart.model');
const {
  UserDesign,
} = require('../src/app/modules/userDesign/userDesign.model');
const {
  UserDesignService,
} = require('../src/app/modules/userDesign/userDesign.service');
const { Category } = require('../src/app/modules/category/category.model');
const { Pricing } = require('../src/app/modules/category/pricing.model');
const { OrderService } = require('../src/app/modules/order/order.service');
const { Order } = require('../src/app/modules/order/order.model');
const { JobCounter } = require('../src/app/modules/order/jobNumber');
const stripeHelper = require('../src/helpers/stripeHelper');
const { priceInCents } = require('../src/helpers/pricingHelper');
const {
  localDesignPath,
  readDesignJson,
  publicObjectUrl,
} = require('../src/helpers/storageHelper');
const {
  SettingsService,
} = require('../src/app/modules/settings/settings.service');
const { MediaService } = require('../src/app/modules/media/media.service');
const { Media } = require('../src/app/modules/media/media.model');
const { Types } = require('mongoose');
const bcrypt = require('bcryptjs');
const userId = '507f1f77bcf86cd799439011';
const designId = '507f1f77bcf86cd799439012';
const cartId = '507f1f77bcf86cd799439013';
const snapshotId = '507f1f77bcf86cd799439014';
const user = {
  _id: userId,
  email: 'user@example.com',
  role: 'USER',
  status: 'active',
  verified: true,
  tokenVersion: 0,
};
const select = value => ({ select: async () => value });

test('empty passwords are rejected by validation and by the login service', async t => {
  assert.equal(
    AuthValidation.createLoginZodSchema.safeParse({
      body: { email: user.email, password: '' },
    }).success,
    false,
  );
  t.mock.method(User, 'findOne', () =>
    select({ ...user, password: 'irrelevant' }),
  );
  const compare = t.mock.method(User, 'isMatchPassword', async () => true);
  await assert.rejects(
    AuthService.loginUserFromDB({ email: user.email, password: '' }),
    /incorrect/,
  );
  assert.equal(compare.mock.callCount(), 0);
});

test('a wrong nonempty password cannot authenticate', async t => {
  t.mock.method(User, 'findOne', () => select({ ...user, password: 'hash' }));
  t.mock.method(User, 'isMatchPassword', async () => false);
  await assert.rejects(
    AuthService.loginUserFromDB({ email: user.email, password: 'wrong' }),
    /incorrect/,
  );
});

test('successful login includes the current session version', async t => {
  t.mock.method(User, 'findOne', () =>
    select({ ...user, password: 'hash', tokenVersion: 3 }),
  );
  t.mock.method(User, 'isMatchPassword', async () => true);
  const result = await AuthService.loginUserFromDB({
    email: user.email,
    password: 'valid',
  });
  assert.equal(
    jwtHelper.verifyToken(result.accessToken, config.jwt.jwt_secret)
      .tokenVersion,
    3,
  );
});

test('login portal segregation blocks admin from user portal and user from admin portal', async t => {
  // 1. Admin trying to log in on user portal -> reject
  t.mock.method(User, 'findOne', () =>
    select({ ...user, role: 'ADMIN', password: 'hash' }),
  );
  t.mock.method(User, 'isMatchPassword', async () => true);
  await assert.rejects(
    AuthService.loginUserFromDB({
      email: user.email,
      password: 'valid',
      portal: 'user',
    }),
    /Admin accounts must sign in via the admin login portal/,
  );

  // 2. Regular user trying to log in on admin portal -> reject
  t.mock.method(User, 'findOne', () =>
    select({ ...user, role: 'USER', password: 'hash' }),
  );
  await assert.rejects(
    AuthService.loginUserFromDB({
      email: user.email,
      password: 'valid',
      portal: 'admin',
    }),
    /Unauthorized. Only admins can access this portal/,
  );

  // 3. User on user portal -> allowed
  const userResult = await AuthService.loginUserFromDB({
    email: user.email,
    password: 'valid',
    portal: 'user',
  });
  assert.equal(typeof userResult.accessToken, 'string');

  // 4. Admin on admin portal -> allowed
  t.mock.method(User, 'findOne', () =>
    select({ ...user, role: 'ADMIN', password: 'hash' }),
  );
  const adminResult = await AuthService.loginUserFromDB({
    email: user.email,
    password: 'valid',
    portal: 'admin',
  });
  assert.equal(typeof adminResult.accessToken, 'string');
});

test('profile update strips role, verification, password and update operators', async t => {
  t.mock.method(User, 'isExistUserById', async () => user);
  const update = t.mock.method(User, 'findOneAndUpdate', async () => ({
    name: 'Updated',
  }));
  await UserService.updateProfileToDB(
    { id: userId },
    {
      name: 'Updated',
      role: 'SUPER_ADMIN',
      verified: true,
      password: 'bad',
      $inc: { tokenVersion: -1 },
    },
  );
  assert.deepEqual(update.mock.calls[0].arguments[1], {
    $set: { name: 'Updated' },
  });
});

test('registration cannot set verified or a privileged role', async t => {
  const create = t.mock.method(User, 'create', async data => ({
    ...data,
    _id: userId,
    toObject: () => data,
  }));
  t.mock.method(User, 'findOneAndUpdate', async () => ({}));
  t.mock.method(emailHelper, 'sendEmail', async () => {});
  await UserService.createUserToDB({
    name: 'Test',
    email: user.email,
    password: 'password123',
    verified: true,
    role: 'SUPER_ADMIN',
    authentication: { isResetPassword: true },
  });
  const data = create.mock.calls[0].arguments[0];
  assert.equal(data.verified, false);
  assert.equal(data.role, 'USER');
  assert.equal(data.authentication, undefined);
});

test('request middleware replaces the body with stripped and normalized data', async () => {
  const req = {
    body: { email: 'USER@example.com', password: 'ok', verified: true },
    params: {},
    query: {},
  };
  let error;
  await validateRequest(AuthValidation.createLoginZodSchema)(req, {}, value => {
    error = value;
  });
  assert.equal(error, undefined);
  assert.deepEqual(req.body, { email: user.email, password: 'ok' });
});

for (const [label, state, claims] of [
  [
    'deleted account',
    { ...user, status: 'delete' },
    { id: userId, role: 'USER', tokenVersion: 0 },
  ],
  ['downgraded role', user, { id: userId, role: 'ADMIN', tokenVersion: 0 }],
  [
    'revoked session',
    { ...user, tokenVersion: 2 },
    { id: userId, role: 'USER', tokenVersion: 1 },
  ],
  ['legacy token without a version', user, { id: userId, role: 'USER' }],
])
  test(`session guard rejects ${label}`, async t => {
    t.mock.method(User, 'findById', async () => state);
    await assert.rejects(requireCurrentSession(claims), /Session Expired/);
  });

test('refresh rejects deleted accounts instead of recycling claims', async t => {
  t.mock.method(User, 'findById', async () => ({ ...user, status: 'delete' }));
  const token = jwtHelper.createToken(
    { id: userId, role: 'USER', tokenVersion: 0 },
    config.jwt.jwt_refresh_secret,
    '1d',
  );
  await assert.rejects(AuthService.refreshTokenToDB(token), /Session Expired/);
});

test('empty current password cannot change a password', async t => {
  t.mock.method(User, 'findById', () => select({ ...user, password: 'hash' }));
  await assert.rejects(
    AuthService.changePasswordToDB(
      { id: userId },
      {
        currentPassword: '',
        newPassword: 'different123',
        confirmPassword: 'different123',
      },
    ),
    /incorrect/,
  );
});

test('a successful password change revokes sessions and reset tokens', async t => {
  t.mock.method(User, 'findById', () =>
    select({ ...user, password: awaitableHash }),
  );
  t.mock.method(User, 'isMatchPassword', async () => true);
  const update = t.mock.method(User, 'updateOne', async () => ({
    modifiedCount: 1,
  }));
  const remove = t.mock.method(ResetToken, 'deleteMany', async () => ({}));
  await AuthService.changePasswordToDB(
    { id: userId },
    {
      currentPassword: 'old12345',
      newPassword: 'new12345',
      confirmPassword: 'new12345',
    },
  );
  assert.equal(update.mock.calls[0].arguments[1].$inc.tokenVersion, 1);
  assert.equal(
    await bcrypt.compare(
      'new12345',
      update.mock.calls[0].arguments[1].$set.password,
    ),
    true,
  );
  assert.deepEqual(remove.mock.calls[0].arguments[0], { user: userId });
});
const awaitableHash = 'old-hash';

test('exhausted OTP attempts cannot mint reset tokens', async t => {
  t.mock.method(User, 'findOneAndUpdate', () => select(null));
  const create = t.mock.method(ResetToken, 'create', async () => ({}));
  await assert.rejects(
    AuthService.verifyEmailToDB({ email: user.email, oneTimeCode: 1234 }),
    /Invalid or expired/,
  );
  assert.equal(create.mock.callCount(), 0);
});

test('OTP consumption is atomic and cannot issue two reset tokens', async t => {
  t.mock.method(User, 'findOneAndUpdate', () =>
    select({ ...user, authentication: { oneTimeCode: 1234 } }),
  );
  t.mock.method(User, 'updateOne', async () => ({ modifiedCount: 0 }));
  const create = t.mock.method(ResetToken, 'create', async () => ({}));
  await assert.rejects(
    AuthService.verifyEmailToDB({ email: user.email, oneTimeCode: 1234 }),
    /already used/,
  );
  assert.equal(create.mock.callCount(), 0);
});

test('pricing handles nested booklet tables and flat tables in exact cents', () => {
  assert.equal(priceInCents({ 4: { 100: 161.01 } }, 100, 4, ['100']), 16101);
  assert.equal(priceInCents({ 50: 132 }, 50, 2), 13200);
  for (const qty of [0, -1, 1.5, NaN, 1000])
    assert.throws(() => priceInCents({ 50: 132 }, qty, 2, ['50']));
  assert.throws(() => priceInCents({ 4: { 100: 161 } }, 100, 8));
});

test('cart ignores a customer supplied price', async t => {
  t.mock.method(UserDesign, 'findOne', async query => {
    assert.equal(query.userId, userId);
    return { _id: designId, categoryId: 'cat-001', pageCount: 4 };
  });
  t.mock.method(Category, 'findOne', async () => ({
    id: 'cat-001',
    fields: [{ key: 'quantity', values: ['100'] }],
  }));
  t.mock.method(Pricing, 'findOne', async () => ({
    type: 'table',
    prices: { 4: { 100: 161 } },
  }));
  const create = t.mock.method(CartItem, 'create', async data => data);
  await CartService.addToCart({ userId, designId, quantity: 100, price: 0.01 });
  assert.equal(create.mock.calls[0].arguments[0].price, 1.61);
});

test('foreign designs cannot enter a cart or be quoted', async t => {
  t.mock.method(UserDesign, 'findOne', async query => {
    assert.equal(query.userId, userId);
    return null;
  });
  const create = t.mock.method(CartItem, 'create', async () => ({}));
  await assert.rejects(
    CartService.addToCart({ userId, designId, quantity: 100, price: 1 }),
    /not found/,
  );
  assert.equal(create.mock.callCount(), 0);
});

test('traversal, encoded traversal and foreign-owner local JSON paths are rejected', () => {
  for (const value of [
    `/uploads/user/${userId}/../../.env`,
    `/uploads/user/${userId}/%2e%2e/file.json`,
    `/uploads/user/${designId}/userdesign-${designId}-123.json`,
  ]) {
    assert.throws(
      () => localDesignPath(value, userId),
      /Invalid design storage/,
    );
  }
  assert.ok(
    localDesignPath(
      `/uploads/user/${userId}/userdesign-${designId}-123.json`,
      userId,
    ).endsWith('.json'),
  );
});

test('unconfigured network URLs cannot cause server-side requests', async t => {
  t.mock.method(SettingsService, 'getSettings', async () => ({
    activeStorageProvider: 'local',
  }));
  const fetch = t.mock.method(global, 'fetch', async () => {
    throw new Error('must not fetch');
  });
  await assert.rejects(
    readDesignJson('http://127.0.0.1:27017/internal', userId),
    /not configured/,
  );
  assert.equal(fetch.mock.callCount(), 0);
});

test('R2 URLs require a public HTTPS delivery domain', () => {
  assert.throws(
    () => publicObjectUrl('r2', {}, 'media/file.png'),
    /public delivery/,
  );
  assert.throws(
    () =>
      publicObjectUrl(
        'r2',
        { publicBaseUrl: 'https://abc.r2.cloudflarestorage.com' },
        'media/file.png',
      ),
    /public HTTPS/,
  );
  assert.equal(
    publicObjectUrl(
      'r2',
      { publicBaseUrl: 'https://media.example.com/' },
      'media/file.png',
    ),
    'https://media.example.com/media/file.png',
  );
});

test('media listing scopes private uploads to their owner', async t => {
  const find = t.mock.method(Media, 'find', () => ({ sort: async () => [] }));
  await MediaService.getAllMedia(undefined, userId, 'USER');
  assert.deepEqual(find.mock.calls[0].arguments[0].$or, [
    { uploadedBy: userId },
    { visibility: 'shared' },
  ]);
  await MediaService.getAllMedia('foreign-design', userId, 'USER');
  assert.equal(find.mock.calls[1].arguments[0].$or[0].uploadedBy, userId);
});

test('duplicating then deleting the original preserves the duplicate pages', async t => {
  const cwd = process.cwd();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sfp-design-test-'));
  process.chdir(dir);
  t.after(() => {
    process.chdir(cwd);
    fs.rmSync(dir, { recursive: true, force: true });
  });
  const page = {
    id: 1,
    name: 'Front',
    width: 100,
    height: 100,
    backgroundImage: null,
    hasContent: true,
    canvasData: { objects: [] },
  };
  const original = {
    _id: designId,
    userId: new Types.ObjectId(userId),
    title: 'Original',
    pages: [],
    cloudJsonUrl: `/uploads/user/${userId}/userdesign-${designId}-123.json`,
  };
  const sourcePath = localDesignPath(original.cloudJsonUrl, userId);
  fs.mkdirSync(path.dirname(sourcePath), { recursive: true });
  fs.writeFileSync(sourcePath, JSON.stringify([page]));
  let duplicate;
  t.mock.method(UserDesign, 'findOne', () => ({ lean: async () => original }));
  t.mock.method(UserDesign, 'create', async data => {
    duplicate = {
      ...data,
      _id: new Types.ObjectId(snapshotId),
      save: async () => {},
    };
    return duplicate;
  });
  t.mock.method(SettingsService, 'getSettings', async () => ({
    activeStorageProvider: 'local',
  }));
  const copy = await UserDesignService.duplicateUserDesign(designId, userId);
  assert.equal(copy.pageCount, 1);
  assert.notEqual(copy.cloudJsonUrl, original.cloudJsonUrl);
  const location = localDesignPath(copy.cloudJsonUrl, userId);
  assert.deepEqual(JSON.parse(fs.readFileSync(location, 'utf8')), [page]);
  t.mock.method(UserDesign, 'findOne', async () => original);
  t.mock.method(CartItem, 'findOne', async () => null);
  t.mock.method(Order, 'findOne', async () => null);
  t.mock.method(UserDesign, 'findByIdAndDelete', async () => original);
  t.mock.method(UserDesign, 'exists', async () => null);
  await UserDesignService.deleteUserDesign(designId, userId, 'USER');
  assert.equal(fs.existsSync(sourcePath), false);
  assert.equal(fs.existsSync(location), true);
});

test('pending checkout orders do not prevent editing the original', async t => {
  t.mock.method(UserDesign, 'findOne', async () => ({ userId }));
  t.mock.method(Order, 'findOne', async filter => {
    assert.equal(filter.paymentStatus, 'Paid');
    return null;
  });
  const update = t.mock.method(
    UserDesign,
    'findByIdAndUpdate',
    async () => ({}),
  );
  await UserDesignService.updateUserDesign(
    designId,
    userId,
    {
      title: 'Still editable',
      cloudJsonUrl: 'http://internal',
      userId: designId,
    },
    'USER',
  );
  assert.deepEqual(update.mock.calls[0].arguments[1].$set, {
    title: 'Still editable',
  });
});

test('application modules load without payment credentials; payment calls fail explicitly', () => {
  assert.equal(typeof OrderService.createCheckoutSession, 'function');
  assert.throws(() => stripeHelper.getStripe(), /not configured/);
});

test('checkout prices a print run once and starts it in Pending', async t => {
  t.mock.method(CartItem, 'find', async () => [
    { _id: cartId, designId, quantity: 50, price: 132 / 50 },
  ]);
  t.mock.method(CartService, 'quoteDesign', async () => ({
    design: { _id: designId, title: 'Print', pageCount: 4 },
    totalCents: 13200,
    price: 132 / 50,
  }));
  t.mock.method(UserDesignService, 'createOrderSnapshot', async () => ({
    _id: snapshotId,
  }));
  t.mock.method(CartService, 'quoteSavedDesign', async () => ({
    design: { _id: snapshotId, title: 'Print', pageCount: 4 },
    totalCents: 13200,
    price: 132 / 50,
  }));
  const create = t.mock.method(Order, 'create', async data => ({
    ...data,
    _id: designId,
    save: async () => {},
  }));
  let params;
  t.mock.method(stripeHelper, 'getStripe', () => ({
    checkout: {
      sessions: {
        create: async data => {
          params = data;
          return { id: 'cs_test', url: 'https://checkout.stripe.com/test' };
        },
      },
    },
  }));
  await OrderService.createCheckoutSession(
    userId,
    'Customer',
    user.email,
    '123',
    { street: 'a', city: 'b', state: 'c', zipCode: 'd', country: 'Australia' },
    [cartId],
    'https://example.com',
  );
  assert.equal(params.line_items[0].price_data.unit_amount, 13200);
  assert.equal(params.line_items[0].quantity, 1);
  assert.equal(create.mock.calls[0].arguments[0].status, 'Pending');
  assert.equal(create.mock.calls[0].arguments[0].items[0].designId, snapshotId);
  assert.equal(create.mock.calls[0].arguments[0].deliveryOption, 'pickup');
  assert.equal(create.mock.calls[0].arguments[0].shippingFee, 0);
  assert.equal(create.mock.calls[0].arguments[0].totalPrice, 132);
});

test('checkout supports Australia Post delivery option with $20 flat rate', async t => {
  t.mock.method(CartItem, 'find', async () => [
    { _id: cartId, designId, quantity: 50, price: 132 / 50 },
  ]);
  t.mock.method(CartService, 'quoteDesign', async () => ({
    design: { _id: designId, title: 'Print', pageCount: 4 },
    totalCents: 13200,
    price: 132 / 50,
  }));
  t.mock.method(UserDesignService, 'createOrderSnapshot', async () => ({
    _id: snapshotId,
  }));
  t.mock.method(CartService, 'quoteSavedDesign', async () => ({
    design: { _id: snapshotId, title: 'Print', pageCount: 4 },
    totalCents: 13200,
    price: 132 / 50,
  }));
  const create = t.mock.method(Order, 'create', async data => ({
    ...data,
    _id: designId,
    save: async () => {},
  }));
  let params;
  t.mock.method(stripeHelper, 'getStripe', () => ({
    checkout: {
      sessions: {
        create: async data => {
          params = data;
          return { id: 'cs_test_post', url: 'https://checkout.stripe.com/test' };
        },
      },
    },
  }));
  await OrderService.createCheckoutSession(
    userId,
    'Customer',
    user.email,
    '123',
    { street: '123 Test St', city: 'Sydney', state: 'NSW', zipCode: '2000', country: 'Australia' },
    [cartId],
    'https://example.com',
    'post',
  );
  assert.equal(params.line_items.length, 2);
  assert.equal(params.line_items[0].price_data.unit_amount, 13200);
  assert.equal(params.line_items[1].price_data.unit_amount, 2000);
  assert.equal(params.line_items[1].price_data.product_data.name, 'Postal Delivery');
  assert.equal(create.mock.calls[0].arguments[0].deliveryOption, 'post');
  assert.equal(create.mock.calls[0].arguments[0].shippingFee, 20);
  assert.equal(create.mock.calls[0].arguments[0].totalPrice, 152);
});

test('verification checks order ownership before contacting Stripe', async t => {
  t.mock.method(Order, 'findOne', async filter => {
    assert.equal(filter.userId, userId);
    return null;
  });
  const client = t.mock.method(stripeHelper, 'getStripe', () => {
    throw new Error('must not call');
  });
  await assert.rejects(
    OrderService.verifyCheckoutSession('cs_foreign', userId),
    /not found/,
  );
  assert.equal(client.mock.callCount(), 0);
});

test('unpaid session verification never confirms a paid order', async t => {
  t.mock.method(Order, 'findOne', async () => ({ _id: designId }));
  t.mock.method(Order, 'findById', async () => ({ paymentStatus: 'Pending' }));
  t.mock.method(stripeHelper, 'getStripe', () => ({
    checkout: {
      sessions: { retrieve: async () => ({ payment_status: 'unpaid' }) },
    },
  }));
  const result = await OrderService.verifyCheckoutSession('cs_unpaid', userId);
  assert.equal(result.paymentStatus, 'Pending');
});

test('newly paid Pending orders can be refunded idempotently', async t => {
  const order = {
    _id: designId,
    status: 'Pending',
    paymentStatus: 'Paid',
    stripeSessionId: 'cs_paid',
  };
  t.mock.method(Order, 'findById', async () => order);
  t.mock.method(Order, 'findOneAndUpdate', async () => order);
  const update = t.mock.method(Order, 'findByIdAndUpdate', async () => ({
    ...order,
    status: 'Refunded',
  }));
  let key;
  t.mock.method(stripeHelper, 'getStripe', () => ({
    checkout: {
      sessions: { retrieve: async () => ({ payment_intent: 'pi_paid' }) },
    },
    refunds: {
      create: async (_data, options) => {
        key = options.idempotencyKey;
        return { id: 're_test', status: 'succeeded' };
      },
    },
  }));
  await OrderService.refundOrder(designId);
  assert.equal(key, `refund-${designId}`);
  assert.equal(
    update.mock.calls[0].arguments[1].$set.paymentStatus,
    'Refunded',
  );
});

test('rate limits enforce independent IP and account budgets', async t => {
  const { authRateLimit } = require('../src/app/middlewares/authRateLimit');
  const Counter = require('mongoose').model('AuthCounter');
  let calls = 0;
  t.mock.method(Counter, 'findOneAndUpdate', async () => ({
    count: ++calls === 1 ? 1 : 11,
  }));
  let error;
  await authRateLimit(
    { ip: '127.0.0.1', path: '/login', body: { email: user.email } },
    {},
    value => {
      error = value;
    },
  );
  assert.equal(error.statusCode, 429);
  assert.equal(calls, 2);
});

test('sixth OTP guess is rejected even when the code is correct', async t => {
  let attempts = 0;
  t.mock.method(User, 'findOneAndUpdate', () =>
    select(
      attempts >= 5
        ? null
        : {
            ...user,
            authentication: { attempts: ++attempts, oneTimeCode: 9999 },
          },
    ),
  );
  const create = t.mock.method(ResetToken, 'create', async () => ({}));
  for (let i = 0; i < 5; i++)
    await assert.rejects(
      AuthService.verifyEmailToDB({ email: user.email, oneTimeCode: 1111 }),
    );
  await assert.rejects(
    AuthService.verifyEmailToDB({ email: user.email, oneTimeCode: 9999 }),
  );
  assert.equal(create.mock.callCount(), 0);
});

test('HTTP profile JSON cannot forward privileged fields', async t => {
  const express = require('express');
  const { UserRoutes } = require('../src/app/modules/user/user.route');
  t.mock.method(User, 'findById', async () => user);
  const update = t.mock.method(
    UserService,
    'updateProfileToDB',
    async (_claims, data) => data,
  );
  const app = express();
  app.use(express.json());
  app.use('/user', UserRoutes);
  app.use((error, _req, res, _next) =>
    res.status(error.statusCode || 400).json({ message: error.message }),
  );
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const token = jwtHelper.createToken(
    { id: userId, role: 'USER', tokenVersion: 0 },
    config.jwt.jwt_secret,
    '1h',
  );
  const response = await fetch(
    `http://127.0.0.1:${server.address().port}/user/profile`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        name: 'Safe name',
        role: 'SUPER_ADMIN',
        verified: true,
      }),
    },
  );
  assert.equal(response.status, 200);
  const forwarded = update.mock.calls[0].arguments[1];
  assert.equal(forwarded.name, 'Safe name');
  assert.equal(forwarded.role, undefined);
  assert.equal(forwarded.verified, undefined);
});

test('HTTP profile rejects oversized images and unsupported fields', async t => {
  const cwd = process.cwd();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sfp-upload-test-'));
  process.chdir(dir);
  t.after(() => {
    process.chdir(cwd);
    assert.ok(
      path.resolve(dir).startsWith(path.resolve(os.tmpdir()) + path.sep),
    );
    fs.rmSync(dir, { recursive: true, force: true });
  });
  const express = require('express');
  const upload = require('../src/app/middlewares/fileUploadHandler').default;
  const app = express();
  app.post(
    '/upload',
    (req, _res, next) => {
      req.user = { id: userId };
      next();
    },
    upload(),
    (_req, res) => res.json({ ok: true }),
  );
  app.use((error, _req, res, _next) =>
    res.status(413).json({ code: error.code }),
  );
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const oversized = new FormData();
  oversized.append(
    'image',
    new Blob([new Uint8Array(6 * 1024 * 1024)], { type: 'image/png' }),
    'test.png',
  );
  const base = `http://127.0.0.1:${server.address().port}/upload`;
  const response = await fetch(base, { method: 'POST', body: oversized });
  assert.equal(response.status, 413);
  assert.equal((await response.json()).code, 'LIMIT_FILE_SIZE');
  const badField = new FormData();
  badField.append(
    'doc',
    new Blob(['test'], { type: 'application/pdf' }),
    'test.pdf',
  );
  const second = await fetch(base, { method: 'POST', body: badField });
  assert.equal(second.status, 413);
  assert.equal((await second.json()).code, 'LIMIT_UNEXPECTED_FILE');
  assert.deepEqual(fs.readdirSync(path.join(dir, 'uploads/image')), []);
});

test('HTTP success query without a paid session cannot change the verification result', async t => {
  const express = require('express');
  const { OrderRoutes } = require('../src/app/modules/order/order.route');
  t.mock.method(User, 'findById', async () => user);
  t.mock.method(
    OrderService,
    'verifyCheckoutSession',
    async (_session, owner) => {
      assert.equal(owner, userId);
      return { success: true, paymentStatus: 'Pending' };
    },
  );
  const app = express();
  app.use('/orders', OrderRoutes);
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const token = jwtHelper.createToken(
    { id: userId, role: 'USER', tokenVersion: 0 },
    config.jwt.jwt_secret,
    '1h',
  );
  const result = await fetch(
    `http://127.0.0.1:${server.address().port}/orders/verify-session/cs_test?success=true`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  assert.equal((await result.json()).data.paymentStatus, 'Pending');
});

test('profile and checkout validation accept Australian details and reject non-Australian addresses or phones', () => {
  const { UserValidation } = require('../src/app/modules/user/user.validation');
  const { checkoutSchema } = require('../src/app/modules/order/order.validation');

  assert.equal(
    UserValidation.updateUserZodSchema.safeParse({
      name: 'Jane Smith',
      phone: '0412 345 678',
      shippingAddress: {
        street: '123 Victoria Rd',
        city: 'Drummoyne',
        state: 'nsw',
        zipCode: '2047',
        country: 'Australia',
      },
    }).success,
    true,
  );

  for (const invalidProfile of [
    { shippingAddress: { country: 'United States' } },
    { shippingAddress: { country: 'New Zealand' } },
    { shippingAddress: { state: 'CA' } },
    { shippingAddress: { zipCode: '90210' } },
    { shippingAddress: { zipCode: '0000' } },
    { phone: '+1 555 123 4567' },
  ]) {
    assert.equal(
      UserValidation.updateUserZodSchema.safeParse(invalidProfile).success,
      false,
      `Expected profile payload ${JSON.stringify(invalidProfile)} to fail validation`,
    );
  }

  assert.equal(
    checkoutSchema.safeParse({
      body: {
        customerName: 'Jane Smith',
        email: 'jane@example.com',
        phone: '+61 2 9123 4567',
        shippingAddress: {
          street: '123 Victoria Rd',
          city: 'Drummoyne',
          state: 'NSW',
          zipCode: '2047',
          country: 'Australia',
        },
        cartItemIds: ['507f1f77bcf86cd799439011'],
        originUrl: 'https://sydneyfuneralprinting.com.au',
      },
    }).success,
    true,
  );

  assert.equal(
    checkoutSchema.safeParse({
      body: {
        customerName: 'Jane Smith',
        email: 'jane@example.com',
        phone: '0412 345 678',
        shippingAddress: {
          street: '123 Main St',
          city: 'Auckland',
          state: 'NSW',
          zipCode: '2000',
          country: 'New Zealand',
        },
        cartItemIds: ['507f1f77bcf86cd799439011'],
        originUrl: 'https://sydneyfuneralprinting.com.au',
      },
    }).success,
    false,
  );
});

test('email change requires OTP verification sent to the new address and rotates session tokens', async t => {
  const express = require('express');
  const { UserRoutes } = require('../src/app/modules/user/user.route');

  const newEmail = 'new.user@example.com';
  let storedPending = null;
  let sentMail = null;

  t.mock.method(User, 'findById', async () => ({
    ...user,
    name: 'Jane <Admin>',
    email: user.email,
  }));
  t.mock.method(User, 'findOne', async filter => {
    if (filter.email === 'taken@example.com') return { _id: snapshotId };
    return null;
  });
  t.mock.method(User, 'updateOne', async (_filter, update) => {
    storedPending = update.$set.pendingEmailChange;
    return { modifiedCount: 1 };
  });
  t.mock.method(emailHelper, 'sendEmail', async mail => {
    sentMail = mail;
  });

  // 1. Reject same email or already-taken email
  await assert.rejects(
    UserService.requestEmailChangeToDB({ id: userId }, user.email),
    /already your current email/,
  );
  await assert.rejects(
    UserService.requestEmailChangeToDB({ id: userId }, 'taken@example.com'),
    /already exists/,
  );

  // 2. Request OTP for new email
  const requested = await UserService.requestEmailChangeToDB(
    { id: userId },
    '  NEW.USER@example.com ',
  );
  assert.equal(requested.pendingEmail, newEmail);
  assert.ok(storedPending.oneTimeCode >= 1000 && storedPending.oneTimeCode <= 9999);
  assert.equal(sentMail.to, newEmail);
  assert.ok(sentMail.html.includes(String(storedPending.oneTimeCode)));
  assert.ok(!sentMail.html.includes('<Admin>'));

  // 3. Reject wrong OTP
  t.mock.method(User, 'findOneAndUpdate', filter => {
    if (filter && filter['pendingEmailChange.oneTimeCode']) {
      return Promise.resolve({
        ...user,
        email: newEmail,
        tokenVersion: 1,
      });
    }
    return select({
      ...user,
      pendingEmailChange: storedPending,
    });
  });

  await assert.rejects(
    UserService.verifyEmailChangeToDB(
      { id: userId },
      { newEmail, oneTimeCode: storedPending.oneTimeCode === 1234 ? 9999 : 1234 },
    ),
    /Invalid or expired verification code/,
  );

  // 4. Valid OTP commits new email and rotates tokenVersion + tokens
  const verified = await UserService.verifyEmailChangeToDB(
    { id: userId },
    { newEmail, oneTimeCode: storedPending.oneTimeCode },
  );
  assert.equal(verified.user.email, newEmail);
  assert.equal(verified.user.tokenVersion, 1);
  const claims = jwtHelper.verifyToken(
    verified.accessToken,
    config.jwt.jwt_secret,
  );
  assert.equal(claims.email, newEmail);
  assert.equal(claims.tokenVersion, 1);

  // 5. HTTP endpoints require authentication
  const app = express();
  app.use(express.json());
  app.use('/user', UserRoutes);
  app.use((error, _req, res, _next) =>
    res.status(error.statusCode || 400).json({ message: error.message }),
  );
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));

  const unauthRes = await fetch(
    `http://127.0.0.1:${server.address().port}/user/email-change/request`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ newEmail }),
    },
  );
  assert.equal(unauthRes.status, 401);
});

test('verifying an unverified account OTP issues session tokens while verified reset OTP issues a reset token', async t => {
  t.mock.method(User, 'findOneAndUpdate', () =>
    select({
      ...user,
      verified: false,
      authentication: { oneTimeCode: 1234 },
    }),
  );
  t.mock.method(User, 'updateOne', async () => ({ modifiedCount: 1 }));
  const createReset = t.mock.method(ResetToken, 'create', async () => ({}));

  const signupVerified = await AuthService.verifyEmailToDB({
    email: user.email,
    oneTimeCode: 1234,
  });
  assert.equal(createReset.mock.callCount(), 0);
  assert.equal(typeof signupVerified.data.accessToken, 'string');
  assert.equal(typeof signupVerified.data.refreshToken, 'string');
  const claims = jwtHelper.verifyToken(
    signupVerified.data.accessToken,
    config.jwt.jwt_secret,
  );
  assert.equal(claims.id, userId);
  assert.equal(claims.role, 'USER');

  t.mock.method(User, 'findOneAndUpdate', () =>
    select({
      ...user,
      verified: true,
      authentication: { oneTimeCode: 5678 },
    }),
  );
  const resetVerified = await AuthService.verifyEmailToDB({
    email: user.email,
    oneTimeCode: 5678,
  });
  assert.equal(createReset.mock.callCount(), 1);
  assert.equal(typeof resetVerified.data, 'string');
});

test('User.toJSON strips password, authentication, and pendingEmailChange', () => {
  const doc = new User({
    name: 'Test User',
    email: 'strip@example.com',
    password: 'hashed-password-value',
    role: 'USER',
    authentication: { oneTimeCode: 4321 },
    pendingEmailChange: {
      email: 'next@example.com',
      codeHash: 'secret-hash',
      expiresAt: new Date(Date.now() + 60_000),
    },
  });
  const json = doc.toJSON();
  assert.equal(json.password, undefined);
  assert.equal(json.authentication, undefined);
  assert.equal(json.pendingEmailChange, undefined);
  assert.equal(json.email, 'strip@example.com');
});

test('AdminService blocks ADMIN from creating or modifying SUPER_ADMIN accounts', async t => {
  const { AdminService } = require('../src/app/modules/admin/admin.service');
  await assert.rejects(
    AdminService.createAdminToDB(
      {
        name: 'Rogue Super',
        email: 'rogue@example.com',
        password: 'StrongPassword123',
        role: 'SUPER_ADMIN',
      },
      { id: userId, role: 'ADMIN' },
    ),
    /Only a Super Admin/i,
  );

  t.mock.method(User, 'findById', async () => ({
    _id: designId,
    role: 'SUPER_ADMIN',
    email: 'owner@example.com',
  }));
  await assert.rejects(
    AdminService.updateAdminToDB(
      designId,
      { name: 'Tampered' },
      { id: userId, role: 'ADMIN' },
    ),
    /Only a Super Admin/i,
  );
});

test('updateUserDesign cannot forge pageCount or strip isPdfUpload', async t => {
  t.mock.method(UserDesign, 'findOne', async () => ({
    _id: designId,
    userId,
    isPdfUpload: true,
    pageCount: 12,
  }));
  t.mock.method(Order, 'findOne', async () => null);
  const update = t.mock.method(
    UserDesign,
    'findByIdAndUpdate',
    async () => ({ _id: designId, pageCount: 12, isPdfUpload: true }),
  );

  await UserDesignService.updateUserDesign(
    designId,
    userId,
    {
      title: 'Safe update',
      pageCount: 2,
      isPdfUpload: false,
      pdfUrl: 'https://evil.example/a.pdf',
      cloudJsonUrl: 'https://evil.example/a.json',
      userId: snapshotId,
    },
    'USER',
  );

  const setPatch = update.mock.calls[0].arguments[1].$set;
  assert.deepEqual(setPatch, { title: 'Safe update' });
  assert.equal('pageCount' in setPatch, false);
  assert.equal('isPdfUpload' in setPatch, false);
  assert.equal('pdfUrl' in setPatch, false);
});

test('priceInCents supports both [pageCount][quantity] and [quantity][pageCount] pricing maps', () => {
  assert.equal(priceInCents({ 4: { 50: 132 } }, 50, 4), 13200);
  assert.equal(priceInCents({ 50: { 4: 132 } }, 50, 4), 13200);
  assert.equal(priceInCents({ 50: 99 }, 50, 1), 9900);
});

test('refundOrder clears pending reservation when Stripe refund fails', async t => {
  const order = {
    _id: designId,
    status: 'Pending',
    paymentStatus: 'Paid',
    stripeSessionId: 'cs_fail_refund',
  };
  t.mock.method(Order, 'findById', async () => order);
  t.mock.method(Order, 'findOneAndUpdate', async () => order);
  const cleanup = t.mock.method(Order, 'updateOne', async () => ({
    modifiedCount: 1,
  }));
  t.mock.method(stripeHelper, 'getStripe', () => ({
    checkout: {
      sessions: { retrieve: async () => ({ payment_intent: 'pi_fail' }) },
    },
    refunds: {
      create: async () => {
        throw new Error('Stripe transient error');
      },
    },
  }));

  await assert.rejects(
    OrderService.refundOrder(designId),
    /Stripe transient error/,
  );
  assert.equal(cleanup.mock.callCount(), 1);
  assert.deepEqual(cleanup.mock.calls[0].arguments[0], {
    _id: designId,
    stripeRefundId: 'pending',
  });
  assert.deepEqual(cleanup.mock.calls[0].arguments[1], {
    $unset: { stripeRefundId: 1 },
  });
});

test('verifyCheckoutSession sends order confirmation email only once across racing calls', async t => {
  const order = {
    _id: designId,
    userId,
    orderNumber: 'SFP-RACE-1',
    customerName: 'Alex',
    email: 'alex@example.com',
    totalPrice: 132,
    paymentStatus: 'Pending',
    status: 'Pending',
    cartItemIds: [],
    items: [{ title: 'Booklet', category: 'Booklets', quantity: 50, price: 132 }],
  };
  let paid = false;
  t.mock.method(Order, 'findOne', async () => order);
  t.mock.method(Order, 'findOneAndUpdate', async () => {
    if (paid) return null;
    paid = true;
    return { ...order, paymentStatus: 'Paid' };
  });
  t.mock.method(Order, 'findById', async () => ({
    ...order,
    paymentStatus: 'Paid',
  }));
  t.mock.method(stripeHelper, 'getStripe', () => ({
    checkout: {
      sessions: {
        retrieve: async () => ({
          id: 'cs_race',
          payment_status: 'paid',
          currency: 'aud',
          amount_total: 13200,
          payment_intent: 'pi_race',
          metadata: { orderId: designId },
        }),
      },
    },
  }));
  const sendEmail = t.mock.method(emailHelper, 'sendEmail', async () => {});

  const issue = t.mock.method(JobCounter, 'findOneAndUpdate', async () => ({
    issued: 1,
  }));
  const rename = t.mock.method(Order, 'updateOne', async () => ({}));

  await OrderService.verifyCheckoutSession('cs_race', userId);
  await OrderService.verifyCheckoutSession('cs_race', userId);
  assert.equal(sendEmail.mock.callCount(), 1);
  // One payment uses exactly one job number, and the email shows it.
  assert.equal(issue.mock.callCount(), 1);
  assert.deepEqual(rename.mock.calls[0].arguments[1], {
    $set: { orderNumber: 'SFP1001' },
  });
  assert.match(
    JSON.stringify(sendEmail.mock.calls[0].arguments[0]),
    /SFP1001/,
  );

  // If numbering fails, the payment still counts and the email still goes out.
  paid = false;
  t.mock.method(console, 'error', () => {});
  t.mock.method(JobCounter, 'findOneAndUpdate', async () => {
    throw new Error('numbering down');
  });
  const result = await OrderService.verifyCheckoutSession('cs_race', userId);
  assert.equal(result.paymentStatus, 'Paid');
  assert.equal(sendEmail.mock.callCount(), 2);
  assert.match(
    JSON.stringify(sendEmail.mock.calls[1].arguments[0]),
    /SFP-RACE-1/,
  );
});

test('MediaRoutes rejects SVG uploads with HTTP 400', async t => {
  const express = require('express');
  const { MediaRoutes } = require('../src/app/modules/media/media.route');
  t.mock.method(User, 'findById', async () => user);

  const token = jwtHelper.createToken(
    { id: userId, role: 'USER', tokenVersion: 0, tokenType: 'access' },
    config.jwt.jwt_secret,
    '1h',
  );
  const app = express();
  app.use('/media', MediaRoutes);
  app.use((error, _req, res, _next) =>
    res.status(error.statusCode || 500).json({ message: error.message }),
  );
  const srv = app.listen(0, '127.0.0.1');
  await new Promise(resolve => srv.once('listening', resolve));
  t.after(() => new Promise(resolve => srv.close(resolve)));

  const form = new FormData();
  form.append(
    'file',
    new Blob(['<svg xmlns="http://www.w3.org/2000/svg"></svg>'], {
      type: 'image/svg+xml',
    }),
    'evil.svg',
  );

  const res = await fetch(
    `http://127.0.0.1:${srv.address().port}/media/upload`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    },
  );
  const body = await res.json();
  assert.equal(res.status, 400);
  assert.match(body.message, /Invalid file type/i);
});
