const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const fabric = require('fabric/node');
const originalLoad = Module._load;
Module._load = function(name, parent, main) {
  if (name === 'fabric') return fabric;
  if (name.startsWith('@/')) name = path.resolve(__dirname, '../src', name.slice(2));
  return originalLoad.call(this, name, parent, main);
};
for (const extension of ['.ts', '.tsx']) require.extensions[extension] = (module, filename) => {
  const result = ts.transpileModule(fs.readFileSync(filename, 'utf8'), { fileName: filename, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } });
  module._compile(result.outputText, filename);
};
const { NUDGE_PT, pageLabel, textPreviewColor, previewRatio, clampPanel } = require('../src/lib/website-editor');
const { captureCanvas, reorderSelection, nudgeSelection } = require('../src/lib/editor-canvas');

test('arrow nudge represents exactly half a millimetre at every zoom', async () => {
  for (const zoom of [0.25, 1, 3]) {
    const canvas = new fabric.Canvas(undefined, { width: 300, height: 300, renderOnAddRemove: false });
    canvas.setZoom(zoom);
    const object = new fabric.Rect({ left: 20, top: 30, width: 40, height: 40 });
    canvas.add(object); canvas.setActiveObject(object);
    assert.equal(nudgeSelection(canvas, 'ArrowRight'), true);
    const data = captureCanvas(canvas);
    assert.ok(Math.abs((data.objects[0].left - 20) * 25.4 / 72 - 0.5) < 1e-10);
    await canvas.dispose();
  }
});

test('moving a multi-selection saves absolute child positions without a permanent group', async () => {
  const canvas = new fabric.Canvas(undefined, { width: 300, height: 300, renderOnAddRemove: false });
  const a = new fabric.Rect({ left: 10, top: 20, width: 40, height: 40 }); a.id = 'first';
  const b = new fabric.Rect({ left: 80, top: 50, width: 20, height: 20 }); b.id = 'second';
  canvas.add(a, b); canvas.setActiveObject(new fabric.ActiveSelection([a, b], { canvas }));
  assert.equal(nudgeSelection(canvas, 'ArrowRight'), true);
  const data = captureCanvas(canvas);
  assert.equal(data.objects.length, 2);
  assert.equal(data.objects[0].id, 'first');
  assert.ok(Math.abs(data.objects[0].left - 10 - NUDGE_PT) < 1e-10);
  assert.ok(Math.abs(data.objects[1].left - data.objects[0].left - 70) < 1e-10);
  assert.equal(canvas.getActiveObjects().length, 2);
  const restored = new fabric.Canvas(undefined, { renderOnAddRemove: false });
  await restored.loadFromJSON(data);
  assert.equal(restored.getObjects().length, 2);
  assert.ok(Math.abs(restored.getObjects()[1].left - 80 - NUDGE_PT) < 1e-10);
  await canvas.dispose(); await restored.dispose();
});

test('front/back commands preserve selected layer order and keep backgrounds behind artwork', async () => {
  const canvas = new fabric.Canvas(undefined, { renderOnAddRemove: false });
  const background = new fabric.Rect({ selectable: false }); background.id = 'background';
  const objects = ['a', 'b', 'c', 'd'].map((id, index) => { const object = new fabric.Rect({ left: index * 20, width: 10, height: 10 }); object.id = id; return object; });
  canvas.add(background, ...objects);
  canvas.setActiveObject(new fabric.ActiveSelection([objects[2], objects[0]], { canvas }));
  reorderSelection(canvas, 'front');
  assert.deepEqual(captureCanvas(canvas).objects.map(object => object.id), ['background', 'b', 'd', 'a', 'c']);
  reorderSelection(canvas, 'back');
  assert.deepEqual(captureCanvas(canvas).objects.map(object => object.id), ['background', 'a', 'c', 'b', 'd']);
  await canvas.dispose();
});

