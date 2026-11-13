const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

require.extensions['.ts'] = (module, filename) => {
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

const {
  checkProfileCompletion,
  isProfileComplete,
} = require('../src/lib/profile-completion.ts');

test('profile completion calculator detects incomplete, invalid, and 100% complete profiles', () => {
  // 1. Empty/null profile
  const empty = checkProfileCompletion(null);
  assert.equal(empty.isComplete, false);
  assert.equal(empty.percentage, 0);
  assert.deepEqual(empty.missingFields, [
    'name',
    'phone',
    'street',
    'city',
    'state',
    'zipCode',
  ]);
  assert.equal(isProfileComplete(null), false);

  // 2. Newly registered customer with only Name and Email
  const freshRegistration = {
    name: 'MD ADNAN MAHMUD',
    email: 'adnan99mahmud@gmail.com',
  };
  const freshCheck = checkProfileCompletion(freshRegistration);
  assert.equal(freshCheck.isComplete, false);
  assert.equal(freshCheck.percentage, 29); // 2 of 7 fields (name, email)
  assert.deepEqual(freshCheck.missingFields, [
    'phone',
    'street',
    'city',
    'state',
    'zipCode',
  ]);
  assert.equal(isProfileComplete(freshRegistration), false);

  // 3. Invalid Australian details
  const invalidDetails = {
    name: 'MD ADNAN MAHMUD',
    email: 'adnan99mahmud@gmail.com',
    phone: '+1 555 123 4567', // US phone
    shippingAddress: {
      street: '200 George Street',
      city: 'Sydney',
      state: 'CA', // US state
      zipCode: '90210', // US zip
      country: 'Australia',
    },
  };
  const invalidCheck = checkProfileCompletion(invalidDetails);
  assert.equal(invalidCheck.isComplete, false);
  assert.ok(invalidCheck.missingFields.includes('phone'));
  assert.ok(invalidCheck.missingFields.includes('state'));
  assert.ok(invalidCheck.missingFields.includes('zipCode'));

  // 4. 100% complete profile
  const completeProfile = {
    name: 'MD ADNAN MAHMUD',
    email: 'adnan99mahmud@gmail.com',
    phone: '+61412345678',
    shippingAddress: {
      street: '200 George Street',
      city: 'Sydney',
      state: 'NSW',
      zipCode: '2000',
      country: 'Australia',
    },
  };
  const completeCheck = checkProfileCompletion(completeProfile);
  assert.equal(completeCheck.isComplete, true);
  assert.equal(completeCheck.percentage, 100);
  assert.deepEqual(completeCheck.missingFields, []);
  assert.equal(isProfileComplete(completeProfile), true);
});

test('ProfileCompletionModal includes all requested fields, Australian validation, and dismiss button', () => {
  const modalSource = fs.readFileSync(
    path.resolve(
      __dirname,
      '../src/components/ProfileCompletionModal.tsx',
    ),
    'utf8',
  );

  // Sections
  assert.ok(modalSource.includes('Personal Information'));
  assert.ok(modalSource.includes('Australian Shipping Information'));

  // Personal Information fields
  assert.ok(modalSource.includes('Full Name'));
  assert.ok(modalSource.includes('Email Address'));
  assert.ok(modalSource.includes('Phone Number (Australia)'));

  // Shipping Information fields
  assert.ok(modalSource.includes('Street Address'));
  assert.ok(modalSource.includes('Suburb / City'));
  assert.ok(modalSource.includes('State / Territory'));
  assert.ok(modalSource.includes('Postcode'));
  assert.ok(modalSource.includes('Country'));
  assert.ok(
    modalSource.includes(
      'Shipping and profile addresses are only available within Australia.',
    ),
  );

  // Actions
  assert.ok(modalSource.includes('Save Changes'));
  assert.ok(modalSource.includes('Remind Me Later'));

  // Australian validation helpers
  assert.ok(modalSource.includes('isValidAustralianPhone'));
  assert.ok(modalSource.includes('isValidAustralianState'));
  assert.ok(modalSource.includes('isValidAustralianPostcode'));
  assert.ok(modalSource.includes('AUSTRALIAN_STATES'));

  // Suppression on /profile, admin, and auth routes
  assert.ok(modalSource.includes('pathname === "/profile"'));
  assert.ok(modalSource.includes('pathname?.startsWith("/admin")'));

  // Pre-filling from profile
  assert.ok(modalSource.includes('getUserProfile'));
  assert.ok(modalSource.includes('updateUserProfile'));
});

test('AuthContext sets profile completion trigger on customer login and MainLayout mounts modal', () => {
  const authSource = fs.readFileSync(
    path.resolve(__dirname, '../src/context/AuthContext.tsx'),
    'utf8',
  );
  assert.ok(
    authSource.includes('PROFILE_COMPLETION_CHECK_KEY = "sfp-check-profile-completion"'),
  );
  assert.ok(
    authSource.includes(
      'sessionStorage.setItem(PROFILE_COMPLETION_CHECK_KEY, "true")',
    ),
  );

  const layoutSource = fs.readFileSync(
    path.resolve(__dirname, '../src/app/(main)/layout.tsx'),
    'utf8',
  );
  assert.ok(
    layoutSource.includes(
      "import { ProfileCompletionModal } from \"@/components/ProfileCompletionModal\"",
    ),
  );
  assert.ok(layoutSource.includes('<ProfileCompletionModal />'));
});
