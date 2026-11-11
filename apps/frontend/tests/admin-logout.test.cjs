const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('admin sidebar NavUser and SiteHeader trigger adminLogout', () => {
  const navUserSource = fs.readFileSync(
    path.resolve(__dirname, '../src/components/admin-sidebar/nav-user.tsx'),
    'utf8',
  );
  const siteHeaderSource = fs.readFileSync(
    path.resolve(__dirname, '../src/components/admin-sidebar/site-header.tsx'),
    'utf8',
  );
  const authContextSource = fs.readFileSync(
    path.resolve(__dirname, '../src/context/AuthContext.tsx'),
    'utf8',
  );

  // NavUser must import useAuth, get adminLogout, and wire Log out menu item
  assert.match(navUserSource, /useAuth/);
  assert.match(navUserSource, /adminLogout/);
  assert.match(navUserSource, /onSelect=\{?\(\)\s*=>\s*adminLogout\(\)\}?/);

  // SiteHeader must also expose a working Log out button
  assert.match(siteHeaderSource, /useAuth/);
  assert.match(siteHeaderSource, /adminLogout/);
  assert.match(siteHeaderSource, /Log out/);

  // AuthContext adminLogout clears admin session keys and navigates to /admin/login
  assert.match(authContextSource, /localStorage\.removeItem\(ADMIN_TOKEN_KEY\)/);
  assert.match(authContextSource, /localStorage\.removeItem\(ADMIN_REFRESH_TOKEN_KEY\)/);
  assert.match(authContextSource, /localStorage\.removeItem\(["']sfp-current-admin["']\)/);
  assert.match(authContextSource, /router\.push\(["']\/admin\/login["']\)/);
});
