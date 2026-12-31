const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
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
      jwt: { jwt_secret: 'test-access' },
      email: {},
      super_admin: {},
    },
  },
};
const { Category } = require('../src/app/modules/category/category.model');
const {
  CategoryValidation,
} = require('../src/app/modules/category/category.validation');
const {
  CategoryService,
} = require('../src/app/modules/category/category.service');
const { Template } = require('../src/app/modules/template/template.model');
const {
  TemplateService,
} = require('../src/app/modules/template/template.service');
const {
  TemplateRoutes,
} = require('../src/app/modules/template/template.route');
const {
  listAdminTemplates,
  templateListQuery,
  templateFilter,
  copyTemplateSchema,
  copyTemplate,
  importPersonalDesign,
} = require('../src/app/modules/template/template.admin');
const {
  backfillPaperDescriptions,
  auditTemplateCategories,
  categorySuggestion,
  migrateUploadUrls,
  normalizeUploadUrlString,
  normalizeUploadUrlsInValue,
} = require('../src/DB/adminMigration');
const {
  WebsiteContent,
} = require('../src/app/modules/websiteContent/websiteContent.model');
const {
  SettingsService,
} = require('../src/app/modules/settings/settings.service');
const {
  UserDesign,
} = require('../src/app/modules/userDesign/userDesign.model');
const { User } = require('../src/app/modules/user/user.model');
const { jwtHelper } = require('../src/helpers/jwtHelper');
const templateMedia = require('../src/helpers/templateMedia');
const { Media } = require('../src/app/modules/media/media.model');
const { MediaService } = require('../src/app/modules/media/media.service');
const express = require('express');
const userId = '507f1f77bcf86cd799439011';
async function server(t) {
  const app = express();
  app.use(express.json());
  app.use(TemplateRoutes);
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
function login(t, role) {
  t.mock.method(User, 'findById', async () => ({
    _id: userId,
    role,
    status: 'active',
    verified: true,
    tokenVersion: 0,
  }));
  return {
    Authorization: `Bearer ${jwtHelper.createToken({ id: userId, role, tokenVersion: 0 }, 'test-access', '1h')}`,
    'Content-Type': 'application/json',
  };
}
const product = { id: 'bookmarks', name: 'Bookmarks' };
const sourceTemplate = () => ({
  id: 'original',
  title: 'Original',
  categoryId: 'bookmarks',
  category: 'Bookmarks',
  canvasSize: { width: 142, height: 595 },
  finalSize: { width: 170, height: 623 },
  bleed: 5,
  isPublic: true,
  version: '1',
  thumbnailUrl: '/uploads/shared.jpg',
  pages: [
    {
      id: 1,
      name: 'Front',
      width: 142,
      height: 595,
      canvasData: { objects: [{ id: 'photo', src: '/uploads/shared.jpg' }] },
    },
  ],
});

test('paper labels validate, round-trip independently of descriptions, and can be cleared', async t => {
  const input = {
    description: 'Short',
    longDescription: 'Long',
    paperDescription: '  Printed on test stock  ',
  };
  const payload = CategoryValidation.updateCategoryZodSchema.parse({
    body: input,
  }).body;
  assert.equal(payload.paperDescription, 'Printed on test stock');
  t.mock.method(Category, 'findOne', async () => ({ id: product.id }));
  const update = t.mock.method(
    Category,
    'findOneAndUpdate',
    async (_filter, body) => ({ id: product.id, ...body }),
  );
  assert.equal(
    (await CategoryService.updateCategoryInDB(product.id, payload)).description,
    'Short',
  );
  await CategoryService.updateCategoryInDB(product.id, {
    paperDescription: '',
  });
  assert.equal(update.mock.calls[1].arguments[1].paperDescription, '');
  assert.equal(
    CategoryValidation.updateCategoryZodSchema.safeParse({
      body: { paperDescription: 'a'.repeat(501) },
    }).success,
    false,
  );
});

test('stock backfill only targets absent fields and preserves deliberately empty copy', async t => {
  const update = t.mock.method(Category, 'updateOne', async () => ({}));
  await backfillPaperDescriptions();
  assert.ok(update.mock.callCount() >= 4);
  for (const call of update.mock.calls)
    assert.deepEqual(call.arguments[0].paperDescription, { $exists: false });
});

test('category audit proposes exact unique matches without writing records', async t => {
  const categories = [product, { id: 'cards', name: 'Cards' }];
  t.mock.method(Category, 'find', () => ({
    select: () => ({ lean: async () => categories }),
  }));
  t.mock.method(Template, 'find', () => ({
    select: () => ({
      lean: async () => [
        { id: 'ok', categoryId: 'cards' },
        { id: 'legacy', category: ' Bookmarks ' },
        { id: 'unknown', category: 'Unknown' },
      ],
    }),
  }));
  const writes = t.mock.method(Template, 'updateOne', async () => {
    throw new Error('must not write');
  });
  const report = await auditTemplateCategories();
  assert.deepEqual(
    report.map(row => row.id),
    ['legacy', 'unknown'],
  );
  assert.equal(report[0].suggestedCategoryId, 'bookmarks');
  assert.equal(report[1].suggestedCategoryId, undefined);
  assert.equal(
    categorySuggestion('Bookmarks', [
      product,
      { id: 'ambiguous', name: 'Bookmarks' },
    ]),
    undefined,
  );
  assert.equal(writes.mock.callCount(), 0);
});

test('literal search cannot inject regex and unassigned includes invalid category IDs', () => {
  const filter = templateFilter('__unassigned__', 'A.*(test)', ['cards']);
  assert.deepEqual(filter.categoryId, { $nin: ['cards'] });
  const pattern = new RegExp(filter.title.$regex, filter.title.$options);
  assert.ok(pattern.test('A.*(test)'));
  assert.equal(pattern.test('Anythingtest'), false);
  assert.equal(templateListQuery.safeParse({ page: 0 }).success, false);
  assert.equal(templateListQuery.safeParse({ limit: 1000 }).success, false);
});

test('60+ template management uses stable server pagination and product counts', async t => {
  const rows = Array.from({ length: 65 }, (_, i) => ({
    id: `template-${i}`,
    title: `Template ${String(i).padStart(2, '0')}`,
    categoryId: 'bookmarks',
  }));
  let skip, limit, sort, filter;
  t.mock.method(Category, 'find', () => ({
    select: () => ({ lean: async () => [product] }),
  }));
  t.mock.method(Template, 'find', value => {
    filter = value;
    const query = {
      select: () => query,
      sort: value => {
        sort = value;
        return query;
      },
      skip: value => {
        skip = value;
        return query;
      },
      limit: value => {
        limit = value;
        return query;
      },
      lean: async () => rows.slice(skip, skip + limit),
    };
    return query;
  });
  t.mock.method(Template, 'countDocuments', async () => rows.length);
  t.mock.method(Template, 'aggregate', async () => [
    { _id: 'bookmarks', count: 65 },
    { _id: 'deleted-product', count: 2 },
  ]);
  const result = await listAdminTemplates({
    categoryId: 'bookmarks',
    page: '3',
    limit: '24',
    sort: 'name',
  });
  assert.equal(skip, 48);
  assert.equal(limit, 24);
  assert.equal(result.items.length, 17);
  assert.equal(result.total, 65);
  assert.deepEqual(sort, { title: 1, id: 1 });
  assert.equal(filter.categoryId, 'bookmarks');
  assert.equal(result.counts.bookmarks, 65);
  assert.equal(result.counts.__unassigned__, 2);
});

test('named copy writes independent page JSON and deletion of original leaves copy intact', async t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'sfp-admin-copy-'));
  const originalCwd = process.cwd();
  process.chdir(directory);
  t.after(() => {
    process.chdir(originalCwd);
    fs.rmSync(directory, { recursive: true, force: true });
  });
  const source = sourceTemplate();
  const before = JSON.stringify(source);
  t.mock.method(TemplateService, 'getSingleTemplate', async () => source);
  t.mock.method(Category, 'findOne', async () => product);
  t.mock.method(Category, 'find', async () => [product]);
  t.mock.method(SettingsService, 'getSettings', async () => ({
    activeStorageProvider: 'local',
  }));
  t.mock.method(Template, 'findOne', async () => null);
  const created = t.mock.method(Template, 'create', async data => data);
  const copy = await copyTemplate('original', 'New name', 'bookmarks');
  assert.notEqual(copy.id, source.id);
  assert.equal(copy.title, 'New name');
  assert.equal(JSON.stringify(source), before);
  assert.equal(copy.categoryId, 'bookmarks');
  assert.equal(created.mock.callCount(), 1);
  const file = path.join(directory, copy.cloudJsonUrl);
  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), source.pages);
  const oldFile = path.join(
    directory,
    'uploads/admin/template-original-123.json',
  );
  fs.writeFileSync(oldFile, '[]');
  t.mock.method(Template, 'findOneAndDelete', async () => ({
    cloudJsonUrl: '/uploads/admin/template-original-123.json',
  }));
  await TemplateService.deleteTemplate('original');
  assert.equal(fs.existsSync(oldFile), false);
  assert.ok(fs.existsSync(file));
});

