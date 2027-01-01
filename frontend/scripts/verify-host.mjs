import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const redirect = status => [301, 302, 307, 308].includes(status);
const entry = html => html.match(/<script type="module"[^>]+src="(\/assets\/[\w.-]+\.js)"/)?.[1];

// Only check paths from our own build. Never send login details or follow a host change.
export async function verifyHost(origin, folder, get = fetch) {
  const file = name => readFile(folder + '/' + name, 'utf8');
  const sitemap = await file('sitemap.xml');
  const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  assert.ok(urls.includes(origin + '/') && urls.every(url => new URL(url).origin === origin),
    'The build sitemap does not match VITE_SITE_URL. Rebuild for the chosen origin.');
  const script = entry(await file('index.html'));
  assert.ok(script, 'Missing entry script in the build.');
  const rules = await file('_headers');
  const policy = rules.match(/Content-Security-Policy: ([^\r\n]+)/)?.[1];
  assert.ok(policy, 'Missing build CSP.');

  async function request(url) {
    return get(url, { method:'GET', redirect:'manual', credentials:'omit', signal:AbortSignal.timeout(15000) });
  }
  async function read(path, status = 200) {
    const url = origin + path;
    let response = await request(url);
    // Directory hosts may add a trailing slash, but must preserve the page.
    if (redirect(response.status)) {
      const to = new URL(response.headers.get('location') || '', url);
      await response.body?.cancel();
      assert.ok(path !== '/' && to.href === url + '/', 'Unexpected redirect for ' + path);
      response = await request(to.href);
    }
    assert.equal(response.status, status, 'Unexpected HTTP status for ' + path);
    return response;
  }

  const probe = '/contact?request=quote';
  const http = await request(origin.replace(/^https:/,'http:') + probe);
  await http.body?.cancel();
  assert.ok(redirect(http.status) && [origin + probe, origin + '/contact/?request=quote'].includes(http.headers.get('location')),
    'HTTP must redirect to HTTPS and preserve the contact query.');
  const robots = await (await read('/robots.txt')).text();
  assert.ok(robots.includes('Sitemap: ' + origin + '/sitemap.xml') && !/^Disallow:\s*\/\s*$/im.test(robots),
    'Check the deployed robots.txt.');
  assert.ok((await (await read('/sitemap.xml')).text()).trim() === sitemap.trim(), 'Deployed sitemap differs from this build.');

  for (const path of [...urls.map(url => new URL(url).pathname), '/admin', '/missing-isolative-page']) {
    const missing = path === '/missing-isolative-page';
    const admin = path === '/admin';
    const response = await read(path, missing ? 404 : 200);
    const h = response.headers;
    const html = await response.text();
    assert.match(h.get('content-type') || '', /^text\/html/i, 'Expected HTML at ' + path);
    assert.ok(entry(html) === script, 'Outdated or missing application script at ' + path);
    assert.ok(html.includes('rel="canonical" href="' + origin + (missing ? '/404' : path) + '"'), 'Wrong page returned for ' + path);
    const robotsTag = admin || missing ? 'noindex, nofollow' : 'index, follow';
    assert.ok(html.includes('name="robots" content="' + robotsTag + '"'), 'Wrong indexing metadata at ' + path);
    if (!admin && !missing) assert.doesNotMatch(h.get('x-robots-tag') || '', /noindex|none/i, 'Indexing blocked at ' + path);
    if (admin) {
      assert.match(h.get('cache-control') || '', /\bno-store\b/i, 'Admin response must use no-store.');
      assert.match(h.get('x-robots-tag') || '', /\bnoindex\b/i, 'Missing admin noindex header.');
    }
    assert.ok(h.get('content-security-policy') === policy, 'CSP differs from the build at ' + path);
    assert.equal(h.get('x-frame-options')?.toUpperCase(), 'DENY', 'Frame protection at ' + path);
    assert.equal(h.get('x-content-type-options'), 'nosniff', 'Content type protection at ' + path);
    assert.equal(h.get('referrer-policy'), 'strict-origin-when-cross-origin', 'Referrer policy at ' + path);
    assert.ok(Number(h.get('strict-transport-security')?.match(/max-age=(\d+)/i)?.[1]) >= 31536000, 'HSTS at ' + path);
    for (const feature of ['camera', 'microphone', 'geolocation'])
      assert.ok(h.get('permissions-policy')?.includes(feature + '=()'), 'Missing ' + feature + ' restriction at ' + path);
  }
  for (const [path, mime] of [[script, /^(?:text|application)\/javascript/i], ['/share.jpg', /^image\/jpeg/i], ['/favicon.svg', /^image\/svg\+xml/i]]) {
    const asset = await read(path);
    assert.match(asset.headers.get('content-type') || '', mime, 'Incorrect asset type at ' + path);
    assert.ok((await asset.arrayBuffer()).byteLength, 'Empty asset at ' + path);
  }
  return urls.length;
}
