// Check only the built files. No calls to the deployment host or API.
import { access, readdir, readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { loadEnv } from 'vite';
import { output as out } from '../scripts/output.mjs';
import { gzipSync } from 'node:zlib';

const env = loadEnv('production', process.cwd());
const origin = new URL(env.VITE_SITE_URL).origin;
assert.ok(origin.startsWith('https://'));
const file = (path) => readFile(`${out}/` + path, 'utf8');
const headers = await file('_headers');
for (
  const header of [
    'Content-Security-Policy',
    'Strict-Transport-Security',
    'X-Content-Type-Options',
    'X-Frame-Options',
    'Referrer-Policy',
    'Permissions-Policy',
  ]
) assert.ok(headers.includes(header + ':'), header);
assert.match(headers, /frame-ancestors 'none'/);
assert.match(headers, /form-action 'self'/);
assert.match(headers, /\/admin\s+Cache-Control: no-store/);
assert.ok((await file('robots.txt')).includes('Sitemap: ' + origin + '/sitemap.xml'));
const urls = [...(await file('sitemap.xml')).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
assert.ok(urls.includes(origin + '/'));
assert.equal(new Set(urls).size, urls.length);
const titles = new Set();
for (const url of urls) {
  const { pathname, origin: base } = new URL(url);
  assert.equal(base, origin);
  assert.ok(!['/404', '/admin'].includes(pathname));
  const html = await file(pathname.slice(1) + (pathname === '/' ? '' : '/') + 'index.html');
  const title = html.match(/<title>(.+?)<\/title>/)?.[1];
  assert.ok(title && !titles.has(title), 'Missing or duplicate title for ' + pathname);
  titles.add(title);
  assert.ok(html.includes('rel="canonical" href="' + url + '"'), pathname);
  assert.ok(html.includes('property="og:url" content="' + url + '"'));
  assert.ok(html.includes('property="og:image" content="' + origin + '/share.jpg"'));
  assert.match(html, /name="description"\s+content="[^"]+"/);
  assert.ok(html.includes('content="index, follow"'));
  const schema = JSON.parse(html.match(/id="page-schema">(.+?)<\/script>/)?.[1] || '{}');
  assert.equal(schema.url, url);
  if (pathname.startsWith('/services/')) assert.equal(schema['@type'], 'Service');
}
for (const name of ['admin/index.html', '404.html']) assert.match(await file(name), /noindex, nofollow/);
for (const path of ['share.jpg', 'favicon.svg']) await access(`${out}/` + path);
const home = await file('index.html');
const entry = home.match(/<script type="module"[^>]+src="(\/assets\/[^"]+)"/)?.[1];
assert.ok(entry);
const js = await file(entry.slice(1));
const size = gzipSync(js).length;
assert.ok(size <= 160 * 1024, 'Initial JavaScript exceeds 160 KiB gzip');
assert.ok(!js.includes('sb_secret_'));
const assets = await readdir(`${out}/assets`);
assert.ok(!assets.some(name => name.startsWith('rehearsal-')), 'Test adapter found in release assets');
for (const name of assets.filter(n => n.endsWith('.js'))) {
  const content = await file('assets/' + name);
  assert.doesNotMatch(content, /demo@isolative\.example|\/demo\/(login|logout|receipt)|X-Demo-Session/i, 'PC demo code found in ' + name);
}
assert.ok(!assets.some((name) => name.endsWith('.map')));
for (const [, path] of home.matchAll(/rel="preload"[^>]+href="(\/assets\/[^"]+)"/g)) await access(out + path);
console.log(urls.length + ' indexable URLs verified. Initial JS ' + (size / 1024).toFixed(1) + ' KiB gzip.');
