const test = require('node:test');
const assert = require('node:assert/strict');
const { isNewer, checkForUpdates } = require('../app/updates.cjs');

test('compares stable release versions numerically', () => {
  assert.equal(isNewer('v1.10.0', '1.9.0'), true);
  assert.equal(isNewer('v1.0.0', '1.0.0'), false);
  assert.equal(isNewer('v0.9.9', '1.0.0'), false);
  assert.equal(isNewer('v2.0.0-beta', '1.0.0'), false);
  assert.equal(isNewer('not-a-version', '1.0.0'), false);
});
test('never contacts GitHub unless enabled and configured', async () => {
  let calls = 0; const fetchImpl = async () => { calls++; throw new Error('Unexpected request'); };
  assert.equal((await checkForUpdates({ enabled:false, token:'test-token', version:'1.0.0', fetchImpl })).status, 'off');
  assert.equal((await checkForUpdates({ enabled:true, token:'', version:'1.0.0', fetchImpl })).status, 'token-required');
  assert.equal(calls, 0);
});
test('sends private-release credentials only to the fixed GitHub endpoint', async () => {
  const result = await checkForUpdates({ enabled:true, token:'test-token', version:'1.0.0', fetchImpl: async (url, options) => {
    assert.equal(url, 'https://api.github.com/repos/samsamthecodeman/latex-math-panel/releases/latest');
    assert.equal(options.headers.Authorization, 'Bearer test-token');
    assert.equal(options.redirect, 'error');
    return { ok:true, json:async () => ({ tag_name:'v1.1.0' }) };
  } });
  assert.equal(result.status, 'update'); assert.equal(result.version, 'v1.1.0');
});
test('handles current, inaccessible, malformed, and offline releases', async () => {
  const check = fetchImpl => checkForUpdates({ enabled:true, token:'test-token', version:'1.0.0', fetchImpl });
  assert.equal((await check(async () => ({ ok:true, json:async () => ({ tag_name:'v1.0.0' }) }))).status, 'current');
  assert.equal((await check(async () => ({ status:401 }))).status, 'auth-error');
  assert.equal((await check(async () => ({ status:404 }))).status, 'not-found');
  assert.equal((await check(async () => ({ ok:true, json:async () => ({ tag_name:'invalid' }) }))).status, 'error');
  assert.equal((await check(async () => { throw new Error('Offline'); })).status, 'error');
});