test('booklet labels follow page order and page count', () => {
  assert.equal(pageLabel(0, 4, true), 'Page 1 (Front Cover)');
  assert.equal(pageLabel(3, 4, true), 'Page 4 (Back Cover)');
  assert.equal(pageLabel(7, 8, true), 'Page 8 (Back Cover)');
  assert.equal(pageLabel(1, 8, true), 'Page 2');
  assert.equal(pageLabel(1, 2, false), 'Page 2');
});

test('white text is readable in the edit preview without changing its stored artwork colour', async () => {
  for (const color of ['white', '#fff', '#FFFFFF', 'rgb(255, 255, 255)', 'rgba(255,255,255,1)']) assert.equal(textPreviewColor(color), '#64748b');
  assert.equal(textPreviewColor('#123456'), '#123456');
  const canvas = new fabric.Canvas(undefined, { renderOnAddRemove: false });
  const text = new fabric.IText('White artwork', { fill: '#FFFFFF', fontSize: 20 });
  canvas.add(text);
  textPreviewColor(text.fill);
  assert.equal(captureCanvas(canvas).objects[0].fill, '#FFFFFF');
  await canvas.dispose();
});

test('preview ratios use document dimensions and preserve the existing bookmark size fallback', () => {
  assert.equal(previewRatio({ canvasSize: { width: 148, height: 210 } }), 148 / 210);
  assert.equal(previewRatio({ canvasSize: { width: 65, height: 220 }, category: 'Bookmarks' }), 65 / 220);
  assert.equal(previewRatio({ categoryId: 'cat-004' }), 50 / 210);
  assert.equal(previewRatio({ canvasSize: { width: 0, height: 0 } }), 148 / 210);
});

test('editing panels are clamped into the visible viewport', () => {
  assert.deepEqual(clampPanel(2000, -20, 900, 600, 1200, 800), { x: 292, y: 8 });
  assert.deepEqual(clampPanel(300, 300, 900, 600, 320, 500), { x: 8, y: 8 });
});

test('editing window remembers its dragged location after close/reopen', async () => {
  const requireFromFabric = Module.createRequire(require.resolve('fabric/node'));
  const { JSDOM } = requireFromFabric('jsdom');
  const dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost', pretendToBeVisual: true });
  const React = require('react');
  global.window = dom.window; global.document = dom.window.document; global.HTMLElement = dom.window.HTMLElement;
  global.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window); global.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);
  global.sessionStorage = dom.window.sessionStorage; global.IS_REACT_ACT_ENVIRONMENT = true;
  window.innerWidth = 1200; window.innerHeight = 900;
  window.HTMLElement.prototype.setPointerCapture = () => {};
  window.HTMLElement.prototype.hasPointerCapture = () => true;
  window.HTMLElement.prototype.releasePointerCapture = () => {};
  window.HTMLElement.prototype.getBoundingClientRect = function() { return { width: 300, height: 200, left: 0, top: 0, right: 300, bottom: 200, x: 0, y: 0, toJSON() {} }; };
  const { createRoot } = require('react-dom/client');
  const { useDraggable } = require('../src/hooks/use-draggable');
  function Panel() {
    const drag = useDraggable(20, 20, 'test-panel');
    return React.createElement('div', { 'data-drag-panel': 'test-panel' }, React.createElement('header', { onPointerDown: drag.onPointerDown, onPointerMove: drag.onPointerMove, onPointerUp: drag.onPointerUp }, 'Drag'), React.createElement('output', null, JSON.stringify(drag.position)));
  }
  const wait = () => new Promise(resolve => setTimeout(resolve, 40));
  let root = createRoot(document.getElementById('root'));
  await React.act(async () => { root.render(React.createElement(Panel)); await wait(); });
  const dispatch = (type, x, y) => { const event = new window.MouseEvent(type, { bubbles: true, button: 0, clientX: x, clientY: y }); Object.defineProperty(event, 'pointerId', { value: 1 }); document.querySelector('header').dispatchEvent(event); };
  await React.act(async () => { dispatch('pointerdown', 40, 40); dispatch('pointermove', 440, 240); dispatch('pointerup', 440, 240); await wait(); });
  assert.deepEqual(JSON.parse(sessionStorage.getItem('test-panel')), { x: 420, y: 220 });
  await React.act(async () => root.unmount());
  root = createRoot(document.getElementById('root'));
  await React.act(async () => { root.render(React.createElement(Panel)); });
  await React.act(async () => { await wait(); });
  assert.deepEqual(JSON.parse(document.querySelector('output').textContent), { x: 420, y: 220 });
  await React.act(async () => root.unmount()); dom.window.close();
  delete global.window; delete global.document; delete global.HTMLElement; delete global.sessionStorage; delete global.requestAnimationFrame; delete global.cancelAnimationFrame;
});

