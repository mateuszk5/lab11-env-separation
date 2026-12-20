const http = require('node:http');

const PORT = process.env.PORT || 6001;
const MODE = process.env.GATEWAY_MODE || 'SANDBOX';
const NAME = process.env.GATEWAY_NAME || 'test-gateway';

http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ status: 'ok', mode: MODE, gateway: NAME, timestamp: new Date().toISOString() }));
}).listen(PORT, () => {
  console.log(`External Payment Service (${NAME} / ${MODE}) listening on ${PORT}`);
});
