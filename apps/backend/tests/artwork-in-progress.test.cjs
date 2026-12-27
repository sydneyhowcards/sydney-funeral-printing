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
      },
    }).outputText,
    filename,
  );
const {
  buildArtworkInProgress,
} = require('../src/app/modules/order/artworkInProgress.ts');

const now = new Date('2026-12-27T00:00:00Z');
const ago = days => new Date(now.getTime() - days * 86400000);
const user = (id, days, extra) => ({
  _id: id,
  name: id,
  email: `${id}@example.test`,
  verified: true,
  createdAt: ago(days),
  ...extra,
});
const design = (id, userId, started, touched = started) => ({
  _id: id,
  userId,
  title: id,
  createdAt: ago(started),
  updatedAt: ago(touched),
});

test('lists each stage, newest first, and flags designs gone quiet', () => {
  const { entries } = buildArtworkInProgress(
    [user('new', 1, { verified: false }), user('saver', 20), user('buyer', 5)],
    [design('quiet', 'saver', 20, 8), design('carted', 'buyer', 5, 4)],
    [{ designId: 'carted', quantity: 100, updatedAt: ago(0) }],
    [],
    now,
  );
  assert.deepEqual(
    entries.map(e => [e.id, e.stage, e.goneQuiet]),
    [
      ['carted', 'in-cart', false],
      ['new', 'signed-up', false],
      ['quiet', 'design-saved', true],
    ],
  );
  assert.equal(entries[0].quantity, 100);
  assert.equal(entries[1].emailConfirmed, false);
});

test('ordered designs leave the list, but return if put back in the cart', () => {
  const users = [user('a', 3)];
  const designs = [design('done', 'a', 3), design('old-style', 'a', 3)];
  const orders = [
    {
      userId: 'a',
      items: [
        { sourceDesignId: 'done', designId: 'copy' },
        { designId: 'old-style' },
      ],
    },
  ];
  assert.equal(
    buildArtworkInProgress(users, designs, [], orders, now).entries.length,
    0,
  );
  const cart = [{ designId: 'done', quantity: 50, updatedAt: ago(1) }];
  assert.deepEqual(
    buildArtworkInProgress(users, designs, cart, orders, now).entries.map(
      e => e.id,
    ),
    ['done'],
  );
});

test('leaves out people with no matching customer account and anything too old', () => {
  const { entries } = buildArtworkInProgress(
    [user('ancient', 200)],
    [design('admins-own', 'admin', 1)],
    [],
    [],
    now,
  );
  assert.deepEqual(entries, []);
});

test('counts the last 30 days of sign-ups through to orders', () => {
  const { summary } = buildArtworkInProgress(
    [user('a', 1), user('b', 2), user('c', 3), user('old', 60)],
    [design('d1', 'a', 1), design('d2', 'old', 60)],
    [],
    [{ userId: 'b', items: [] }, { userId: 'old', items: [] }],
    now,
  );
  assert.deepEqual(summary, { days: 30, signedUp: 3, savedDesign: 2, ordered: 1 });
});