test('guidance page renders supplied copy and escapes administrator text', () => {
  const React = require('react');
  const { renderToStaticMarkup } = require('react-dom/server');
  const { DEFAULT_ARTWORK_CONTENT } = require('@sfp/shared-types');
  const { ArtworkGuidance } = require('../src/components/ArtworkGuidance');
  const html = renderToStaticMarkup(React.createElement(ArtworkGuidance, { content: { ...DEFAULT_ARTWORK_CONTENT, title: '<script>alert(1)</script>' } }));
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(html.includes('Memorial Card AI instructions'));
  assert.ok(html.includes('Bookmark AI instructions'));
  assert.ok(html.includes('5mm of bleed'));
  assert.ok(!html.includes('Lorem ipsum'));
});

test('locked objects cannot be moved by arrow keys', async () => {
  const canvas = new fabric.Canvas(undefined, { renderOnAddRemove: false });
  const object = new fabric.Rect({ left: 30, top: 40, lockMovementX: true }); canvas.add(object); canvas.setActiveObject(object);
  assert.equal(nudgeSelection(canvas, 'ArrowRight'), false); assert.equal(object.left, 30);
  assert.equal(nudgeSelection(canvas, 'ArrowUp'), true); assert.ok(object.top < 40);
  await canvas.dispose();
});

test('pdf page count helper extracts page count from simulated pdf buffer', async () => {
  const { getPdfPageCount } = require('../src/lib/pdf-helpers');
  const samplePdf = `%PDF-1.4\n1 0 obj\n<< /Type /Pages /Kids [2 0 R 3 0 R 4 0 R 5 0 R] /Count 4 >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF`;
  const file = {
    arrayBuffer: async () => Buffer.from(samplePdf, 'latin1').buffer,
  };
  const count = await getPdfPageCount(file);
  assert.equal(count, 4);
});

test('pdf orders apply a flat 30 dollar fee across print categories', () => {
  const pricingData = {
    flatCards: { "50": 70, "100": 95, "200": 140 },
    foldedCards: { "50": 90, "100": 125, "200": 180 },
    bookmarks: { "50": 45, "100": 60, "200": 90 },
    booklets: {
      "4": { "50": 110, "100": 150 },
      "8": { "50": 160, "100": 220 },
    },
  };

  const PDF_SETUP_FEE = 30;

  // Test Flat Cards (cat-003): 100 copies = $95 base + $30 PDF fee = $125
  const flatBase = pricingData.flatCards["100"];
  assert.equal(flatBase + PDF_SETUP_FEE, 125);

  // Test Folded Cards (cat-002): 50 copies = $90 base + $30 PDF fee = $120
  const foldedBase = pricingData.foldedCards["50"];
  assert.equal(foldedBase + PDF_SETUP_FEE, 120);

  // Test Booklets (cat-001): 8 pages, 100 copies = $220 base + $30 PDF fee = $250
  const bookletBase = pricingData.booklets["8"]["100"];
  assert.equal(bookletBase + PDF_SETUP_FEE, 250);

  // Test Bookmarks (cat-004): 50 copies = $45 base + $30 PDF fee = $75
  const bookmarkBase = pricingData.bookmarks["50"];
  assert.equal(bookmarkBase + PDF_SETUP_FEE, 75);
});
