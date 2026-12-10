import http from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { join, normalize, extname } from 'node:path';

const root = process.argv[2] || 'site';
const PORT = Number(process.env.PORT || 4173);
const target = new URL(process.env.API_TARGET || 'http://localhost:5000');
const prefix = process.env.API_PREFIX || '/api';

const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.ico': 'image/x-icon', '.webp': 'image/webp', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8', '.map': 'application/json',
};

function sendFile(res, file) {
  res.writeHead(200, { 'Content-Type': types[extname(file).toLowerCase()] || 'application/octet-stream' });
  createReadStream(file).pipe(res);
}

function isFile(p) {
  try { return statSync(p).isFile(); } catch { return false; }
}

http.createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);

  // API calls go to the backend, unchanged
  if (path === prefix || path.startsWith(prefix + '/')) {
    const upstream = http.request({
      hostname: target.hostname, port: target.port, path: req.url, method: req.method,
      headers: { ...req.headers, host: target.host },
    }, (up) => { res.writeHead(up.statusCode, up.headers); up.pipe(res); });
    upstream.on('error', (err) => {
      res.writeHead(502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: `Backend not reachable at ${target.origin}: ${err.message}` }));
    });
    req.pipe(upstream);
    return;
  }

  const file = normalize(join(root, path));
  if (file.startsWith(normalize(root)) && isFile(file)) return sendFile(res, file);

  sendFile(res, join(root, 'index.html'));
}).listen(PORT, () => {
  console.log(`Frontend: http://localhost:${PORT}  (${prefix}/* -> ${target.origin})`);
});
