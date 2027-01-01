import { rehearseHost } from './host-fixture.mjs';
// Build with public staging data. No login, external form submissions or deployment.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile, readdir } from 'node:fs/promises';
import { build, loadEnv } from 'vite';
import { chromium } from 'playwright';
import { rehearsalDir } from '../scripts/output.mjs';
import { checkPublication, readPublicCatalog } from '../scripts/catalog.mjs';

const launch = process.argv.includes('--first-launch') ? ['--first-launch'] : [];
const staging = loadEnv('staging', process.cwd());
const origin = 'https://release.example';
const api = staging.VITE_SUPABASE_URL?.replace(/\/$/, '');
Object.assign(process.env, {
  VITE_SITE_URL: origin,
  VITE_SUPABASE_URL: api || '',
  VITE_SUPABASE_PUBLISHABLE_KEY: staging.VITE_SUPABASE_PUBLISHABLE_KEY || '',
  VITE_MANAGED_CONTENT: 'true', VITE_STAFF_PORTAL: 'true',
  VITE_TEST_FORMS: 'false', VITE_LIVE_FORMS: 'false', VITE_TURNSTILE_SITE_KEY: '',
});
const run = (...args) => execFileSync(process.execPath, args, { stdio:'inherit' });
run('scripts/require-hosted.mjs', '--rehearse', ...launch);
const data = await readPublicCatalog(process.env, { inspect:true });
checkPublication(data);
await build({ build:{ outDir:rehearsalDir, emptyOutDir:true }, logLevel:'error' });
run('scripts/pages.mjs', '--release', '--rehearse', ...launch);
run('tests/release.mjs', '--rehearse');
await rehearseHost(origin, rehearsalDir);
const file = path => readFile(rehearsalDir + '/' + path, 'utf8');
const sitemap = await file('sitemap.xml');
for (const row of data.catalog) assert.ok(sitemap.includes(origin + '/services/' + row.id + '</loc>'));
const directories = [['projects','project'],['industries','industry'],['equipment','equipment']];
const rules = await file('_headers');
const headers = Object.fromEntries(rules.split(/\r?\n\r?\n/)[0].split(/\r?\n/).slice(1).map(line => {
  const i = line.indexOf(':');
  return [line.slice(0, i).trim(), line.slice(i + 1).trim()];
}));
assert.ok(headers['Content-Security-Policy'].includes("connect-src 'self' " + api + ';'));
assert.ok(!rules.includes('challenges.cloudflare.com'));
for (const asset of await readdir(rehearsalDir + '/assets')) {
  if (asset.endsWith('.js')) assert.doesNotMatch(await file('assets/' + asset), /tata-power|TATA POWER|sugar-ambalika|sr-testing-engineer/);
}

const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
try {
  const page = await browser.newPage({baseURL:origin, viewport:{width:390,height:844}, serviceWorkers:'block'});
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text()); });
  // Serve generated files with their actual CSP. Route only read-only catalog requests to staging.
  await page.route('**/*', async route => {
    const req = route.request();
    const url = new URL(req.url());
    if (req.method() === 'GET' && url.origin === origin) {
      if (req.isNavigationRequest()) {
        const path = url.pathname.replace(/\/$/, '');
        const missing = path === '/missing-page';
        const body = await file(missing ? '404.html' : path.slice(1) + '/index.html');
        return route.fulfill({body, headers, contentType:'text/html', status:missing ? 404 : 200});
      }
      if (url.pathname.startsWith('/assets/') || url.pathname === '/favicon.svg') {
        return route.fulfill({path:rehearsalDir + url.pathname});
      }
    }
    if (req.method() === 'GET' && url.origin === api && /^\/rest\/v1\/(services|job_openings|company_profile|site_entries)$/.test(url.pathname)) {
      assert.equal(req.headers().apikey, process.env.VITE_SUPABASE_PUBLISHABLE_KEY);
      const response = await fetch(url, {headers:{apikey:req.headers().apikey}, redirect:'error', signal:AbortSignal.timeout(12000)});
      return route.fulfill({status:response.status, body:await response.text(), contentType:'application/json',
        headers:{'access-control-allow-origin':origin}});
    }
    errors.push(req.method() + ' ' + url.pathname);
    return route.abort();
  });
  const first = data.catalog[0];
  await page.goto('/');
  await page.locator('.cap-link').first().waitFor();
  for (const [path,kind] of directories) {
    const visible = data.counts[kind] > 0;
    assert.equal(sitemap.includes(origin + '/' + path + '</loc>'), visible);
    if (visible) await page.locator('header .primary-nav a[href="/' + path + '"]').waitFor({state:'attached'});
    else assert.equal(await page.locator('a[href="/' + path + '"]').count(), 0);
  }
  for (const [path,kind] of directories) {
    if (data.counts[kind]) continue;
    await page.goto('/' + path);
    await page.locator('main [role="status"] a[href="/services"]').waitFor();
    assert.equal(await page.locator('meta[name=robots]').getAttribute('content'), 'noindex, nofollow');
  }
  await page.goto('/services/');
  await page.locator('.category-card').first().waitFor();
  assert.equal(await page.locator('.category-card').count(), new Set(data.catalog.map(row=>row.category)).size);
  await page.goto('/services/' + first.id);
  await page.locator('.service-layout').waitFor();
  await page.reload();
  await page.locator('.service-layout .action').click();
  assert.equal(await page.locator('#enquiry-service').inputValue(), first.title);
  const draft = new URL(await page.getByRole('link', {name:'Open email draft'}).getAttribute('href'));
  assert.equal(draft.protocol, 'mailto:');
  assert.equal(draft.pathname, data.profile.email);
  assert.ok(draft.searchParams.get('subject').includes(first.title));
  await page.goto('/careers/');
  if (!data.counts.jobs) {
    await page.getByText(/There are no open positions/).waitFor();
    assert.equal(await page.locator('#careers button').count(), 0);
    const hrLink = await page.getByRole('link', {name:'Contact HR'}).getAttribute('href');
    assert.equal(new URL(hrLink).pathname, data.profile.hr_email);
    assert.equal(await page.getByText(/Email your CV/).count(), 0);
  }
  await page.goto('/admin/');
  await page.getByRole('button', {name:'Sign in'}).waitFor();
  assert.ok(await page.getByRole('button', {name:'Sign in'}).isEnabled());
  assert.equal((await page.goto('/missing-page')).status(),404);
  await page.getByRole('heading', {name:'Page not found'}).waitFor();
  assert.deepEqual(errors, []);
  console.log('Hosted rehearsal passed with anonymous reads, service refresh, quote draft, careers, staff sign-in screen and 404.');
} finally {
  await browser.close();
}
