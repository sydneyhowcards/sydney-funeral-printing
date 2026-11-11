const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');

for (const extension of ['.ts', '.tsx']) {
  require.extensions[extension] = (module, filename) => {
    const result = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
      fileName: filename,
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
        jsx: ts.JsxEmit.ReactJSX,
        esModuleInterop: true,
      },
    });
    module._compile(result.outputText, filename);
  };
}

const {
  getSafeRedirectUrl,
  buildAuthUrl,
  buildLoginRedirectUrl,
  getRelativeUrl,
  isAuthRoute,
} = require('../src/lib/auth-redirect.ts');

test('getSafeRedirectUrl preserves valid internal paths and query parameters', () => {
  assert.equal(
    getSafeRedirectUrl('/editor?designId=tmpl-1&pages=12&qty=100'),
    '/editor?designId=tmpl-1&pages=12&qty=100',
  );
  assert.equal(getSafeRedirectUrl('/checkout?items=a,b'), '/checkout?items=a,b');
  assert.equal(getSafeRedirectUrl('/my-designs'), '/my-designs');
  assert.equal(getSafeRedirectUrl('/cart'), '/cart');
  assert.equal(getSafeRedirectUrl('/profile'), '/profile');
});

test('getSafeRedirectUrl blocks open redirects, protocol-relative URLs, and auth loops', () => {
  const badTargets = [
    null,
    undefined,
    '',
    '   ',
    'https://evil.com/phish',
    'http://localhost:3000/editor',
    '//evil.com/editor',
    '///evil.com/editor',
    '/\\evil.com',
    '/%2f/evil.com',
    'javascript:alert(1)',
    'editor',
    '/login',
    '/login?redirect=/editor',
    '/register',
    '/otp?mode=verify',
    '/forgot-password',
    '/reset-password',
    '/admin/login',
  ];

  for (const target of badTargets) {
    assert.equal(
      getSafeRedirectUrl(target, '/'),
      '/',
      `Expected unsafe or auth target "${target}" to fall back to "/"`,
    );
  }
});

test('getSafeRedirectUrl enforces customer vs admin portal separation', () => {
  assert.equal(getSafeRedirectUrl('/admin/orders', '/', { portal: 'user' }), '/');
  assert.equal(getSafeRedirectUrl('/admin', '/', { portal: 'user' }), '/');

  assert.equal(
    getSafeRedirectUrl('/admin/orders?status=Pending', '/admin', { portal: 'admin' }),
    '/admin/orders?status=Pending',
  );
  assert.equal(getSafeRedirectUrl('/editor', '/admin', { portal: 'admin' }), '/admin');
  assert.equal(getSafeRedirectUrl('/admin/login', '/admin', { portal: 'admin' }), '/admin');
});

test('buildAuthUrl and buildLoginRedirectUrl preserve encoded redirect query params safely', () => {
  const editorUrl = '/editor?designId=tmpl-001&pages=8&qty=50';
  assert.equal(
    buildAuthUrl('/register', editorUrl),
    '/register?redirect=%2Feditor%3FdesignId%3Dtmpl-001%26pages%3D8%26qty%3D50',
  );
  assert.equal(
    buildAuthUrl('/otp?mode=verify', editorUrl),
    '/otp?mode=verify&redirect=%2Feditor%3FdesignId%3Dtmpl-001%26pages%3D8%26qty%3D50',
  );
  assert.equal(
    buildLoginRedirectUrl(editorUrl),
    '/login?redirect=%2Feditor%3FdesignId%3Dtmpl-001%26pages%3D8%26qty%3D50',
  );
  assert.equal(
    buildLoginRedirectUrl('/admin/admin-editor-v2?userDesignId=123', '/admin/login'),
    '/admin/login?redirect=%2Fadmin%2Fadmin-editor-v2%3FuserDesignId%3D123',
  );
  // Unsafe redirect is stripped
  assert.equal(buildAuthUrl('/register', 'https://evil.com'), '/register');
  assert.equal(buildLoginRedirectUrl('/login'), '/login');
});

test('getRelativeUrl and isAuthRoute handle query strings and auth paths cleanly', () => {
  assert.equal(getRelativeUrl('/editor', 'designId=1&pages=4'), '/editor?designId=1&pages=4');
  assert.equal(getRelativeUrl('/cart', ''), '/cart');
  assert.equal(isAuthRoute('/login'), true);
  assert.equal(isAuthRoute('/admin/login'), true);
  assert.equal(isAuthRoute('/otp'), true);
  assert.equal(isAuthRoute('/editor'), false);
});

