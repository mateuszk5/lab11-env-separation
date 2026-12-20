const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const path = require('node:path');
const { loadConfig } = require('../src/configLoader');
const { createAppServer } = require('../src/server');

function httpRequest(port, method, reqPath, body = null) {
  return new Promise((resolve, reject) => {
    const req = http.request({ hostname: '127.0.0.1', port, path: reqPath, method, headers: { 'Content-Type': 'application/json' } }, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(data) }));
    });
    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

test('App endpoints work with isolated DB and external service', async () => {
  const cfg = loadConfig('test', path.join(__dirname, '..', '..', 'config'));
  const fakeRows = [];
  const fakeDb = {
    async query(sql, params) {
      if (sql.startsWith('SELECT 1')) return { rows: [{ '?column?': 1 }] };
      if (sql.startsWith('SELECT id')) return { rows: fakeRows };
      if (sql.startsWith('INSERT INTO orders')) {
        const row = { id: fakeRows.length + 1, item: params[0], amount: params[1], payment_mode: params[2] };
        fakeRows.push(row);
        return { rows: [row] };
      }
      return { rows: [] };
    }
  };
  const fakeExternal = async () => ({ mode: 'SANDBOX', gateway: 'test-gateway' });

  const server = createAppServer(cfg, fakeDb, fakeExternal);
  await new Promise((r) => server.listen(0, r));
  const { port } = server.address();

  try {
    const health = await httpRequest(port, 'GET', '/health');
    assert.equal(health.status, 200);
    assert.equal(health.body.env, 'test');

    const created = await httpRequest(port, 'POST', '/api/orders', { item: 'Test Order', amount: 42 });
    assert.equal(created.status, 201);
    assert.equal(created.body.order.payment_mode, 'SANDBOX');

    const list = await httpRequest(port, 'GET', '/api/orders');
    assert.equal(list.body.count, 1);
  } finally {
    server.close();
  }
});