test('copy validation rejects blank names and known cross-product copies', async t => {
  assert.equal(
    copyTemplateSchema.safeParse({
      body: { title: '   ', categoryId: 'bookmarks' },
    }).success,
    false,
  );
  t.mock.method(TemplateService, 'getSingleTemplate', async () =>
    sourceTemplate(),
  );
  t.mock.method(Category, 'findOne', async () => ({
    id: 'cards',
    name: 'Cards',
  }));
  t.mock.method(Category, 'exists', async () => ({ _id: 'exists' }));
  await assert.rejects(
    () => copyTemplate('original', 'Copy', 'cards'),
    /within its product/,
  );
});

test('personal design conversion cannot read another account or order snapshot', async t => {
  const find = t.mock.method(UserDesign, 'findOne', async () => null);
  await assert.rejects(
    () => importPersonalDesign(userId, userId, 'Copy', 'bookmarks'),
    /not found/,
  );
  assert.deepEqual(find.mock.calls[0].arguments[0], {
    _id: userId,
    userId,
    isOrderSnapshot: { $ne: true },
  });
});

test('personal conversion is explicit, private and excludes purchase/ownership metadata', async t => {
  const source = {
    ...sourceTemplate(),
    isOrderSnapshot: false,
    userId,
    isOrdered: true,
  };
  t.mock.method(UserDesign, 'findOne', async () => source);
  t.mock.method(Category, 'findOne', async () => product);
  const create = t.mock.method(
    TemplateService,
    'createTemplate',
    async data => data,
  );
  const copy = await importPersonalDesign(
    userId,
    userId,
    'Private copy',
    'bookmarks',
  );
  assert.equal(copy.isPublic, false);
  assert.equal(copy.userId, undefined);
  assert.equal(copy.isOrdered, undefined);
  assert.equal(source.title, 'Original');
  assert.equal(create.mock.callCount(), 1);
});

