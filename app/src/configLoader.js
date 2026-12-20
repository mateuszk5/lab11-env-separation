const fs = require('node:fs');
const path = require('node:path');

function loadConfig(envOverride, configDir = path.join(__dirname, '..', '..', 'config')) {
  const appEnv = envOverride || process.env.APP_ENV || 'test';
  const filePath = path.join(configDir, `${appEnv}.json`);

  if (!fs.existsSync(filePath)) {
    throw new Error(`Configuration file not found for APP_ENV=${appEnv}: ${filePath}`);
  }

  const base = JSON.parse(fs.readFileSync(filePath, 'utf8'));

  return {
    env: appEnv,
    port: Number(process.env.PORT || base.port),
    debugLogs: process.env.DEBUG_LOGS !== undefined ? process.env.DEBUG_LOGS === 'true' : base.debugLogs,
    externalApiUrl: process.env.EXTERNAL_API_URL || base.externalApiUrl,
    apiKey: process.env.API_KEY || 'default-dev-key',
    db: {
      host: process.env.DB_HOST || base.db.host,
      port: Number(process.env.DB_PORT || base.db.port),
      database: process.env.DB_NAME || base.db.database,
      user: process.env.DB_USER || base.db.user,
      password: process.env.DB_PASSWORD || 'test_secret_pass'
    }
  };
}

function sanitizeConfig(cfg) {
  return {
    env: cfg.env,
    port: cfg.port,
    debugLogs: cfg.debugLogs,
    externalApiUrl: cfg.externalApiUrl,
    apiKeyMasked: cfg.apiKey ? `${cfg.apiKey.slice(0, 4)}***` : null,
    db: {
      host: cfg.db.host,
      port: cfg.db.port,
      database: cfg.db.database,
      user: cfg.db.user
    }
  };
}

module.exports = { loadConfig, sanitizeConfig };
