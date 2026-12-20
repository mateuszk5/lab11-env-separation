const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadConfig, sanitizeConfig } = require('../src/configLoader');

const configDir = path.join(__dirname, '..', '..', 'config');

test('loadConfig loads distinct test and production configs', () => {
  const testCfg = loadConfig('test', configDir);
  const prodCfg = loadConfig('production', configDir);

  assert.equal(testCfg.env, 'test');
  assert.equal(testCfg.db.database, 'app_test');
  assert.equal(testCfg.externalApiUrl, 'http://external-payment-test:6001');
  assert.equal(testCfg.debugLogs, true);

  assert.equal(prodCfg.env, 'production');
  assert.equal(prodCfg.db.database, 'app_prod');
  assert.equal(prodCfg.externalApiUrl, 'http://external-payment-prod:6002');
  assert.equal(prodCfg.debugLogs, false);
});

test('sanitizeConfig masks API key and omits db password', () => {
  const cfg = loadConfig('production', configDir);
  const safe = sanitizeConfig(cfg);
  assert.equal(safe.db.password, undefined);
  assert.ok(safe.apiKeyMasked.endsWith('***'));
});