test('saved template references block destructive media deletion', async t => {
  assert.ok(
    templateMedia.containsMedia(
      { objects: [{ src: '/uploads/photo.jpg' }] },
      '/uploads/photo.jpg',
    ),
  );
  t.mock.method(Media, 'findById', async () => ({
    url: '/uploads/photo.jpg',
    uploadedBy: userId,
  }));
  t.mock.method(templateMedia, 'mediaUsedByTemplate', async () => true);
  const remove = t.mock.method(Media, 'findByIdAndDelete', async () => ({}));
  await assert.rejects(
    () => MediaService.deleteMedia(userId, userId, 'ADMIN'),
    /used by a saved template/,
  );
  assert.equal(remove.mock.callCount(), 0);
});

test('customers cannot list management data, copy templates or convert personal designs', async t => {
  const headers = login(t, 'USER');
  const base = await server(t);
  for (const [url, method] of [
    ['/manage', 'GET'],
    ['/category-audit', 'GET'],
    ['/original/copy', 'POST'],
    ['/personal-designs', 'GET'],
    [`/personal-designs/${userId}/copy`, 'POST'],
  ]) {
    const response = await fetch(`${base}${url}`, {
      method,
      headers,
      ...(method === 'POST'
        ? { body: JSON.stringify({ title: 'Copy', categoryId: 'bookmarks' }) }
        : {}),
    });
    assert.equal(response.status, 403, url);
  }
});

test('private templates are hidden publicly but available to authenticated authors', async t => {
  t.mock.method(TemplateService, 'getSingleTemplate', async () => ({
    ...sourceTemplate(),
    isPublic: false,
  }));
  const base = await server(t);
  assert.equal((await fetch(`${base}/private`)).status, 404);
  const headers = login(t, 'ADMIN');
  assert.equal((await fetch(`${base}/private`, { headers })).status, 200);
});

