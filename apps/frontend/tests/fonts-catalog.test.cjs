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

const {
  BUILTIN_FONTS,
  FONT_CATEGORIES,
  combineFonts,
} = require('../src/lib/fonts.ts');

test('BUILTIN_FONTS contains all required memorial script and serif typography', () => {
  assert.ok(BUILTIN_FONTS.length >= 70, `Expected at least 70 fonts, got ${BUILTIN_FONTS.length}`);

  const scriptFonts = BUILTIN_FONTS.filter((f) => f.category === 'script');
  assert.ok(scriptFonts.length >= 30, `Expected at least 30 script fonts, got ${scriptFonts.length}`);

  const requiredScripts = [
    'Great Vibes',
    'Alex Brush',
    'Pinyon Script',
    'Allura',
    'Parisienne',
    'Petit Formal Script',
    'Italianno',
    'Tangerine',
    'Sacramento',
    'Marck Script',
    'Birthstone',
    'WindSong',
    'Rouge Script',
  ];

  for (const fontName of requiredScripts) {
    const found = BUILTIN_FONTS.find((f) => f.name.toLowerCase() === fontName.toLowerCase());
    assert.ok(found, `Expected font "${fontName}" to be in BUILTIN_FONTS`);
    assert.equal(found.category, 'script');
  }

  const requiredSerifs = ['Cinzel', 'Cinzel Decorative', 'Cormorant Garamond', 'Playfair Display', 'EB Garamond', 'Lora'];
  for (const fontName of requiredSerifs) {
    const found = BUILTIN_FONTS.find((f) => f.name.toLowerCase() === fontName.toLowerCase());
    assert.ok(found, `Expected serif font "${fontName}" to be in BUILTIN_FONTS`);
    assert.equal(found.category, 'serif');
  }
});

test('BUILTIN_FONTS has valid names, categories, and zero duplicates', () => {
  const seen = new Set();
  const validCategories = new Set(['script', 'serif', 'sans', 'display', 'mono']);

  for (const font of BUILTIN_FONTS) {
    assert.ok(typeof font.name === 'string' && font.name.trim().length > 0, 'Font name must be non-empty');
    assert.ok(validCategories.has(font.category), `Invalid category "${font.category}" for font "${font.name}"`);

    const lower = font.name.toLowerCase();
    assert.ok(!seen.has(lower), `Duplicate font name found: "${font.name}"`);
    seen.add(lower);
  }
});

test('combineFonts correctly merges custom fonts, marks isCustom, and deduplicates', () => {
  const custom = [
    { _id: 'c1', name: 'Custom Calligraphy', category: 'script' },
    { _id: 'c2', name: 'great vibes', category: 'script' }, // Duplicate of built-in
  ];

  const merged = combineFonts(BUILTIN_FONTS, custom);

  // CustomCalligraphy should be added and marked custom
  const customItem = merged.find((f) => f.name === 'Custom Calligraphy');
  assert.ok(customItem);
  assert.equal(customItem.isCustom, true);
  assert.equal(customItem.id, 'c1');
  assert.equal(customItem.category, 'script');

  // "great vibes" duplicate should not be duplicated
  const gvCount = merged.filter((f) => f.name.toLowerCase() === 'great vibes').length;
  assert.equal(gvCount, 1);
});

test('FONT_CATEGORIES contains all valid filter categories', () => {
  const ids = FONT_CATEGORIES.map((c) => c.id);
  assert.deepEqual(ids, ['all', 'script', 'serif', 'sans', 'display', 'mono']);
});

test('admin-editor-v2 (InvitationEditor and TextEditModal) exposes Font Library Manager controls in admin mode', () => {
  const path = require('node:path');
  const invitationEditorSource = fs.readFileSync(
    path.resolve(__dirname, '../src/components/user-editor/InvitationEditor.tsx'),
    'utf8',
  );
  const textEditModalSource = fs.readFileSync(
    path.resolve(__dirname, '../src/components/user-editor/TextEditModal.tsx'),
    'utf8',
  );
  const fontLibraryModalSource = fs.readFileSync(
    path.resolve(__dirname, '../src/components/user-editor/FontLibraryModal.tsx'),
    'utf8',
  );

  // InvitationEditor should render FontLibraryModal and Manage Fonts button in admin mode
  assert.match(invitationEditorSource, /Manage Fonts/);
  assert.match(invitationEditorSource, /FontLibraryModal/);
  assert.match(invitationEditorSource, /isAdminMode=\{isAdminMode\}/);

  // TextEditModal should accept isAdminMode and support adding/deleting custom fonts
  assert.match(textEditModalSource, /isAdminMode\?: boolean/);
  assert.match(textEditModalSource, /Add to Library/);
  assert.match(textEditModalSource, /Open Font Library Manager/);

  // FontLibraryModal should wire custom-fonts-api
  assert.match(fontLibraryModalSource, /addCustomFont/);
  assert.match(fontLibraryModalSource, /deleteCustomFont/);
});
