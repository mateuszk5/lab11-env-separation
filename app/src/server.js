const http = require('node:http');
const { loadConfig, sanitizeConfig } = require('./configLoader');

function callExternalApi(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let body = '';
      res.on('data', (c) => (body += c));
      res.on('end', () => {
        try {
          resolve(JSON.parse(body));
        } catch (err) {
          reject(err);
        }
      });
    }).on('error', reject);
  });
}

async function initDb(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS orders (
      id SERIAL PRIMARY KEY,
      item VARCHAR(120) NOT NULL,
      amount NUMERIC(10, 2) NOT NULL,
      payment_mode VARCHAR(32) NOT NULL,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(err);
      }
    });
  });
}

function createAppServer(cfg, dbClient, externalFetcher = callExternalApi) {
  return http.createServer(async (req, res) => {
    if (req.url === '/health') {
      try {
        await dbClient.query('SELECT 1');
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'UP', env: cfg.env, db: cfg.db.database, externalApiUrl: cfg.externalApiUrl }));
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'DOWN', env: cfg.env, error: err.message }));
      }
      return;
    }

    if (req.url === '/api/config') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(sanitizeConfig(cfg)));
      return;
    }

    if (req.url === '/api/orders' && req.method === 'GET') {
      const result = await dbClient.query('SELECT id, item, amount, payment_mode, created_at FROM orders ORDER BY id ASC');
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ env: cfg.env, database: cfg.db.database, count: result.rows.length, orders: result.rows }));
      return;
    }

    if (req.url === '/api/orders' && req.method === 'POST') {
      try {
        const body = await readJsonBody(req);
        const item = body.item || 'Default Item';
        const amount = Number(body.amount || 99.0);
        const ext = await externalFetcher(`${cfg.externalApiUrl}/verify`);
        const insert = await dbClient.query(
          'INSERT INTO orders (item, amount, payment_mode) VALUES ($1, $2, $3) RETURNING id, item, amount, payment_mode, created_at',
          [item, amount, ext.mode || 'UNKNOWN']
        );
        res.writeHead(201, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ env: cfg.env, database: cfg.db.database, externalGateway: ext.gateway, order: insert.rows[0] }));
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
      return;
    }

    // HTML Dashboard
    let rows = [];
    try {
      const result = await dbClient.query('SELECT id, item, amount, payment_mode FROM orders ORDER BY id ASC');
      rows = result.rows;
    } catch {
      rows = [];
    }

    const isProd = cfg.env === 'production';
    const badgeColor = isProd ? '#16a34a' : '#d97706';
    const rowsHtml = rows.length
      ? rows.map((r) => `<tr><td>${r.id}</td><td>${r.item}</td><td>${r.amount} PLN</td><td>${r.payment_mode}</td></tr>`).join('')
      : '<tr><td colspan="4">Brak zamówień w tej bazie danych</td></tr>';

    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(`<!DOCTYPE html>
<html lang="pl">
<head><meta charset="utf-8"><title>Lab11 - ${cfg.env.toUpperCase()}</title>
<style>
  body { font-family: system-ui, sans-serif; background: #0f172a; color: #e2e8f0; max-width: 820px; margin: 36px auto; padding: 0 16px; }
  .card { background: #1e293b; border: 1px solid #334155; border-radius: 12px; padding: 24px; }
  .badge { display: inline-block; background: ${badgeColor}; color: #fff; font-weight: 700; padding: 4px 12px; border-radius: 999px; font-size: 13px; }
  table { width: 100%; border-collapse: collapse; margin-top: 16px; }
  th, td { border: 1px solid #334155; padding: 8px 10px; text-align: left; }
  th { background: #0f172a; }
  code { background: #0f172a; padding: 2px 6px; border-radius: 4px; color: #38bdf8; }
</style></head>
<body>
  <div class="card">
    <span class="badge">ŚRODOWISKO: ${cfg.env.toUpperCase()}</span>
    <h1>Lab 11 – Separacja środowisk i danych</h1>
    <p><strong>Baza danych:</strong> <code>${cfg.db.host}:${cfg.db.port}/${cfg.db.database}</code> (użytkownik: <code>${cfg.db.user}</code>)</p>
    <p><strong>Zewnętrzna usługa płatności:</strong> <code>${cfg.externalApiUrl}</code> | <strong>Debug logs:</strong> <code>${cfg.debugLogs}</code></p>
    <h3>Zamówienia w bazie (${cfg.db.database}):</h3>
    <table>
      <thead><tr><th>ID</th><th>Produkt</th><th>Kwota</th><th>Tryb płatności</th></tr></thead>
      <tbody>${rowsHtml}</tbody>
    </table>
  </div>
</body></html>`);
  });
}

async function start() {
  const { Pool } = require('pg');
  const cfg = loadConfig(undefined, process.env.CONFIG_DIR || '/app/config');
  const pool = new Pool(cfg.db);

  // Retry DB connection on startup
  for (let i = 0; i < 15; i++) {
    try {
      await initDb(pool);
      break;
    } catch (err) {
      if (i === 14) throw err;
      await new Promise((r) => setTimeout(r, 1500));
    }
  }

  const server = createAppServer(cfg, pool);
  server.listen(cfg.port, () => {
    console.log(`[${cfg.env}] App running on port ${cfg.port}, DB=${cfg.db.database}, External=${cfg.externalApiUrl}`);
  });
}

if (require.main === module) {
  start().catch((err) => {
    console.error('Fatal startup error:', err);
    process.exit(1);
  });
}

module.exports = { createAppServer };
