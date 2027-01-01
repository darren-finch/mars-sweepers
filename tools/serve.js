// Tiny static file server for running the game locally: npm start, then open http://localhost:8000
// Usage: node tools/serve.js [port]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadEnv, localConfig, ROOT } from './env.js';
import { versionFile } from './version.js';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.bin': 'application/octet-stream',
  '.ogg': 'audio/ogg',
  '.md': 'text/plain; charset=utf-8',
};

// config() is asked for each time, so a change to .env only needs a reload.
export function startServer(port = 8000, config = () => localConfig(loadEnv())) {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file = path.join(ROOT, url === '/' ? 'index.html' : url);
    if (url === '/config.json') {
      res.writeHead(200, { 'Content-Type': TYPES['.json'], 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(config()));
      return;
    }
    if (url === '/version.json') {
      res.writeHead(200, { 'Content-Type': TYPES['.json'], 'Cache-Control': 'no-store' });
      res.end(versionFile());
      return;
    }
    // Keys and worlds live in this folder too. Never hand those out.
    const inside = path.relative(ROOT, file).split(path.sep);
    if (inside.some(part => part.startsWith('.')) || ['data', 'infra'].includes(inside[0])) {
      res.writeHead(403).end();
      return;
    }
    fs.stat(file, (err, st) => {
      if (!err && st.isDirectory()) file = path.join(file, 'index.html');
      fs.readFile(file, (e, data) => {
        if (e) {
          res.writeHead(404).end('Not found');
          return;
        }
        res.writeHead(200, {
          'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream',
          'Cache-Control': 'no-store',
        });
        res.end(data);
      });
    });
  });
  return new Promise(resolve => server.listen(port, () => resolve(server)));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = +process.argv[2] || 8000;
  startServer(port).then(() =>
    console.log(`I Want A Promotion is running at http://localhost:${port}  (Ctrl+C to stop)`),
  );
}
