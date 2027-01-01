import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { verifyHost } from '../scripts/verify-host.mjs';

// Exercise the post-deploy check using only generated files and simulated HTTP responses.
export async function rehearseHost(origin, folder) {
  const file = path => readFile(folder + '/' + path);
  const rules = (await file('_headers')).toString().trim().split(/\r?\n\r?\n/).map(block => {
    const [pattern, ...lines] = block.split(/\r?\n/);
    return {pattern, lines};
  });
  const site = async (input, options) => {
    assert.equal(options.method, 'GET');
    assert.equal(options.redirect, 'manual');
    assert.equal(options.credentials, 'omit');
    const url = new URL(input);
    if (url.protocol === 'http:') return Response.redirect(origin + url.pathname + url.search, 301);
    assert.equal(url.origin, origin);
    const path = url.pathname;
    const missing = path === '/missing-isolative-page';
    if (!missing && !path.endsWith('/') && !path.includes('.')) return Response.redirect(input + '/', 308);
    const name = missing ? '404.html' : path.slice(1) + (path.endsWith('/') ? 'index.html' : '');
    const headers = new Headers();
    for (const {pattern, lines} of rules) {
      if (pattern !== path && !(pattern.endsWith('*') && path.startsWith(pattern.slice(0, -1)))) continue;
      for (const line of lines) {
        const i = line.indexOf(':');
        headers.set(line.slice(0,i).trim(), line.slice(i + 1).trim());
      }
    }
    const mime = {js:'text/javascript', jpg:'image/jpeg', svg:'image/svg+xml', html:'text/html'};
    headers.set('content-type', mime[name.split('.').pop()] || 'text/plain');
    return new Response(await file(name), { status:missing ? 404 : 200, headers });
  };
  const count = await verifyHost(origin, folder, site);
  await assert.rejects(verifyHost(origin, folder, async (url, options) => {
    if (url === origin + '/services') return Response.redirect('https://other.example/services/', 302);
    return site(url, options);
  }), /Unexpected redirect/);
  await assert.rejects(verifyHost(origin, folder, async (url, options) => {
    const response = await site(url, options);
    if (url === origin + '/admin/') response.headers.delete('cache-control');
    return response;
  }), /no-store/);
  await assert.rejects(verifyHost(origin, folder, async (url, options) => {
    if (url === origin + '/missing-isolative-page') return site(origin + '/', options);
    return site(url, options);
  }), /HTTP status/);
  console.log('Simulated host passed for ' + count + ' indexable URLs, admin, 404, public assets and redirects.');
}