test('migrateUploadUrls normalizes legacy test domain URLs across DB records and local design JSON files', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sfp-migrate-urls-'));
  const prevCwd = process.cwd();
  process.chdir(dir);
  t.after(() => {
    process.chdir(prevCwd);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  const adminDir = path.join(dir, 'uploads/admin');
  const userDir = path.join(dir, `uploads/user/${userId}`);
  fs.mkdirSync(adminDir, { recursive: true });
  fs.mkdirSync(userDir, { recursive: true });
  const tplJsonRel = '/uploads/admin/template-tpl1-123.json';
  const designJsonRel = `/uploads/user/${userId}/userdesign-${userId}-456.json`;
  fs.writeFileSync(
    path.join(dir, tplJsonRel),
    JSON.stringify([{ canvasData: { objects: [{ src: 'https://test.sydneyfuneralprinting.com.au/uploads/bg.jpg' }] } }]),
  );
  fs.writeFileSync(
    path.join(dir, designJsonRel),
    JSON.stringify([{ canvasData: { objects: [{ src: 'https://test.sydneyfuneralprinting.com.au/uploads/portrait.jpg' }] } }]),
  );

  assert.equal(
    normalizeUploadUrlString('https://test.sydneyfuneralprinting.com.au/uploads/a.png'),
    '/uploads/a.png',
  );
  assert.equal(
    normalizeUploadUrlString('https://cdn.example.com/media/uploads/file.png'),
    'https://cdn.example.com/media/uploads/file.png',
  );

  t.mock.method(Category, 'find', async () => []);
  const tplUpdates = [];
  t.mock.method(Template, 'find', () => ({
    select: async () => [
      {
        _id: 't1',
        thumbnailUrl: 'https://test.sydneyfuneralprinting.com.au/uploads/thumb.jpg',
        cloudJsonUrl: `https://test.sydneyfuneralprinting.com.au${tplJsonRel}`,
        pages: [],
      },
    ],
  }));
  t.mock.method(Template, 'updateOne', async (_f, u) => tplUpdates.push(u.$set));

  const designUpdates = [];
  t.mock.method(UserDesign, 'find', () => ({
    select: async () => [
      {
        _id: 'd1',
        userId,
        thumbnailUrl: 'https://test.sydneyfuneralprinting.com.au/uploads/dthumb.jpg',
        pdfUrl: 'https://test.sydneyfuneralprinting.com.au/uploads/art.pdf',
        previewUrls: ['https://test.sydneyfuneralprinting.com.au/uploads/p1.png'],
        cloudJsonUrl: `https://test.sydneyfuneralprinting.com.au${designJsonRel}`,
        pages: [],
      },
    ],
  }));
  t.mock.method(UserDesign, 'updateOne', async (_f, u) => designUpdates.push(u.$set));

  const mediaUpdates = [];
  t.mock.method(Media, 'find', () => ({
    select: async () => [{ _id: 'm1', url: 'https://test.sydneyfuneralprinting.com.au/uploads/photo.jpg' }],
  }));
  t.mock.method(Media, 'updateOne', async (_f, u) => mediaUpdates.push(u.$set));

  const siteUpdates = [];
  t.mock.method(WebsiteContent, 'find', async () => [
    { _id: 'w1', content: { sections: [{ imageUrl: 'https://test.sydneyfuneralprinting.com.au/uploads/guide.jpg' }] } },
  ]);
  t.mock.method(WebsiteContent, 'updateOne', async (_f, u) => siteUpdates.push(u.$set));

  await migrateUploadUrls();

  assert.deepEqual(tplUpdates[0], {
    thumbnailUrl: '/uploads/thumb.jpg',
    cloudJsonUrl: tplJsonRel,
  });
  assert.deepEqual(designUpdates[0], {
    thumbnailUrl: '/uploads/dthumb.jpg',
    pdfUrl: '/uploads/art.pdf',
    previewUrls: ['/uploads/p1.png'],
    cloudJsonUrl: designJsonRel,
  });
  assert.deepEqual(mediaUpdates[0], { url: '/uploads/photo.jpg' });
  assert.equal(siteUpdates[0].content.sections[0].imageUrl, '/uploads/guide.jpg');
  assert.equal(
    JSON.parse(fs.readFileSync(path.join(dir, tplJsonRel), 'utf8'))[0].canvasData.objects[0].src,
    '/uploads/bg.jpg',
  );
  assert.equal(
    JSON.parse(fs.readFileSync(path.join(dir, designJsonRel), 'utf8'))[0].canvasData.objects[0].src,
    '/uploads/portrait.jpg',
  );

  assert.equal(
    templateMedia.containsMedia(
      { objects: [{ src: 'https://test.sydneyfuneralprinting.com.au/uploads/photo.jpg' }] },
      '/uploads/photo.jpg',
    ),
    true,
  );
});

test('tidying picture addresses never touches the wording of a design', () => {
  const design = { text: '      Jack\nBrennan\n', src: 'https://sydneyfuneralprinting.com.au/uploads/a.png' };
  assert.deepEqual(normalizeUploadUrlsInValue(design), {
    value: { text: '      Jack\nBrennan\n', src: '/uploads/a.png' },
    changed: true,
  });
  assert.equal(normalizeUploadUrlsInValue({ text: '  Jack ' }).changed, false);
});
