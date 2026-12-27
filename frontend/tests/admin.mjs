import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { build, preview } from 'vite';
import { chromium } from 'playwright';

const origin = 'https://stafftest.supabase.co';
process.env.VITE_SUPABASE_URL = origin;
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_staff_test';
process.env.VITE_STAFF_PORTAL = 'true';
const config = { build: { outDir: 'node_modules/.staff-preview' }, logLevel: 'error' };
const { SERVICES_LIST, CAREER_OPENINGS } = JSON.parse(await readFile('src/data/site.json', 'utf8'));
const row = (obj, i) => ({
  revision: 1,
  published: false,
  display_order: i,
  ...Object.fromEntries(
    Object.entries(obj)
      .map(([k, v]) => [k.replace(/[A-Z]/g, (c) => '_' + c.toLowerCase()), v]),
  ),
});
const tables = { services: SERVICES_LIST.map(row), job_openings: CAREER_OPENINGS.map(row), company_profile: [] };
const records = [
  'Transformer diagnostics',
  'Substation commissioning',
  'Protection relay testing',
  'Solar plant inspection',
].map((subject, i) => ({
  subject,
  reference: 'IE-ENQ-TEST00' + i,
  kind: 'enquiry',
  status: ['new', 'contacted', 'quoted', 'closed'][i],
  full_name: ['Asha Patil', 'Rohan Desai', 'Priya Shah', 'Nikhil Joshi'][i],
  email: 'visitor' + i + '@example.org',
  phone: null,
  created_at: '2026-12-2' + (6 - i) + 'T05:00:00Z',
  message:
    'We need insulation resistance and winding tests for two site transformers. Please advise on the preparation required and your team’s availability.',
}));
await build(config);
const server = await preview({ ...config, preview: { host: '127.0.0.1', port: 4399, strictPort: true } });
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  const page = await browser.newPage({
    baseURL: server.resolvedUrls.local[0],
    viewport: { width: 1440, height: 930 },
    reducedMotion: 'reduce',
  });
  page.setDefaultTimeout(12000);
  const errors = [];
  let access = { sales: false, hr: false, editor: false }, expired = false, signedOut = 0;
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/*', async (route) => {
    const req = route.request(), url = new URL(req.url()), path = url.pathname;
    if (url.hostname === '127.0.0.1') return route.continue();
    if (url.origin !== origin) {
      errors.push(url.origin);
      return route.abort();
    }
    const headers = {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': '*',
      'access-control-allow-methods': 'GET,POST,PATCH,DELETE,OPTIONS',
    };
    const reply = (json, status = 200) => route.fulfill({ status, headers, json });
    if (req.method() === 'OPTIONS') return route.fulfill({ headers, status: 204 });
    const body = req.postDataJSON() || {};
    if (req.headers().apikey !== process.env.VITE_SUPABASE_PUBLISHABLE_KEY) errors.push('Missing project key');
    if (path === '/auth/v1/token') {
      return reply({
        access_token: 'staff-test-session',
        refresh_token: 'test-refresh',
        expires_in: 3600,
        token_type: 'bearer',
        user: { id: 'test-user', email: body.email },
      });
    }
    if (path === '/auth/v1/logout') {
      signedOut++;
      return route.fulfill({ status: 204, headers });
    }
    const table = path.split('/').pop();
    if (!req.headers().authorization && tables[table] && req.method() === 'GET') {
      return reply(table === 'company_profile' ? tables[table] : tables[table].filter((r) => r.published));
    }
    if (req.headers().authorization !== 'Bearer staff-test-session') errors.push('Missing staff session');
    if (expired) return reply({}, 401);
    if (table === 'staff_access') return reply(access);
    if (table === 'staff_inbox') {
      const rows = records.map((r) => ({
        ...r,
        kind: body.p_kind,
        status: body.p_kind === 'application' ? 'new' : r.status,
      })).filter((r) => !body.p_status || body.p_status === r.status);
      return reply(rows.filter((r) => r.subject.toLowerCase().includes(body.p_search.toLowerCase())));
    }
    if (table === 'inbox_history') return reply([{ status: 'new', occurred_at: records[0].created_at }]);
    if (table === 'advance_submission') {
      const r = records.find((r) => r.reference === body.p_reference);
      if (r.status !== body.p_expected) return reply({ code: 'P0002' }, 404);
      r.status = body.p_next;
      return route.fulfill({ headers, status: 204 });
    }
    const rows = tables[table];
    if (!rows) {
      errors.push(path);
      return route.abort();
    }
    if (req.method() === 'GET') return reply(rows);
    if (req.method() === 'POST') {
      rows.push({ ...body, revision: 1 });
      return reply([rows.at(-1)], 201);
    }
    const i = rows.findIndex((r) =>
      'eq.' + r.id === url.searchParams.get('id') && 'eq.' + r.revision === url.searchParams.get('revision')
    );
    if (i === -1) return reply([]);
    if (req.method() === 'DELETE') return reply(rows.splice(i, 1));
    rows[i] = { ...rows[i], ...body, revision: rows[i].revision + 1 };
    return reply([rows[i]]);
  });
  const btn = (name) => page.getByRole('button', { name, exact: true });
  const field = (name) =>
    page.getByLabel(name, { exact: true }).or(page.getByRole('combobox', { name, exact: true })).or(
      page.getByRole('textbox', { name, exact: true }),
    );
  async function signIn() {
    await field('Email address').fill('staff@example.org');
    await field('Password').fill('test-only');
    await btn('Sign in').click();
  }
  async function checkLayout(name) {
    await page.evaluate(() => document.fonts.ready);
    if (process.env.STAFF_SHOTS) {
      await page.screenshot({ fullPage: true, path: process.env.STAFF_SHOTS + '/' + name + '.jpg', quality: 88 });
    }
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 930 });
      if (width === 390 && process.env.STAFF_SHOTS) {
        await page.screenshot({
          path: process.env.STAFF_SHOTS + '/' + name + '-mobile.jpg',
          fullPage: true,
          quality: 88,
        });
      }
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        name + ' overflow ' + width,
      );
    }
    await page.addScriptTag({ path: 'node_modules/axe-core/axe.min.js' });
    const issues = await page.evaluate(async () =>
      (await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa'] } }))
        .violations.map((v) => [v.id, v.nodes[0].target])
    );
    if (issues.length) errors.push([name, issues]);
  }
  await page.goto('/admin');
  await field('Password').waitFor();
  await checkLayout('sign-in');
  await signIn();
  await page.getByText('This account has no staff access.').waitFor();
  assert.equal(await page.locator('.staff-shell').count(), 0);
  access = { sales: true, hr: true, editor: true };
  await signIn();
  await page.getByText('Asha Patil').first().click();
  await page.locator('.staff-detail li').waitFor();
  await checkLayout('inbox');
  assert.ok(
    await page.evaluate(() =>
      ![JSON.stringify(localStorage), JSON.stringify(sessionStorage)].join('').includes('staff-test-session')
    ),
  );
  await field('Next status').selectOption('contacted');
  await btn('Update status').click();
  await page.getByText(/moved to contacted/).waitFor();
  assert.equal(records[0].status, 'contacted');
  await field('Search inbox').fill('relay');
  await btn('Search').click();
  await page.getByText('Priya Shah').waitFor();
  await page.getByText('Asha Patil').waitFor({ state: 'hidden' });
  await btn('Quotations').click();
  await field('Filter by status').selectOption('quoted');
  await page.getByText('Priya Shah').waitFor();
  await page.getByText('Asha Patil').waitFor({ state: 'hidden' });
  await btn('Applications').click();
  await page.getByText('Asha Patil').click();
  await field('Next status').waitFor();
  assert.equal(await field('Next status').locator('option[value="quoted"]').count(), 0);
  await btn('Services').click();
  await page.getByText(SERVICES_LIST[0].title, { exact: true }).click();
  await field('Service image').selectOption({ index: 1 });
  await field('Image description').fill('Field engineer');
  await field('Published on the website').check();
  await checkLayout('service-editor');
  await btn('Save changes').click();
  await page.getByText('Listing published.').waitFor();
  assert.ok(tables.services[0].image_url.startsWith('/assets/images/'));
  await page.getByText(SERVICES_LIST[0].title, { exact: true }).click();
  tables.services[0].revision++;
  await btn('Save changes').click();
  await page.getByText(/item changed/).waitFor();
  await btn('Job openings').click();
  await btn('New job opening').click();
  for (
    const [label, value] of Object.entries({
      'Permanent URL ID': 'test-role',
      Position: 'QA role',
      Location: 'Satara',
      Experience: '2 years',
      'Employment type': 'Full-time',
      Summary: 'Field engineer',
      'Responsibilities · One per line': 'Work on site',
    })
  ) {
    await field(label).fill(value);
  }
  await btn('Save changes').click();
  await page.getByText('Saved as a draft.').waitFor();
  await page.getByText('QA role', { exact: true }).click();
  await btn('Delete listing').click();
  await btn('Confirm deletion').click();
  await page.getByText('Listing deleted.').waitFor();
  assert.equal(tables.job_openings.length, CAREER_OPENINGS.length);
  await btn('Company details').click();
  await page.locator('textarea[name=introduction]').fill('Updated homepage text for testing.');
  await btn('Save changes').click();
  await page.getByText('Company details saved.').waitFor();
  await page.locator('input[name=maps]').fill('https://example.org/unapproved');
  await btn('Save changes').click();
  await page.getByText(/Use a Google Maps link/).waitFor();
  await btn('Sign out').click();
  await field('Password').waitFor();
  assert.ok(signedOut >= 1);
  access = { sales: false, hr: true, editor: false };
  await signIn();
  await btn('Applications').waitFor();
  assert.equal(await btn('Enquiries').count(), 0);
  assert.equal(await btn('Services').count(), 0);
  expired = true;
  await btn('Refresh').click();
  await page.getByText(/session ended/).waitFor();
  await page.goto('/');
  await page.getByText('Updated homepage text for testing.').waitFor();
  assert.deepEqual(errors, []);
  console.log(
    'Staff login, permissions, expiry, inbox, catalog changes, publication, accessibility and layouts passed',
  );
} finally {
  await browser?.close();
  server.httpServer.close();
}
