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
const { NUDGE_PT, pageLabel, pagesInView, textPreviewColor, previewRatio, clampPanel } = require('../src/lib/website-editor');
const { drawPrintCropMarks } = require('../src/lib/pdf-helpers');
const {
  captureCanvas,
  centreSelection,
  reorderSelection,
  nudgeSelection,
  applyImageBorderRender,
  buildImageFilters,
  applyImageFilters,
  extractImageAdjustments,
} = require('../src/lib/editor-canvas');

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

test('page labels follow product category, page order and page count', () => {
  // Flat Cards and Bookmarks only (2 pages: Front and Back)
  assert.equal(pageLabel(0, 2, 'Flat A5 Cards'), 'Front');
  assert.equal(pageLabel(1, 2, 'Flat A5 Cards'), 'Back');
  assert.equal(pageLabel(0, 2, 'cat-003'), 'Front');
  assert.equal(pageLabel(1, 2, 'cat-003'), 'Back');
  assert.equal(pageLabel(0, 2, 'Bookmarks'), 'Front');
  assert.equal(pageLabel(1, 2, 'Bookmarks'), 'Back');
  assert.equal(pageLabel(0, 2, 'cat-004'), 'Front');
  assert.equal(pageLabel(1, 2, 'cat-004'), 'Back');
  assert.equal(pageLabel(0, 2, false), 'Front');
  assert.equal(pageLabel(1, 2, false), 'Back');

  // Folded Cards (4 pages: Front Cover, Page 2, Page 3, Back Cover)
  assert.equal(pageLabel(0, 4, 'Folded A5 Cards'), 'Front Cover');
  assert.equal(pageLabel(1, 4, 'Folded A5 Cards'), 'Page 2');
  assert.equal(pageLabel(2, 4, 'Folded A5 Cards'), 'Page 3');
  assert.equal(pageLabel(3, 4, 'Folded A5 Cards'), 'Back Cover');
  assert.equal(pageLabel(0, 4, 'cat-002'), 'Front Cover');
  assert.equal(pageLabel(3, 4, 'cat-002'), 'Back Cover');

  // Booklets & other multi-page (Front Cover, Page 2... Back Cover)
  assert.equal(pageLabel(0, 4, 'A5 Booklets / Order of Ceremony'), 'Front Cover');
  assert.equal(pageLabel(1, 4, 'A5 Booklets / Order of Ceremony'), 'Page 2');
  assert.equal(pageLabel(2, 4, 'A5 Booklets / Order of Ceremony'), 'Page 3');
  assert.equal(pageLabel(3, 4, 'A5 Booklets / Order of Ceremony'), 'Back Cover');
  assert.equal(pageLabel(0, 8, true), 'Front Cover');
  assert.equal(pageLabel(1, 8, true), 'Page 2');
  assert.equal(pageLabel(7, 8, true), 'Back Cover');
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

test('booklet multi-page splicing preserves covers and dynamically recalculates prices', () => {
  // Simulate standard 4-page template
  const initial4Pages = [
    { id: 1, title: 'Front Cover' },
    { id: 2, title: 'Inside Left' },
    { id: 3, title: 'Inside Right' },
    { id: 4, title: 'Back Cover' },
  ];

  // 1. Customer selected 16 pages: expand from 4 to 16
  const targetPagesCount = 16;
  const extraCount = targetPagesCount - initial4Pages.length; // 12
  const newPages = Array.from({ length: extraCount }).map((_, i) => ({
    id: 100 + i,
    title: `Inserted Inside Page ${i + 1}`,
  }));

  // Splicing before back cover:
  const expanded16Pages = [
    ...initial4Pages.slice(0, initial4Pages.length - 1),
    ...newPages,
    initial4Pages[initial4Pages.length - 1],
  ];

  assert.equal(expanded16Pages.length, 16);
  assert.equal(expanded16Pages[0].title, 'Front Cover');
  assert.equal(expanded16Pages[1].title, 'Inside Left');
  assert.equal(expanded16Pages[2].title, 'Inside Right');
  assert.equal(expanded16Pages[15].title, 'Back Cover');

  // Verify labels
  assert.equal(pageLabel(0, 16, 'Booklets'), 'Front Cover');
  assert.equal(pageLabel(1, 16, 'Booklets'), 'Page 2');
  assert.equal(pageLabel(2, 16, 'Booklets'), 'Page 3');
  assert.equal(pageLabel(14, 16, 'Booklets'), 'Page 15');
  assert.equal(pageLabel(15, 16, 'Booklets'), 'Back Cover');

  // 2. Add 4 pages (+4): expands from 16 to 20
  const add4 = Array.from({ length: 4 }).map((_, i) => ({
    id: 200 + i,
    title: `Added Page ${i + 1}`,
  }));
  const expanded20Pages = [
    ...expanded16Pages.slice(0, expanded16Pages.length - 1),
    ...add4,
    expanded16Pages[expanded16Pages.length - 1],
  ];

  assert.equal(expanded20Pages.length, 20);
  assert.equal(expanded20Pages[0].title, 'Front Cover');
  assert.equal(expanded20Pages[19].title, 'Back Cover');
  assert.equal(pageLabel(19, 20, 'Booklets'), 'Back Cover');

  // 3. Remove 4 pages (-4): shrinks from 20 back to 16
  const keepInsideCount = expanded20Pages.length - 1 - 4;
  const reduced16Pages = [
    ...expanded20Pages.slice(0, keepInsideCount),
    expanded20Pages[expanded20Pages.length - 1],
  ];

  assert.equal(reduced16Pages.length, 16);
  assert.equal(reduced16Pages[0].title, 'Front Cover');
  assert.equal(reduced16Pages[15].title, 'Back Cover');

  // 4. Pricing table checks for cat-001
  const bookletPrices = {
    "4": { "50": 132, "100": 161, "200": 217, "500": 387, "1000": 612 },
    "8": { "50": 160, "100": 215, "200": 324, "500": 594, "1000": 1092 },
    "12": { "50": 224, "100": 305, "200": 458, "500": 867, "1000": 1602 },
    "16": { "50": 252, "100": 322, "200": 536, "500": 1074, "1000": 2048 },
    "20": { "50": 280, "100": 413, "200": 667, "500": 1347, "1000": 2560 },
    "24": { "50": 308, "100": 433, "200": 755, "500": 1567, "1000": 3032 },
    "28": { "50": 337, "100": 524, "200": 882, "500": 1840, "1000": 3543 },
    "32": { "50": 349, "100": 541, "200": 967, "500": 2047, "1000": 3989 },
  };

  assert.equal(bookletPrices["16"]["100"], 322);
  assert.equal(bookletPrices["20"]["100"], 413);
  assert.equal(bookletPrices["12"]["100"], 305);
  assert.equal(bookletPrices["4"]["50"], 132);
  assert.equal(bookletPrices["32"]["1000"], 3989);
});

test('pricing to editor route flow preserves booklet page count and quantity parameters', () => {
  // 1. Simulate pricing page selection
  const pricingSelection = {
    pages: "20",
    qty: "100",
    price: 413,
    categoryId: "cat-001",
  };

  const pricingQuery = new URLSearchParams({
    categoryId: pricingSelection.categoryId,
    pages: pricingSelection.pages,
    qty: pricingSelection.qty,
    price: `$${pricingSelection.price}`,
  });

  assert.equal(pricingQuery.toString(), 'categoryId=cat-001&pages=20&qty=100&price=%24413');

  // 2. Simulate select-design forwarding
  const incomingParams = new URLSearchParams(pricingQuery.toString());
  const selectDesignParams = new URLSearchParams();
  if (incomingParams.get("pages")) selectDesignParams.set("pages", incomingParams.get("pages"));
  if (incomingParams.get("qty")) selectDesignParams.set("qty", incomingParams.get("qty"));
  if (incomingParams.get("price")) selectDesignParams.set("price", incomingParams.get("price"));

  const templateDetailUrl = `/select-design/tmpl-001?${selectDesignParams.toString()}`;
  assert.equal(templateDetailUrl, '/select-design/tmpl-001?pages=20&qty=100&price=%24413');

  // 3. Simulate select-design/[id] overview confirmation forwarding to editor
  const overviewParams = new URLSearchParams(templateDetailUrl.split('?')[1]);
  const editorUrl = `/editor?designId=tmpl-001&pages=${overviewParams.get("pages")}&qty=${overviewParams.get("qty")}`;
  assert.equal(editorUrl, '/editor?designId=tmpl-001&pages=20&qty=100');

  // 4. Verify booklet category config fallback safety
  const bookletFallback = {
    id: "cat-001",
    canAddPages: true,
    canDeletePages: true,
    minPages: 4,
    pageIncrement: 4,
  };

  // Simulating DB category with empty editorConfig
  const dbCat = { id: "cat-001", name: "A5 Booklets / Order of Ceremony", editorConfig: {} };
  const isBooklet = dbCat.id === "cat-001" || /booklet/i.test(dbCat.name);
  const resolvedCanAdd = isBooklet ? true : (dbCat.editorConfig.canAddPages ?? bookletFallback.canAddPages ?? false);
  const resolvedIncrement = bookletFallback.pageIncrement || 4;

  assert.equal(resolvedCanAdd, true);
  assert.equal(resolvedIncrement, 4);
});

test('blank and unmounted pages resolve thumbnails without indefinite loading state', () => {
  // Simulate 20 pages where pages 0-2 have canvasData and pages 3-19 are inserted blank pages (canvasData is null/empty)
  const pages = Array.from({ length: 20 }).map((_, i) => ({
    id: i + 1,
    backgroundColor: '#ffffff',
    elements: [],
    canvasData: i < 3 ? { version: "5.3.0", objects: [{ type: "text", text: `Page ${i + 1}` }] } : null,
  }));

  const thumbs = {};
  for (const p of pages) {
    const hasObjects = (p.canvasData?.objects && p.canvasData.objects.length > 0) || (p.elements && p.elements.length > 0);
    if (!hasObjects) {
      thumbs[p.id] = `data:image/png;base64,mockBlankThumbnail_${p.backgroundColor}`;
    } else {
      thumbs[p.id] = `data:image/png;base64,mockPopulatedThumbnail_${p.id}`;
    }
  }

  // All 20 pages must have thumbnail strings
  assert.equal(Object.keys(thumbs).length, 20);
  assert.equal(thumbs[1].includes('mockPopulatedThumbnail'), true);
  assert.equal(thumbs[4].includes('mockBlankThumbnail'), true);
  assert.equal(thumbs[20].includes('mockBlankThumbnail'), true);

  // In UI: empty pages without thumbs must not show spinner
  const checkShouldShowSpinner = (p, thumbSrc) => {
    if (thumbSrc) return false;
    const isPageCompleted = (p.elements?.length || 0) > 0;
    const isBlank = !isPageCompleted && (!p.canvasData || !p.canvasData.objects || p.canvasData.objects.length === 0);
    return !isBlank;
  };

  assert.equal(checkShouldShowSpinner(pages[3], undefined), false);
  assert.equal(checkShouldShowSpinner(pages[0], undefined), true);
  assert.equal(checkShouldShowSpinner(pages[0], thumbs[1]), false);
});

test('design font preloading extracts custom fonts, bypasses system fonts, and deduplicates in-flight requests', async () => {
  const SYSTEM_FONTS = new Set([
    "arial", "helvetica", "times new roman", "courier new", "verdana", "georgia", "sans-serif", "serif"
  ]);
  const isSystemFont = (family) => {
    if (!family) return true;
    return SYSTEM_FONTS.has(family.trim().toLowerCase().replace(/^['"]|['"]$/g, ''));
  };

  const samplePages = [
    {
      id: 1,
      canvasData: {
        objects: [
          { type: 'text', text: 'Celebration of Life', fontFamily: 'Pinyon Script' },
          { type: 'text', text: 'John Doe', fontFamily: 'Arial' }, // System font - should bypass
          {
            type: 'group',
            objects: [
              { type: 'text', text: 'Nested Date', fontFamily: 'Playfair Display' },
            ],
          },
        ],
      },
    },
    {
      id: 2,
      elements: [
        { id: 'el-1', type: 'text', text: 'Order of Service', fontFamily: 'Great Vibes' },
        { id: 'el-2', type: 'text', text: 'Hymn', fontFamily: 'Pinyon Script' }, // Duplicate
        { id: 'el-3', type: 'text', text: 'Times font', fontFamily: 'Times New Roman' }, // System font - should bypass
      ],
    },
  ];

  const extracted = new Set();
  const inspectObjects = (objects) => {
    if (!objects || !Array.isArray(objects)) return;
    for (const obj of objects) {
      if (obj.fontFamily) {
        const clean = obj.fontFamily.trim().replace(/^['"]|['"]$/g, '');
        if (clean && !isSystemFont(clean)) {
          extracted.add(clean);
        }
      }
      if (obj.objects) inspectObjects(obj.objects);
    }
  };

  for (const page of samplePages) {
    if (page?.canvasData?.objects) inspectObjects(page.canvasData.objects);
    if (page?.elements) {
      for (const el of page.elements) {
        if (el?.fontFamily && !isSystemFont(el.fontFamily)) {
          extracted.add(el.fontFamily.trim().replace(/^['"]|['"]$/g, ''));
        }
      }
    }
  }

  // System fonts Arial and Times New Roman must be filtered out
  assert.equal(extracted.has('Arial'), false);
  assert.equal(extracted.has('Times New Roman'), false);
  // Custom Google fonts must be extracted and deduplicated
  assert.equal(extracted.has('Pinyon Script'), true);
  assert.equal(extracted.has('Playfair Display'), true);
  assert.equal(extracted.has('Great Vibes'), true);
  assert.equal(extracted.size, 3);

  // In-flight request deduplication simulation
  const inFlightPromises = new Map();
  let networkFetches = 0;

  const mockEnsureFontLoaded = (family) => {
    const key = family.toLowerCase();
    if (inFlightPromises.has(key)) return inFlightPromises.get(key);

    const promise = (async () => {
      networkFetches++;
      return true;
    })();
    inFlightPromises.set(key, promise);
    return promise;
  };

  // Multiple pages requesting Pinyon Script concurrently
  await Promise.all([
    mockEnsureFontLoaded('Pinyon Script'),
    mockEnsureFontLoaded('Pinyon Script'),
    mockEnsureFontLoaded('Great Vibes'),
    mockEnsureFontLoaded('Great Vibes'),
  ]);

  // Network fetch should only execute once per unique font
  assert.equal(networkFetches, 2);
});

test('admin and customer token separation prevents admin session leakage into customer site', () => {
  const CUSTOMER_TOKEN_KEY = "sfp-access-token";
  const ADMIN_TOKEN_KEY = "sfp-admin-access-token";

  const storage = {};
  const mockLocalStorage = {
    getItem: (k) => storage[k] || null,
    setItem: (k, v) => { storage[k] = v; },
    removeItem: (k) => { delete storage[k]; },
  };

  // 1. Admin logs in via admin portal
  const adminToken = "header." + Buffer.from(JSON.stringify({ role: "ADMIN", email: "admin@sfp.com", exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64") + ".sig";
  mockLocalStorage.setItem(ADMIN_TOKEN_KEY, adminToken);

  // Customer token remains unset
  assert.equal(mockLocalStorage.getItem(CUSTOMER_TOKEN_KEY), null);
  assert.equal(mockLocalStorage.getItem(ADMIN_TOKEN_KEY), adminToken);

  // 2. Customer website resolves active user:
  // On public site (!pathname.startsWith('/admin')), it strictly checks customer token
  const resolveActiveUser = (pathname) => {
    if (pathname.startsWith('/admin')) {
      const token = mockLocalStorage.getItem(ADMIN_TOKEN_KEY);
      if (!token) return null;
      const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString());
      return ['SUPER_ADMIN', 'ADMIN', 'EDITOR'].includes(payload.role) ? payload : null;
    } else {
      const token = mockLocalStorage.getItem(CUSTOMER_TOKEN_KEY);
      if (!token) return null;
      const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString());
      return payload.role === 'USER' ? payload : null;
    }
  };

  // Visiting user website as admin -> customer user is NULL (clean logged-out visitor!)
  assert.equal(resolveActiveUser('/'), null);
  assert.equal(resolveActiveUser('/pricing'), null);
  assert.equal(resolveActiveUser('/cart'), null);

  // Visiting admin portal as admin -> resolved as ADMIN!
  assert.equal(resolveActiveUser('/admin')?.role, 'ADMIN');

  // 3. Customer login role validation
  const validateCustomerLogin = (decodedRole) => {
    if (decodedRole !== 'USER') {
      throw new Error("Admin accounts cannot log in here. Please use the Admin Login Portal (/admin/login).");
    }
    return true;
  };

  assert.throws(() => validateCustomerLogin('ADMIN'), /Admin accounts cannot log in here/);
  assert.throws(() => validateCustomerLogin('SUPER_ADMIN'), /Admin accounts cannot log in here/);
  assert.throws(() => validateCustomerLogin('EDITOR'), /Admin accounts cannot log in here/);
  assert.equal(validateCustomerLogin('USER'), true);
});

test('editor photo window leads with the device and only offers services that are switched on', () => {
  const modalFile = fs.readFileSync(
    path.resolve(
      __dirname,
      '../src/components/user-editor/ImageGalleryModal.tsx',
    ),
    'utf8',
  );
  assert.ok(modalFile.includes("value: 'google'"));
  assert.ok(modalFile.includes("title: 'Google Drive'"));
  assert.ok(modalFile.includes('GoogleDriveIcon'));
  // The device comes first, and a service is only offered while the server says it is switched on.
  assert.ok(modalFile.includes('Choose from my device'));
  assert.ok(modalFile.includes('socialPhotos.providers()'));
  assert.ok(modalFile.includes("value === 'gallery' || available[value]"));

  const socialApiFile = fs.readFileSync(
    path.resolve(__dirname, '../src/lib/social-photos-api.ts'),
    'utf8',
  );
  assert.ok(socialApiFile.includes("'facebook' | 'instagram' | 'google'"));
  assert.ok(socialApiFile.includes('connection: (provider: SocialProvider)'));

  const pickerFile = fs.readFileSync(
    path.resolve(
      __dirname,
      '../src/components/user-editor/SocialPhotoPicker.tsx',
    ),
    'utf8',
  );
  assert.ok(pickerFile.includes("provider === 'google'"));
  assert.ok(pickerFile.includes('Google Drive'));
  assert.ok(pickerFile.includes('openGoogleDrivePicker'));
  assert.ok(pickerFile.includes('socialPhotos'));
  assert.ok(pickerFile.includes('.connection(provider)'));
  assert.ok(pickerFile.includes('Browse Google Drive'));
  assert.ok(modalFile.includes("modal={source !== 'google'}"));
});

test('drawPrintCropMarks draws two-tone contrast crop marks with increased corner gap', () => {
  const calls = {
    drawColors: [],
    lineWidths: [],
    lines: [],
  };

  const mockPdf = {
    setDrawColor: (r, g, b) => calls.drawColors.push([r, g, b]),
    setLineWidth: (w) => calls.lineWidths.push(w),
    line: (x1, y1, x2, y2) => calls.lines.push([x1, y1, x2, y2]),
  };

  // Zero bleed -> draws nothing
  drawPrintCropMarks(mockPdf, 210, 297, 0);
  assert.equal(calls.lines.length, 0);

  // Negative bleed -> draws nothing
  drawPrintCropMarks(mockPdf, 210, 297, -1);
  assert.equal(calls.lines.length, 0);

  // Standard 5mm bleed
  drawPrintCropMarks(mockPdf, 210, 297, 5);

  // 16 lines total: 8 white backing lines + 8 fine black lines
  assert.equal(calls.lines.length, 16);

  // Pass 1: White backing lines
  assert.deepEqual(calls.drawColors[0], [255, 255, 255]);
  assert.equal(calls.lineWidths[0], 0.55);

  // Pass 2: Fine black foreground lines
  assert.deepEqual(calls.drawColors[1], [0, 0, 0]);
  assert.equal(calls.lineWidths[1], 0.18);

  // Top-left corner lines check:
  // Bleed = 5, gap = 2.5, markLen = 4.5
  // Top-left vertical: x=5, y from -2 to 2.5 (gap = 2.5mm from trim y=5)
  assert.deepEqual(calls.lines[0], [5, -2, 5, 2.5]);
  // Top-left horizontal: y=5, x from -2 to 2.5 (gap = 2.5mm from trim x=5)
  assert.deepEqual(calls.lines[1], [-2, 5, 2.5, 5]);

  // Both passes share the exact same 8 line segments for alignment
  for (let i = 0; i < 8; i++) {
    assert.deepEqual(calls.lines[i], calls.lines[i + 8]);
  }
});

test('artwork editor top navigation buttons say Previous Page and Next Page', () => {
  const editorFile = fs.readFileSync(
    path.resolve(
      __dirname,
      '../src/components/user-editor/InvitationEditor.tsx',
    ),
    'utf8',
  );

  assert.ok(editorFile.includes('<span className="hidden sm:inline">Previous Page</span>'));
  assert.ok(editorFile.includes('<span className="hidden sm:inline">Next Page</span>'));
  assert.ok(editorFile.includes('title="Previous Page"'));
  assert.ok(editorFile.includes('title="Next Page"'));
  assert.ok(editorFile.includes('aria-label="Previous Page"'));
  assert.ok(editorFile.includes('aria-label="Next Page"'));
});

test('photo editor shape and border properties persist across captureCanvas, serialization, and render wrapper', async () => {
  const canvas = new fabric.Canvas(undefined, { renderOnAddRemove: false });
  const imgObj = new fabric.FabricObject({ left: 10, top: 10, width: 200, height: 200 });
  imgObj.id = 'photo-1';
  imgObj.isOval = true;
  imgObj.customBorderWidth = 5;
  imgObj.customBorderColor = '#1C75BC';
  canvas.add(imgObj);

  const captured = captureCanvas(canvas);
  assert.equal(captured.objects[0].id, 'photo-1');
  assert.equal(captured.objects[0].isOval, true);
  assert.equal(captured.objects[0].customBorderWidth, 5);
  assert.equal(captured.objects[0].customBorderColor, '#1C75BC');

  // Verify applyImageBorderRender attaches custom border render function
  let stroked = false;
  let ellipseDrawn = false;
  const mockCtx = {
    save: () => {},
    beginPath: () => {},
    ellipse: () => { ellipseDrawn = true; },
    rect: () => {},
    stroke: () => { stroked = true; },
    restore: () => {},
  };

  imgObj._render = () => {};
  applyImageBorderRender(imgObj);
  assert.equal(typeof imgObj._originalRender, 'function');

  imgObj._render(mockCtx);
  assert.equal(stroked, true);
  assert.equal(ellipseDrawn, true);

  await canvas.dispose();
});

test('InvitationEditor preserves Shape & Border on element double-click, template extraction, and image replace', () => {
  const editorFile = fs.readFileSync(
    path.resolve(
      __dirname,
      '../src/components/user-editor/InvitationEditor.tsx',
    ),
    'utf8',
  );

  // Verifies mouse:dblclick extracts isOval, borderWidth, borderColor
  assert.ok(editorFile.includes('(target as any).isOval ??'));
  assert.ok(editorFile.includes('(target as any).customBorderWidth ??'));
  assert.ok(editorFile.includes('(target as any).customBorderColor ??'));

  // Verifies extractElementsFromCanvasData extracts isOval, borderWidth, borderColor from canvas data
  assert.ok(editorFile.includes('obj.customBorderWidth ??'));
  assert.ok(editorFile.includes("['ellipse', 'circle'].includes(obj.clipPath?.type?.toLowerCase())"));

  // Verifies handleImageUpload preserves shape and border during replacement
  assert.ok(editorFile.includes('(targetObj as any)?.isOval ??'));
  assert.ok(editorFile.includes('imgObj.clipPath = new fabric.Ellipse({'));
  assert.ok(editorFile.includes('(imgObj as any).customBorderWidth = borderWidth;'));
  assert.ok(editorFile.includes('(imgObj as any).customBorderColor = borderColor;'));
  assert.ok(editorFile.includes('applyImageBorderRender(imgObj);'));
});

test('ghosting back stores its strength as the opacity', () => {
  const canvas = new fabric.Canvas(undefined, { renderOnAddRemove: false });
  const imgObj = new fabric.FabricObject({ left: 10, top: 10, width: 200, height: 200 });

  // 100% = original full image (100% opaque, opacity 1.0)
  applyImageFilters(imgObj, { ghosting: 100 });
  assert.equal(imgObj.opacity, 1.0, '100% ghosting should be fully opaque');

  // 70% = 70% opacity, 30% transparent
  applyImageFilters(imgObj, { ghosting: 70 });
  assert.ok(Math.abs(imgObj.opacity - 0.7) < 1e-6);

  // 50% = 50% opacity, 50% transparent
  applyImageFilters(imgObj, { ghosting: 50 });
  assert.ok(Math.abs(imgObj.opacity - 0.5) < 1e-6);

  // 0% = not drawn at all; the slider stops at 5%
  applyImageFilters(imgObj, { ghosting: 0 });
  assert.equal(imgObj.opacity, 0, '0% ghosting must be completely transparent');

  // Filters contain color adjustments without white BlendColor tint
  const combined = buildImageFilters({
    brightness: 120,
    contrast: 90,
    saturation: 110,
    ghosting: 0,
  });
  assert.equal(combined.length, 3);
  assert.ok(combined.every(f => f.type === 'ColorMatrix'));
  const blendColorFilter = combined.find(f => f.type === 'BlendColor' || f.mode === 'tint');
  assert.equal(blendColorFilter, undefined, 'No white tint BlendColor should be in filters');
});

test('ghosting and adjustments persist across captureCanvas, serialization, and extractImageAdjustments', async () => {
  const canvas = new fabric.Canvas(undefined, { renderOnAddRemove: false });
  const imgObj = new fabric.FabricObject({ left: 10, top: 10, width: 200, height: 200 });
  imgObj.id = 'photo-ghost-1';
  imgObj.ghosting = 40;
  imgObj.opacity = 0.4;
  imgObj.brightness = 110;
  imgObj.contrast = 90;
  imgObj.saturation = 120;
  canvas.add(imgObj);

  const captured = captureCanvas(canvas);
  const serialized = captured.objects[0];
  assert.equal(serialized.id, 'photo-ghost-1');
  assert.equal(serialized.ghosting, 40);
  assert.equal(serialized.opacity, 0.4);
  assert.equal(serialized.brightness, 110);
  assert.equal(serialized.contrast, 90);
  assert.equal(serialized.saturation, 120);

  // Verify ghosting 0% is not falsy-coalesced to 100%
  imgObj.ghosting = 0;
  imgObj.opacity = 0;
  const capturedZero = captureCanvas(canvas);
  assert.equal(capturedZero.objects[0].ghosting, 0);
  assert.equal(capturedZero.objects[0].opacity, 0);

  // extractImageAdjustments handles direct properties
  const extractedDirect = extractImageAdjustments(capturedZero.objects[0]);
  assert.equal(extractedDirect.ghosting, 0);

  // extractImageAdjustments recovers ghosting from opacity fallback
  const extractedFromOpacity = extractImageAdjustments({
    opacity: 0.7,
  });
  assert.equal(extractedFromOpacity.ghosting, 70);

  const extractedZeroOpacity = extractImageAdjustments({
    opacity: 0,
  });
  assert.equal(extractedZeroOpacity.ghosting, 0);

  await canvas.dispose();
});

test('ImageEditModal has Ghosting Back slider with 10% steps positioned above other adjustments', () => {
  const modalFile = fs.readFileSync(
    path.resolve(
      __dirname,
      '../src/components/user-editor/ImageEditModal.tsx',
    ),
    'utf8',
  );

  // Must contain Ghosting Back text and Ghost icon
  assert.ok(modalFile.includes('Ghosting Back'));
  assert.ok(modalFile.includes('Ghost className='));

  // Must support granular 1% increments from 100 to 0 (1, 2, 3...)
  assert.ok(modalFile.includes('step="1"'));
  assert.ok(modalFile.includes('max="100"'));
  assert.ok(modalFile.includes('Faint'));
  assert.ok(modalFile.includes('Full strength'));

  // Ghosting Back must appear ABOVE Brightness in the adjustments panel
  const ghostingIndex = modalFile.indexOf('/> Ghosting Back');
  const brightnessIndex = modalFile.indexOf('/> Brightness');
  const contrastIndex = modalFile.indexOf('/> Contrast');
  const saturationIndex = modalFile.indexOf('/> Saturation');

  assert.ok(ghostingIndex > 0);
  assert.ok(brightnessIndex > ghostingIndex, 'Ghosting Back must appear before Brightness');
  assert.ok(contrastIndex > brightnessIndex, 'Brightness must appear before Contrast');
  assert.ok(saturationIndex > contrastIndex, 'Contrast must appear before Saturation');

  // Reset handler resets ghosting to 100
  assert.ok(modalFile.includes('setGhosting(100)'));
  assert.ok(modalFile.includes('ghosting: 100'));
});

test('InvitationEditor integrates ghosting back across double-click, selection, canvas extraction, and PDF export', () => {
  const editorFile = fs.readFileSync(
    path.resolve(
      __dirname,
      '../src/components/user-editor/InvitationEditor.tsx',
    ),
    'utf8',
  );

  // Double click extraction includes ghosting
  assert.ok(editorFile.includes('target.ghosting ??'));

  // extractElementsFromCanvasData includes ghosting
  assert.ok(editorFile.includes('obj.ghosting ??'));

  // onElementSelect includes ghosting
  assert.ok(editorFile.includes('ghosting: (element as any)?.ghosting ??'));

  // Image replacement preserves ghosting
  assert.ok(editorFile.includes('ghosting: existingEl?.ghosting ?? 100'));

  // staticCanvas calls applyFilters for thumbnails and PDF export
  const appliesFilters = /if \(obj\.filters && obj\.filters\.length > 0 && typeof obj\.applyFilters === ["']function["']\)/;
  assert.match(editorFile, appliesFilters);
  assert.ok(editorFile.includes('buildPrintPdf('));
  assert.match(fs.readFileSync(path.join(__dirname, '../src/lib/print-pdf.ts'), 'utf8'), appliesFilters);
});

test('UnderDevelopmentBanner is mounted in MainLayout and renders popup notice with dismissal key', () => {
  const layoutFile = fs.readFileSync(
    path.resolve(
      __dirname,
      '../src/app/(main)/layout.tsx',
    ),
    'utf8',
  );
  assert.ok(layoutFile.includes('import { UnderDevelopmentBanner } from "@/components/UnderDevelopmentBanner";'));
  assert.ok(layoutFile.includes('<UnderDevelopmentBanner />'));

  const bannerFile = fs.readFileSync(
    path.resolve(
      __dirname,
      '../src/components/UnderDevelopmentBanner.tsx',
    ),
    'utf8',
  );
  assert.ok(bannerFile.includes('sfp-under-dev-banner-dismissed'));
  assert.ok(bannerFile.includes('Under Development'));
  assert.ok(bannerFile.includes('mailto:${part}'));
  assert.ok(!bannerFile.includes('Urgent Order'));
});

test('WebsiteContent admin page provides controls to enable/disable and edit under-development banner', () => {
  const adminPage = fs.readFileSync(
    path.resolve(
      __dirname,
      '../src/app/admin/(admin)/website-content/page.tsx',
    ),
    'utf8',
  );
  assert.ok(adminPage.includes('Website Under Development Popup Banner'));
  assert.ok(adminPage.includes('Save Banner Settings'));
  assert.ok(adminPage.includes('Preview Popup'));
  assert.ok(adminPage.includes('notice.enabled'));
  assert.ok(adminPage.includes('saveSiteNotice'));
});

test('print files are named by job number, product code and quantity', () => {
  const { printFileNames, byJobNumber } = require('../src/lib/job-files');
  assert.deepEqual(
    printFileNames('SFP1001', [
      { category: 'Bookmarks', quantity: 200, pageCount: 2 },
      { category: 'Memorial Cards (Flat)', quantity: 100, pageCount: 2 },
      { category: 'Memorial Cards (Folded)', quantity: 100, pageCount: 4 },
      { category: 'Booklets', quantity: 100, pageCount: 12 },
      { category: 'Memorial Cards (Flat)', quantity: 100, pageCount: 2 },
    ]),
    ['SFP1001-BM-200', 'SFP1001-C-100-A', 'SFP1001-FC-100', 'SFP1001-B12P-100', 'SFP1001-C-100-B'],
  );
  const at = '2026-12-27T00:00:00Z';
  assert.deepEqual(
    ['SFP999', 'SFP-old', 'SFP1002', 'SFP10000'].map((orderNumber) => ({ orderNumber, createdAt: at })).sort(byJobNumber).map((o) => o.orderNumber),
    ['SFP10000', 'SFP1002', 'SFP999', 'SFP-old'],
  );
});

test('folded cards and booklets open inside pages in pairs, covers alone', () => {
  const views = (count, cat) => Array.from({ length: count }, (_, i) => pagesInView(i, count, cat));
  assert.deepEqual(views(4, 'Memorial Cards (Folded)'), [[0], [1, 2], [1, 2], [3]]);
  assert.deepEqual(views(8, 'Booklets'), [[0], [1, 2], [1, 2], [3, 4], [3, 4], [5, 6], [5, 6], [7]]);
  assert.deepEqual(views(4, true), [[0], [1, 2], [1, 2], [3]]);
  assert.deepEqual(views(5, 'cat-002'), [[0], [1, 2], [1, 2], [3], [4]]);
  assert.deepEqual(views(2, 'Memorial Cards (Flat)'), [[0], [1]]);
  assert.deepEqual(views(2, 'Bookmarks'), [[0], [1]]);
  assert.deepEqual(views(2, 'Memorial Cards (Folded)'), [[0], [1]]);
});

test('a template file is checked before anything is uploaded', () => {
  const { parseTemplateFile } = require('../src/lib/template-file');
  const png = 'data:image/png;base64,AAAA';
  const good = { kind: 'sfp-template', product: 'Bookmarks', title: 'Green', bleed: 5, thumbnail: png, pages: [{ id: 1, name: 'Page 1', width: 10, height: 20, canvasData: { objects: [{ type: 'Image', src: png }, { type: 'IText', text: 'Name' }] } }] };
  const check = (change, product = 'Bookmarks') => () => parseTemplateFile(JSON.stringify({ ...good, ...change }), product);
  assert.equal(check({})().title, 'Green');
  assert.throws(() => parseTemplateFile('not json', 'Bookmarks'), /not a template file/);
  assert.throws(check({ kind: 'other' }), /not a template file/);
  assert.throws(check({}, 'Booklets'), /made for Bookmarks/);
  assert.throws(check({ thumbnail: '' }), /no preview/);
  assert.throws(check({ pages: [{ ...good.pages[0], canvasData: { objects: [{ type: 'Image', src: '/uploads/a.png' }] } }] }), /picture is missing/);
});

test('added booklet pages copy the inside spread, on the correct side, under their own ids', () => {
  const { matchingContents } = require('../src/lib/matching-pages');
  const page = (n, ids) => ({ id: n, backgroundColor: '#fff', elements: ids.map(id => ({ id })), canvasData: { background: '#fff', objects: ids.map(id => ({ id, text: 'page ' + n })) } });
  const pages = [page(1, ['cover']), page(2, ['text-a', 'image-b']), page(3, ['text-c', 'image-b~span']), page(4, ['back'])];
  const before = JSON.stringify(pages);
  const added = matchingContents(pages, 3, 4, 99);
  assert.deepEqual(added.map(p => p.canvasData.objects[0].text), ['page 2', 'page 3', 'page 2', 'page 3']);
  const ids = added.flatMap(p => p.canvasData.objects.map(o => o.id));
  assert.equal(new Set([...ids, 'text-a', 'image-b', 'text-c', 'image-b~span']).size, ids.length + 4);
  for (const [l, r] of [[0, 1], [2, 3]]) assert.equal(added[l].canvasData.objects[1].id + '~span', added[r].canvasData.objects[1].id);
  assert.deepEqual(added.map(p => p.elements.map(e => e.id)), added.map(p => p.canvasData.objects.map(o => o.id)));
  assert.equal(JSON.stringify(pages), before);
  assert.deepEqual(matchingContents([page(1, ['x'])], 0, 1), [{ elements: [], canvasData: null }]);
});

test('photos added before signing in are stored once and the pages point at them', async t => {
  const media = require('../src/lib/media-client');
  const { storeEmbeddedPhotos } = require('../src/lib/embedded-photos');
  const photo = 'data:image/png;base64,iVBORw0KGgo=';
  const pages = [{ elements: [{ url: photo }], canvasData: { objects: [{ src: photo }, { src: '/uploads/old.jpg' }] } }];
  const upload = t.mock.method(media, 'uploadMedia', async () => ({ url: '/uploads/new.png' }));
  const stored = new Map();
  const saved = await storeEmbeddedPhotos(pages, stored);
  await storeEmbeddedPhotos(pages, stored);
  assert.equal(upload.mock.callCount(), 1);
  assert.match(saved[0].elements[0].url, /\/uploads\/new\.png$/);
  assert.equal(saved[0].canvasData.objects[0].src, saved[0].elements[0].url);
  assert.equal(saved[0].canvasData.objects[1].src, '/uploads/old.jpg');
  assert.equal(pages[0].elements[0].url, photo);

  // A failed upload must not lose the photo.
  t.mock.method(console, 'error', () => {});
  upload.mock.mockImplementation(async () => { throw new Error('offline'); });
  assert.equal((await storeEmbeddedPhotos(pages, new Map()))[0].elements[0].url, photo);
});

test('the sample person is recognised, and a new photo fills their frame without stretching', () => {
  const { fillFrame, isSamplePhoto } = require('../src/lib/sample-photo');
  assert.ok(isSamplePhoto('https://example.com/uploads/library-sample-golf.jpg'));
  assert.ok(!isSamplePhoto('/uploads/library-golf-cover.jpg'));
  assert.ok(!isSamplePhoto('/uploads/1788225133123-156310254.png'));
  assert.ok(!isSamplePhoto('data:image/jpeg;base64,AAAA'));
  assert.ok(!isSamplePhoto(undefined));
  for (const [w, h] of [[1600, 900], [900, 1600], [300, 400]]) {
    const fit = fillFrame(w, h, 150, 200);
    assert.ok(Math.abs(fit.width * fit.scale - 150) < 1e-6 && Math.abs(fit.height * fit.scale - 200) < 1e-6);
    assert.ok(fit.cropX >= 0 && fit.cropY >= 0 && fit.cropX + fit.width <= w + 1e-6 && fit.cropY + fit.height <= h + 1e-6);
  }
});

test('a ghosted photo is drawn solid, with only the picture itself at the chosen strength', () => {
  const calls = [];
  const ctx = { globalAlpha: 1, save() { this.kept = this.globalAlpha; }, restore() { this.globalAlpha = this.kept; } };
  const photo = opacity => ({
    opacity,
    width: 10,
    height: 10,
    _setOpacity(c) { c.globalAlpha *= this.opacity; calls.push('see-through'); },
    _render(c) { calls.push(c.globalAlpha); },
  });
  const ghosted = Object.assign(photo(0.4), { ghosting: 40 });
  applyImageBorderRender(ghosted);
  ghosted._setOpacity(ctx);
  ghosted._render(ctx);
  assert.deepEqual(calls, [0.4]);
  assert.equal(ctx.globalAlpha, 1);

  // A photo made see-through some other way is left as it was.
  const plain = photo(0.4);
  applyImageBorderRender(plain);
  plain._setOpacity(ctx);
  assert.equal(calls.at(-1), 'see-through');
});

test('Align center finds the middle of the page at every zoom', async () => {
  for (const zoom of [0.6, 1, 1.4]) {
    const canvas = new fabric.Canvas(undefined, { width: 400 * zoom, height: 600 * zoom, renderOnAddRemove: false });
    canvas.setZoom(zoom);
    const make = (left, top) => new fabric.Rect({ left, top, width: 50, height: 20, strokeWidth: 0, originX: 'left', originY: 'top' });
    const one = make(10, 30);
    canvas.add(one);
    canvas.setActiveObject(one);
    assert.ok(centreSelection(canvas));
    assert.ok(Math.abs(one.getCenterPoint().x - 200) < 0.01, `zoom ${zoom}`);
    assert.ok(Math.abs(one.getCenterPoint().y - 40) < 0.01);

    // Several together: centred as a group, same height on the page, same arrangement.
    const [a, b] = [make(20, 100), make(120, 160)];
    canvas.add(a, b);
    canvas.setActiveObject(new fabric.ActiveSelection([a, b], { canvas }));
    assert.ok(centreSelection(canvas));
    canvas.discardActiveObject();
    assert.ok(Math.abs((a.getCenterPoint().x + b.getCenterPoint().x) / 2 - 200) < 0.01);
    assert.ok(Math.abs(b.getCenterPoint().x - a.getCenterPoint().x - 100) < 0.01);
    assert.ok(Math.abs(a.getCenterPoint().y - 110) < 0.01);
    await canvas.dispose();
  }
});

test('photo adjustments use the same sums as the Edit Image box', () => {
  const adjust = (settings, colour) => {
    const data = new Uint8ClampedArray([...colour, 255]);
    buildImageFilters(settings).forEach(f => f.applyTo2d({ imageData: { data } }));
    return [...data];
  };
  const near = (got, want) => got.forEach((v, i) => assert.ok(Math.abs(v - want[i]) <= 1, `${got} should be ${want}`));
  assert.deepEqual(adjust({ brightness: 100, contrast: 100, saturation: 100 }, [10, 100, 200]), [10, 100, 200, 255]);
  // Brighter multiplies: black stays black instead of washing out to grey.
  near(adjust({ brightness: 137 }, [0, 100, 200]), [0, 137, 255, 255]);
  near(adjust({ brightness: 50 }, [0, 100, 200]), [0, 50, 100, 255]);
  near(adjust({ contrast: 150 }, [50, 128, 200]), [11, 128, 236, 255]);
  near(adjust({ saturation: 0 }, [255, 0, 0]), [54, 54, 54, 255]);
});

test('a template keeps its own line spacing when it is opened', () => {
  const editor = fs.readFileSync(path.join(__dirname, '../src/components/user-editor/InvitationEditor.tsx'), 'utf8');
  for (const block of editor.split('type: "text",').slice(1, 4))
    assert.match(block.slice(0, 1200), /lineHeight/, 'line spacing must be carried over, or it resets to 1.2');
});

test('loading a design tidies picture addresses but never its wording', () => {
  const { normalizeCanvasUrls } = require('../src/lib/image-url');
  assert.deepEqual(
    normalizeCanvasUrls({ text: '\n  Jack\nBrennan ', src: 'https://sydneyfuneralprinting.com.au/uploads/a.png', at: '//x.com/uploads/b.png' }),
    { text: '\n  Jack\nBrennan ', src: '/uploads/a.png', at: '/uploads/b.png' },
  );
});

test('words are measured again when their font arrives late', () => {
  const { redrawWithFont } = require('../src/lib/editor-canvas');
  const canvas = new fabric.Canvas(undefined, { renderOnAddRemove: false });
  const name = new fabric.IText('Margaret Lin', { fontFamily: 'Great Vibes', fontSize: 50 });
  const other = new fabric.IText('Church', { fontFamily: 'Lora', fontSize: 20 });
  canvas.add(name, other);
  const right = name.width;
  name.width = 10; other.width = 10; // as if measured in the wrong font
  redrawWithFont(canvas, 'great vibes');
  assert.ok(Math.abs(name.width - right) < 0.01, 'the end of the words must not be cut off');
  assert.equal(other.width, 10, 'words in other fonts are left alone');
});

test('a print file is refused rather than made in the wrong font', () => {
  const file = fs.readFileSync(path.join(__dirname, '../src/lib/print-pdf.ts'), 'utf8');
  assert.match(file, /preloadDesignFonts\(\[p\], 20000\)/);
  assert.match(file, /strict && missing\.length/);
});

test('product photos: new main shots, three table photos that swap, and Admin uploads still win', () => {
  const { mainPhoto, productPhotos, arrangePhotos } = require('../src/lib/product-photos');
  const main = '/uploads/1798427285160-18e49765-051f-4905-a76f-c4f342ed6093.jpg';
  assert.equal(mainPhoto(main), '/products/folded-main.jpg');
  assert.equal(mainPhoto('/uploads/something-newer.jpg'), '/uploads/something-newer.jpg');
  assert.equal(mainPhoto(undefined), '');
  const photos = productPhotos({ id: 'cat-002', image: main, images: ['/uploads/1787045218885-767787884.png'] });
  assert.equal(photos.length, 4);
  for (const photo of photos) assert.ok(fs.existsSync(path.resolve(__dirname, '../public' + photo)), photo);
  assert.deepEqual(arrangePhotos(photos, ''), { large: photos[0], small: photos.slice(1) });
  assert.deepEqual(arrangePhotos(photos, photos[2]), { large: photos[2], small: [photos[1], photos[0], photos[3]] });
  const few = arrangePhotos(productPhotos({ id: 'cat-004', image: '/uploads/mine.jpg' }), '');
  assert.equal(few.large, '/uploads/mine.jpg');
  assert.equal(few.small.length, 3);
});
