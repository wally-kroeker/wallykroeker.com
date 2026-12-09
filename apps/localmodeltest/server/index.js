#!/usr/bin/env node
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';
import { open } from './db.js';
import { matchApi } from './api.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = join(ROOT, 'public');
const PORT = Number(process.env.SHOP_PORT || process.env.PORT || 4173);
// NB: process.env.HOST is taken by the OS on this box, so we use SHOP_HOST.
const HOST = process.env.SHOP_HOST || process.env.SHOP_BIND || '127.0.0.1';
// When the shop sits behind a proxy at a sub-path (e.g. /localmodeltest), the proxy strips the
// prefix and SHOP_BASE puts it back on the absolute links in the shell.
const BASE = (process.env.SHOP_BASE || '').replace(/\/+$/, '');

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
};

open();

function send(res, status, type, body, extra = {}) {
  res.writeHead(status, { 'content-type': type, 'content-length': Buffer.byteLength(body), ...extra });
  res.end(body);
}

async function serveStatic(req, res, pathname) {
  const clean = normalize(pathname).replace(/^(\.\.[/\\])+/, '');
  let filePath = join(PUBLIC, clean);
  if (!filePath.startsWith(PUBLIC + sep) && filePath !== PUBLIC) return send(res, 403, 'text/plain', 'Forbidden');

  try {
    const info = await stat(filePath);
    if (info.isDirectory()) filePath = join(filePath, 'index.html');
  } catch {
    // SPA fallback: any unknown, non-asset path serves the shell.
    if (extname(clean)) return send(res, 404, 'text/plain; charset=utf-8', 'Not found');
    filePath = join(PUBLIC, 'index.html');
  }

  let body = await readFile(filePath);
  if (BASE && extname(filePath) === '.html') body = body.toString('utf8').replaceAll('="/', `="${BASE}/`);
  const type = TYPES[extname(filePath)] || 'application/octet-stream';
  const cache = extname(filePath) === '.html' ? 'no-cache' : 'public, max-age=60';
  send(res, 200, type, body, { 'cache-control': cache });
}

const server = createServer(async (req, res) => {
  const started = Date.now();
  let url, pathname;
  try {
    url = new URL(req.url, 'http://localhost');
    pathname = decodeURIComponent(url.pathname);
  } catch {
    return send(res, 400, 'text/plain; charset=utf-8', 'Bad request');
  }

  res.on('finish', () => {
    if (process.env.QUIET) return;
    const ms = Date.now() - started;
    console.log(`${req.method} ${pathname} → ${res.statusCode} (${ms}ms)`);
  });

  try {
    if (pathname.startsWith('/api/')) {
      const match = matchApi(req.method, pathname);
      if (!match) return send(res, 404, 'application/json', JSON.stringify({ error: 'Unknown API route.' }));
      if (!match.handler) return send(res, 404, 'application/json', JSON.stringify({ error: `No ${req.method} handler for ${pathname}.` }));
      const result = await match.handler(req, url, match.params);
      return send(res, result.status, result.headers['content-type'], result.body,
        { 'cache-control': 'no-store', 'access-control-allow-origin': '*' });
    }
    return await serveStatic(req, res, pathname);
  } catch (err) {
    const status = err.status || 500;
    if (status >= 500) console.error(err);
    const payload = JSON.stringify({ error: status >= 500 ? 'The workshop has dropped something heavy.' : err.message });
    return send(res, status, 'application/json', payload);
  }
});

server.listen(PORT, HOST, () => {
  console.log(`\n  The Brass Menagerie is open.`);
  console.log(`  Shop:    http://${HOST}:${PORT}/`);
  console.log(`  API:     http://${HOST}:${PORT}/api/health`);
  console.log(`  Ledger:  http://${HOST}:${PORT}/#/ledger\n`);
});