test('RequireCustomerAuth blocks unauthenticated rendering and redirects with full query string', async () => {
  const requireFromFabric = Module.createRequire(require.resolve('fabric/node'));
  const { JSDOM } = requireFromFabric('jsdom');
  const dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost:5000/editor?designId=tmpl-1&pages=8' });
  const React = require('react');
  const { createRoot } = require('react-dom/client');

  global.window = dom.window;
  global.document = dom.window.document;
  global.IS_REACT_ACT_ENVIRONMENT = true;

  const replaced = [];
  let mockAuthState = { customerUser: null, adminUser: null, isLoading: false, isLoggingOut: false };
  const originalLoad = Module._load;
  Module._load = function (name, parent, main) {
    if (name === 'next/navigation') {
      return {
        useRouter: () => ({ replace: (url) => replaced.push(url), push: (url) => replaced.push(url) }),
        usePathname: () => '/editor',
        useSearchParams: () => new URLSearchParams('designId=tmpl-1&pages=8'),
      };
    }
    if (name === '@/context/AuthContext') {
      return { useAuth: () => mockAuthState };
    }
    if (name.startsWith('@/')) {
      name = path.resolve(__dirname, '../src', name.slice(2));
    }
    return originalLoad.call(this, name, parent, main);
  };

  try {
    const { RequireCustomerAuth } = require('../src/components/RequireAuth.tsx');
    const root = createRoot(document.getElementById('root'));

    await React.act(async () => {
      root.render(
        React.createElement(RequireCustomerAuth, null, React.createElement('div', { id: 'secret-editor' }, 'Editor Canvas')),
      );
    });

    assert.equal(document.getElementById('secret-editor'), null);
    assert.deepEqual(replaced, ['/login?redirect=%2Feditor%3FdesignId%3Dtmpl-1%26pages%3D8']);

    // Now simulate successful login
    mockAuthState = {
      customerUser: { id: 'u1', role: 'USER', email: 'test@example.com' },
      adminUser: null,
      isLoading: false,
      isLoggingOut: false,
    };

    await React.act(async () => {
      root.render(
        React.createElement(RequireCustomerAuth, null, React.createElement('div', { id: 'secret-editor' }, 'Editor Canvas')),
      );
    });

    assert.ok(document.getElementById('secret-editor'));
    assert.equal(document.getElementById('secret-editor').textContent, 'Editor Canvas');

    await React.act(async () => root.unmount());
  } finally {
    Module._load = originalLoad;
    delete require.cache[require.resolve('../src/components/RequireAuth.tsx')];
    dom.window.close();
    delete global.window;
    delete global.document;
    delete global.IS_REACT_ACT_ENVIRONMENT;
  }
});

test('all protected pages and auth pages enforce auth guards, Suspense boundaries, and redirect preservation', () => {
  const read = (relPath) => fs.readFileSync(path.resolve(__dirname, '../src', relPath), 'utf8');

  // Protected customer routes must use RequireCustomerAuth
  for (const page of [
    'app/(main)/editor/page.tsx',
    'app/(main)/my-designs/page.tsx',
    'app/(main)/cart/page.tsx',
    'app/(main)/checkout/page.tsx',
    'app/(main)/profile/page.tsx',
  ]) {
    assert.match(read(page), /RequireCustomerAuth/, `Expected ${page} to use RequireCustomerAuth`);
  }

  // Protected admin routes must use RequireAdminAuth
  for (const page of ['app/admin/(admin)/layout.tsx', 'app/admin/admin-editor/page.tsx']) {
    assert.match(read(page), /RequireAdminAuth/, `Expected ${page} to use RequireAdminAuth`);
  }

  // Auth pages using useSearchParams must wrap forms in Suspense
  for (const page of [
    'app/(auth)/login/page.tsx',
    'app/(auth)/register/page.tsx',
    'app/(auth)/otp/page.tsx',
    'app/(auth)/forgot-password/page.tsx',
    'app/(auth)/reset-password/page.tsx',
    'app/(auth)/admin/login/page.tsx',
  ]) {
    assert.match(read(page), /<Suspense/, `Expected ${page} to wrap form in <Suspense>`);
  }

  // Auth forms and api-client must use auth-redirect helpers
  for (const file of [
    'components/login-form.tsx',
    'components/register-form.tsx',
    'components/otp-form.tsx',
    'components/forgot-password-form.tsx',
    'components/reset-password-form.tsx',
    'components/admin-login-form.tsx',
    'lib/api-client.ts',
  ]) {
    assert.match(read(file), /auth-redirect/, `Expected ${file} to import auth-redirect helpers`);
  }
});
