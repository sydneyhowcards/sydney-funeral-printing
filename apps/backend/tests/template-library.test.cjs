const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const ts = require('typescript');
process.env.DATABASE_URL ||= 'mongodb://127.0.0.1:27017/unused';
process.env.JWT_SECRET ||= 'test-jwt-secret';
process.env.JWT_REFRESH_SECRET ||= 'test-refresh-secret';
process.env.STRIPE_SECRET_KEY ||= 'test-stripe';
process.env.STRIPE_WEBHOOK_SECRET ||= 'test-webhook';
require.extensions['.ts'] = (module, filename) =>
  module._compile(
    ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
      fileName: filename,
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
    }).outputText,
    filename,
  );
const { Template } = require('../src/app/modules/template/template.model');
const { TemplateService } = require('../src/app/modules/template/template.service');
const { LibraryInstall, correctLibraryFades, designFingerprint, installTemplateLibrary, updateTemplateLibrary } = require('../src/DB/templateLibrary');

const library = path.join(__dirname, '../template-library');
const files = fs.readdirSync(library).filter(f => f.endsWith('.json'));

test('library templates are added once, never overwrite, and stay deleted', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sfp-library-'));
  const uploads = path.join(dir, 'uploads');
  fs.mkdirSync(path.join(dir, 'images'));
  fs.writeFileSync(path.join(dir, 'images', 'a.jpg'), 'picture');
  const write = (id, src) => fs.writeFileSync(path.join(dir, `${id}.json`), JSON.stringify({ id, title: id, pages: [{ canvasData: { objects: [{ src }, { text: 'x' }] } }] }));
  write('good', 'library:a.jpg');
  write('bad', 'library:../../secret.jpg');
  write('mine', 'library:a.jpg');
  const installed = new Set();
  const templates = new Set(['mine']);
  const created = [];
  t.mock.method(console, 'error', () => {});
  t.mock.method(LibraryInstall, 'exists', async ({ _id }) => installed.has(_id));
  t.mock.method(LibraryInstall, 'create', async ({ _id }) => installed.add(_id));
  t.mock.method(Template, 'exists', async ({ id }) => templates.has(id));
  t.mock.method(TemplateService, 'createTemplate', async item => { created.push(item); templates.add(item.id); });
  await installTemplateLibrary(dir, uploads);
  assert.deepEqual(created.map(item => item.id), ['good']);
  assert.equal(created[0].pages[0].canvasData.objects[0].src, '/uploads/library-a.jpg');
  assert.equal(fs.readFileSync(path.join(uploads, 'library-a.jpg'), 'utf8'), 'picture');
  templates.delete('good'); // deleted in the admin
  await installTemplateLibrary(dir, uploads);
  assert.equal(created.length, 1);
  assert.equal(installed.has('bad'), false);
  fs.rmSync(dir, { recursive: true });
});

test('faded backgrounds are corrected once and other pictures left alone', async t => {
  const objects = [{ opacity: 0.38, ghosting: 100 }, { opacity: 0.5, ghosting: 100 }, { opacity: 1, ghosting: 100 }, { text: 'x' }];
  const stored = { pages: [{ canvasData: { objects } }] };
  const saves = [];
  t.mock.method(console, 'log', () => {});
  t.mock.method(TemplateService, 'getSingleTemplate', async id => (id.endsWith('-flat') ? stored : null));
  t.mock.method(TemplateService, 'updateTemplate', async (id, { pages }) => { saves.push(id); stored.pages = pages; });
  await correctLibraryFades();
  await correctLibraryFades();
  assert.deepEqual(saves, ['template-library-bowling-green-flat']);
  assert.deepEqual(stored.pages[0].canvasData.objects.map(o => o.ghosting), [38, 100, 100, undefined]);
});

