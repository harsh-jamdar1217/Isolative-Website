// Forward only this loopback port. Serve compiled files, never the workspace or Vite.
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { createServer } from 'node:http';
import { readdirSync, readFileSync } from 'node:fs';
import { extname, join, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { access, createStore, pages } from './store.mjs';

const root = fileURLToPath(new URL('../../node_modules/.pc-demo/', import.meta.url));
const mime = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2',
};
const email = 'demo@isolative.example';
const media = '/storage/v1/object/';
const bucket = 'ie-public-media/media/';
const csp = "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-ancestors 'none'; form-action 'self'; base-uri 'none'; object-src 'none'";

function assets() {
  const files = new Map();
  for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const file = join(entry.parentPath, entry.name);
    const path = '/' + relative(root, file).split(sep).join('/');
    const type = mime[extname(path)];
    if (type && (['/index.html', '/favicon.svg', '/share.jpg', '/ERt.jpeg'].includes(path) || path.startsWith('/assets/'))) {
      files.set(path, { type, bytes: readFileSync(file) });
    }
  }
  if (!files.has('/index.html')) throw new Error('Build the demo first with npm run demo.');
  return files;
}

async function read(req, limit) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new Error('Body too large');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

export function createDemo() {
  const files = assets();
  const store = createStore();
  const password = randomBytes(15).toString('base64url');
  const sessions = new Map();
  const uploads = new Map();
  let failures = [];
  let receipts = [];
  const deadline = Date.now() + 7 * 86400000;
  const server = createServer({ requestTimeout: 30000, headersTimeout: 15000 }, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Content-Security-Policy', csp);
    const reply = (status, data = {}) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(data));
    };
    try {
      if (Date.now() >= deadline) return reply(410);
      const { pathname: path, searchParams } = new URL(req.url, 'http://localhost');
      const { method, headers } = req;
      const token = headers['x-demo-session'];
      const staff = sessions.get(token) > Date.now();
      if (token && !staff) return reply(401);
      if (method === 'GET' || method === 'HEAD') {
        const route = pages.has(path.replace(/\/$/, '') || '/') || /^\/services\/[a-z0-9-]+\/?$/.test(path);
        const file = files.get(route ? '/index.html' : path);
        if (file) {
          res.writeHead(200, { 'Content-Type': file.type });
          return res.end(file.bytes);
        }
        if (path.startsWith(media + 'public/' + bucket)) {
          const bytes = uploads.get(path.slice((media + 'public/' + bucket).length));
          if (!bytes) return reply(404);
          res.writeHead(200, { 'Content-Type': 'image/webp' });
          return res.end(bytes);
        }
      } else if (!['POST', 'PATCH', 'DELETE'].includes(method)) return reply(405);

      if (headers['sec-fetch-site'] === 'cross-site') return reply(403);
      const table = path.match(/^\/rest\/v1\/([a-z_]+)$/)?.[1];
      if (table && method === 'GET') return store.catalog(table, searchParams, method, null, staff, reply);
      const login = method === 'POST' && path === '/demo/login';
      const receipt = method === 'POST' && path === '/demo/receipt';
      if (!staff && !login && !receipt) return reply(path.startsWith('/rest/') || path.startsWith(media) ? 401 : 404);
      if (path === '/demo/logout' && method === 'POST') {
        sessions.delete(token);
        return reply(200);
      }
      const type = headers['content-type']?.split(';')[0];
      if (path.startsWith(media + bucket) && method === 'POST') {
        const name = path.slice((media + bucket).length);
        if (type !== 'image/webp' || !/^[a-f0-9-]{36}\.webp$/.test(name)) return reply(400);
        const bytes = await read(req, 2097152);
        if (bytes.toString('ascii', 0, 4) !== 'RIFF' || bytes.toString('ascii', 8, 12) !== 'WEBP') return reply(400);
        if (uploads.size >= 20 || uploads.has(name)) return reply(409);
        uploads.set(name, bytes);
        return reply(201);
      }
      if (type !== 'application/json') return reply(415);
      const body = method === 'DELETE' ? {} : JSON.parse((await read(req, login || receipt ? 2048 : 32768)).toString());
      if (!body || typeof body !== 'object' || Array.isArray(body)) return reply(400);
      const now = Date.now();
      if (login) {
        failures = failures.filter(t => t > now - 60000);
        if (failures.length >= 10) return reply(429);
        const supplied = Buffer.from(typeof body.password === 'string' ? body.password : '');
        if (body.email !== email || supplied.length !== password.length || !timingSafeEqual(supplied, Buffer.from(password))) {
          failures.push(now);
          return reply(401);
        }
        for (const [key, expiry] of sessions) if (expiry <= now) sessions.delete(key);
        if (sessions.size >= 50) sessions.delete(sessions.keys().next().value);
        const key = randomBytes(32).toString('base64url');
        const expires = now + 3600000;
        sessions.set(key, expires);
        return reply(200, { email, token: key, expires, access });
      }
      if (receipt) {
        receipts = receipts.filter(t => t > now - 60000);
        if (receipts.length >= 30) return reply(429);
        receipts.push(now);
        return store.receipt(body, reply);
      }
      if (method === 'POST' && path === media + 'list/ie-public-media') {
        const start = Number(body.offset) || 0;
        return reply(200, [...uploads.keys()].reverse().slice(start, start + 24).map(name => ({ name })));
      }
      if (method === 'POST' && path.startsWith('/rest/v1/rpc/')) return store.rpc(path.split('/').pop(), body, reply);
      if (table) return store.catalog(table, searchParams, method, body, staff, reply);
      return reply(404);
    } catch {
      if (!res.headersSent) reply(400);
    }
  });
  server.maxConnections = 100;
  const timer = setTimeout(() => {
    server.close();
    server.closeAllConnections();
  }, deadline - Date.now()).unref();
  server.once('close', () => clearTimeout(timer));
  return { server, password, email };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { server, password } = createDemo();
  server.on('error', error => {
    console.error(error.code === 'EADDRINUSE' ? 'Port 4177 is busy. Stop the previous demo before starting another.' : error.message);
    process.exitCode = 1;
  });
  server.listen(4177, '127.0.0.1', () => {
    console.log('\nIsolative Electricals | Temporary client demo\n');
    console.log('Website         http://127.0.0.1:4177/');
    console.log('Staff portal    http://127.0.0.1:4177/admin');
    console.log('Demo email      ' + email);
    console.log('Demo password   ' + password);
    console.log('\nForward only port 4177 in VS Code. Share the password separately.');
    console.log('Sample data only. Ctrl+C stops the demo and discards all changes. Maximum runtime 7 days.');
  });
}
