const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
  AUSTRALIAN_COUNTRY,
  AUSTRALIAN_STATES,
  isValidAustralianPhone,
  isValidAustralianPostcode,
  isValidAustralianState,
} = require('@sfp/shared-types');

test('Australian address and phone validators accept valid AU inputs and reject non-AU inputs', () => {
  assert.equal(AUSTRALIAN_COUNTRY, 'Australia');
  assert.equal(AUSTRALIAN_STATES.length, 8);

  for (const state of ['NSW', 'VIC', 'QLD', 'WA', 'SA', 'TAS', 'ACT', 'NT', 'nsw']) {
    assert.equal(isValidAustralianState(state), true);
  }
  for (const badState of ['CA', 'NY', 'ON', 'Auckland', '']) {
    assert.equal(isValidAustralianState(badState), false);
  }

  for (const postcode of ['2000', '2047', '0800', '0200', '3000', '4000', '5000', '6000', '7000']) {
    assert.equal(isValidAustralianPostcode(postcode), true);
  }
  for (const badPostcode of ['0000', '0100', '123', '90210', 'SW1A 1AA', '']) {
    assert.equal(isValidAustralianPostcode(badPostcode), false);
  }

  for (const phone of ['0412 345 678', '(02) 9123 4567', '+61 412 345 678', '+61 2 9123 4567', '1300 123 456', '13 12 34']) {
    assert.equal(isValidAustralianPhone(phone), true);
  }
  for (const badPhone of ['+1 555 123 4567', '+44 20 7946 0958', '+64 9 123 4567', '12345', 'abc']) {
    assert.equal(isValidAustralianPhone(badPhone), false);
  }
});

test('profile and checkout pages restrict country options to Australia only', () => {
  const profileSource = fs.readFileSync(
    path.resolve(__dirname, '../src/app/(main)/profile/page.tsx'),
    'utf8',
  );
  const checkoutSource = fs.readFileSync(
    path.resolve(__dirname, '../src/app/(main)/checkout/page.tsx'),
    'utf8',
  );

  for (const source of [profileSource, checkoutSource]) {
    for (const forbidden of ['New Zealand', 'United States', 'United Kingdom', 'Canada']) {
      assert.equal(source.includes(forbidden), false, `Did not expect non-Australian country "${forbidden}"`);
    }
    assert.match(source, /AUSTRALIAN_COUNTRY/);
    assert.match(source, /isValidAustralianPostcode/);
    assert.match(source, /isValidAustralianPhone/);
  }
});

test('profile page supports verified email change via OTP and updates session tokens', () => {
  const profileSource = fs.readFileSync(
    path.resolve(__dirname, '../src/app/(main)/profile/page.tsx'),
    'utf8',
  );
  const profileApiSource = fs.readFileSync(
    path.resolve(__dirname, '../src/lib/profile-api.ts'),
    'utf8',
  );

  assert.match(profileApiSource, /\/user\/email-change\/request/);
  assert.match(profileApiSource, /\/user\/email-change\/verify/);
  assert.match(profileSource, /requestEmailChange/);
  assert.match(profileSource, /verifyEmailChange/);
  assert.match(profileSource, /login\(result\.accessToken,\s*result\.refreshToken\)/);
});