test('a newer version replaces only an untouched earlier one', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sfp-library-'));
  const uploads = path.join(dir, 'uploads');
  fs.mkdirSync(path.join(dir, 'images'));
  fs.mkdirSync(path.join(dir, 'updates'));
  fs.writeFileSync(path.join(dir, 'images', 'new.jpg'), 'new');
  const pages = (src, left) => [{ canvasData: { objects: [{ src, left }] } }];
  const before = designFingerprint(pages('library:old.jpg', 5));
  assert.equal(before, designFingerprint([{ canvasData: { objects: [{ left: 5.001, src: '/uploads/library-old.jpg' }] } }]));
  const file = (name, item) => fs.writeFileSync(path.join(dir, name), JSON.stringify({ thumbnailUrl: 'library:new.jpg', pages: pages('library:new.jpg', 5), replaces: [before], ...item }));
  file('a.json', { id: 'untouched', title: 'New name', replacesTitle: 'Old name' });
  file('b.json', { id: 'edited' });
  file('c.json', { id: 'deleted' });
  file('updates/d.json', { id: 'made-in-admin', title: 'New name', replacesTitle: 'Old name' });
  file('e.json', { id: 'broken', pages: pages('library:../x.jpg', 5) });
  fs.writeFileSync(path.join(dir, 'updates', 'f.json'), JSON.stringify({ id: 'preview', thumbnailUrl: 'library:new.jpg', replacesPreview: '/uploads/blank.png' }));
  const stored = { preview: { pages: pages('/uploads/his.jpg', 1), thumbnailUrl: '/uploads/blank.png' } };
  for (const id of ['untouched', 'made-in-admin', 'broken']) stored[id] = { pages: pages('/uploads/library-old.jpg', 5) };
  stored.untouched.title = 'Old name';
  stored['made-in-admin'].title = 'His own name';
  stored.edited = { pages: pages('/uploads/library-old.jpg', 9) };
  const saves = [];
  t.mock.method(console, 'log', () => {});
  t.mock.method(console, 'error', () => {});
  t.mock.method(TemplateService, 'getSingleTemplate', async id => stored[id] || null);
  t.mock.method(TemplateService, 'updateTemplate', async (id, changes, options) => { assert.equal(options.keepOldFiles, true); saves.push(id); Object.assign(stored[id], changes); });
  await updateTemplateLibrary(dir, uploads);
  await updateTemplateLibrary(dir, uploads);
  assert.deepEqual(saves, ['untouched', 'made-in-admin', 'preview']);
  assert.equal(stored.preview.thumbnailUrl, '/uploads/library-new.jpg');
  assert.equal(stored.preview.pages[0].canvasData.objects[0].src, '/uploads/his.jpg');
  assert.equal(stored.untouched.pages[0].canvasData.objects[0].src, '/uploads/library-new.jpg');
  assert.equal(stored.untouched.title, 'New name');
  assert.equal(stored['made-in-admin'].title, 'His own name');
  assert.equal(stored.untouched.thumbnailUrl, '/uploads/library-new.jpg');
  assert.equal(fs.readFileSync(path.join(uploads, 'library-new.jpg'), 'utf8'), 'new');
  fs.rmSync(dir, { recursive: true });
});

test('every shipped template is complete', () => {
  const ids = new Set();
  for (const file of files) {
    const item = JSON.parse(fs.readFileSync(path.join(library, file), 'utf8'));
    assert.match(item.id, /^template-library-[a-z0-9-]+$/);
    assert.ok(!ids.has(item.id));
    ids.add(item.id);
    assert.ok(item.title && item.categoryId && item.bleed === 5 && item.pages.length);
    // The editor reapplies `ghosting` over `opacity`, so the two must agree.
    for (const o of item.pages.flatMap(page => page.canvasData.objects))
      if (o.ghosting !== undefined) assert.equal(o.ghosting, Math.round((o.opacity ?? 1) * 100), `${file}: ${o.id}`);
    const pictures = [item.thumbnailUrl, ...item.pages.flatMap(page => page.canvasData.objects.map(o => o.src).filter(Boolean))];
    for (const picture of pictures) {
      const name = /^library:([a-z0-9-]+\.(?:jpg|png))$/.exec(picture)?.[1];
      assert.ok(name && fs.existsSync(path.join(library, 'images', name)), `${file}: ${picture}`);
    }
  }
});
