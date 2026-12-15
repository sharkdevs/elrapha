#!/usr/bin/env node
/*
  Serves the static export like GitHub Pages serves a project site, for local checks.
    node tools/static/serve.js [--dir site] [--base /elrapha] [--port 9393]
  Resolution: exact file → <path>.html → <path>/index.html (redirecting to a trailing slash) → 404.html (status 404).
*/
'use strict';
const fs = require('fs');
const http = require('http');
const path = require('path');

const arg = (name, def) => { const i = process.argv.indexOf(`--${name}`); return i > -1 ? process.argv[i + 1] : def; };
const DIR = path.resolve(__dirname, '..', '..', arg('dir', 'site'));
const BASE = arg('base', '/elrapha').replace(/\/+$/, '');
const PORT = +arg('port', 9393);
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain', '.md': 'text/markdown' };
const isFile = (f) => { try { return fs.statSync(f).isFile(); } catch (e) { return false; } };
const isDir = (f) => { try { return fs.statSync(f).isDirectory(); } catch (e) { return false; } };

http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  const send = (file, status = 200) => { res.writeHead(status, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' }); fs.createReadStream(file).pipe(res); };
  if (u.pathname === '/' || u.pathname === BASE) { res.writeHead(301, { Location: `${BASE}/${u.search}` }); res.end(); return; }
  if (!u.pathname.startsWith(`${BASE}/`)) { res.writeHead(404); res.end('Not found'); return; }
  const rel = decodeURIComponent(u.pathname.slice(BASE.length));
  const file = path.join(DIR, rel);
  if (!file.startsWith(DIR)) { res.writeHead(403); res.end(); return; }
  if (isFile(file)) return send(file);
  if (!rel.endsWith('/') && isFile(`${file}.html`)) return send(`${file}.html`);
  if (isDir(file) && isFile(path.join(file, 'index.html'))) {
    if (!rel.endsWith('/')) { res.writeHead(301, { Location: `${u.pathname}/${u.search}` }); res.end(); return; }
    return send(path.join(file, 'index.html'));
  }
  return send(path.join(DIR, '404.html'), 404);
}).listen(PORT, () => console.log(`Static demo at http://localhost:${PORT}${BASE}/ (from ${DIR})`));
