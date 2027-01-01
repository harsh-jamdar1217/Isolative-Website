import { readdir, readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { build, preview } from 'vite';
import { chromium } from 'playwright';

const origin = 'https://stafftest.supabase.co';
process.env.VITE_SUPABASE_URL = origin;
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_staff_test';
process.env.VITE_STAFF_PORTAL = 'true';
process.env.VITE_MANAGED_CONTENT = 'true';
const config = { build: { outDir: 'node_modules/.staff-preview' }, logLevel: 'error' };
const { SERVICES_LIST, CAREER_OPENINGS, EQUIPMENT_LIST, INDUSTRIES_LIST, PROJECTS_LIST } = JSON.parse(
  await readFile('src/data/site.json', 'utf8'),
);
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
tables.services[1].short_description = 'Test note to be confirmed';
const entries = (kind, rows) =>
  rows.map(({ id, name, projectName, imageUrl, image, imageAlt, ...data }, i) => ({
    kind,
    id,
    title: projectName || name,
    image_path: imageUrl || image || '',
    image_alt: imageAlt || '',
    data,
    display_order: i,
    published: false,
    revision: 1,
  }));
tables.site_entries = [
  ...entries('equipment', EQUIPMENT_LIST.slice(0, 6)),
  ...entries('industry', INDUSTRIES_LIST.slice(0, 2)),
  ...entries('project', PROJECTS_LIST.slice(0, 2)),
];
const uploads = new Map();
let offline = false, enrolled = false, accessChecks = 0;
let noRequests = false, failedInbox = false, failedReview = false;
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
const folder = config.build.outDir + '/assets/';
const entry = (await readdir(folder)).find((name) => /^index-.*\.js$/.test(name));
const source = await readFile(folder + entry, 'utf8');
for (
  const text of [PROJECTS_LIST[0].projectName, EQUIPMENT_LIST[0].name, CAREER_OPENINGS[0].keyResponsibilities[0]]
) {
  assert.ok(!source.includes(text), 'A managed build included sample listings');
}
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
    if (path.startsWith('/storage/v1/object/public/ie-public-media/')) {
      const asset = uploads.get(path.split('/').pop());
      if (!asset) errors.push(path);
      return route.fulfill({ headers, contentType: 'image/webp', body: asset });
    }
    if (path.startsWith('/storage/v1/object/')) {
      if (
        req.headers().authorization !== 'Bearer staff-test-session' ||
        req.headers().apikey !== process.env.VITE_SUPABASE_PUBLISHABLE_KEY
      ) errors.push('Storage auth');
      if (path === '/storage/v1/object/list/ie-public-media') {
        return reply([...uploads.keys()].map((name) => ({ name })));
      }
      const bytes = req.postDataBuffer();
      assert.match(path, /^\/storage\/v1\/object\/ie-public-media\/media\/[a-f0-9-]{36}\.webp$/);
      assert.ok(bytes.length <= 2097152);
      assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
      assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
      uploads.set(path.split('/').pop(), bytes);
      return reply({ Key: path });
    }
    if (offline && path === '/rest/v1/site_entries') return reply({}, 503);
    const body = req.postDataJSON() || {};
    if (req.headers().apikey !== process.env.VITE_SUPABASE_PUBLISHABLE_KEY) errors.push('Missing project key');
    if (path === '/auth/v1/token') {
      return reply({
        access_token: 'password-session',
        refresh_token: 'test-refresh',
        expires_in: 3600,
        token_type: 'bearer',
        user: {
          id: 'test-user',
          email: body.email,
          factors: enrolled ? [{ id: 'test-factor', factor_type: 'totp', status: 'verified' }] : [],
        },
      });
    }
    if (path.startsWith('/auth/v1/factors')) {
      assert.equal(req.headers().authorization, 'Bearer password-session');
      if (path === '/auth/v1/factors') {
        return reply({
          id: 'test-factor',
          type: 'totp',
          totp: {
            secret: 'TEST-KEY',
            qr_code: '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"/>',
          },
        });
      }
      if (path === '/auth/v1/factors/test-factor' && req.method() === 'DELETE') {
        return reply({ id: 'test-factor' });
      }
      if (path.endsWith('/challenge')) return reply({ id: 'test-challenge' });
      if (path.endsWith('/verify')) {
        assert.equal(body.challenge_id, 'test-challenge');
        if (body.code !== '123456') return reply({ message: 'invalid code' }, 422);
        enrolled = true;
        return reply({
          access_token: 'staff-test-session',
          refresh_token: 'test-refresh',
          expires_in: 3600,
          token_type: 'bearer',
          user: { id: 'test-user' },
        });
      }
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
    if (table === 'staff_access') {
      accessChecks++;
      return reply(access);
    }
    if (table === 'staff_inbox') {
      if (!access[body.p_kind === 'application' ? 'hr' : 'sales']) errors.push('Unauthorised inbox request');
      if (noRequests) return reply([]);
      if (failedInbox && body.p_kind === 'quote') return reply({}, 503);
      const rows = records.map((r, i) => ({
        ...r,
        kind: body.p_kind,
        reference: 'IE-' + ({ quote: 'Q', enquiry: 'ENQ', application: 'APP' })[body.p_kind] + '-TEST00' + i,
        subject: body.p_kind === 'application' ? ['Site engineer', 'Testing engineer', 'Technician', 'Project lead'][i] :
          body.p_kind === 'quote' && i === 0 ? 'Testing and commissioning' : r.subject,
        status: body.p_kind === 'application' ? 'new' : r.status,
      })).filter((r) => !body.p_status || body.p_status === r.status);
      return reply(rows.filter((r) => (r.subject + ' ' + r.reference).toLowerCase().includes(body.p_search.toLowerCase())));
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
    if (req.method() === 'GET') {
      if (!access.editor) errors.push('Unauthorised editor request');
      if (failedReview && table === 'services') return reply({}, 503);
      if (url.searchParams.get('select') === 'published') return reply(rows.map(({ published }) => ({ published })));
      const offset = Number(url.searchParams.get('offset'));
      return reply(rows.slice(offset, offset + Number(url.searchParams.get('limit') || rows.length)));
    }
    if (table === 'services' && body?.category === 'motors') {
      return reply({ code: '23514', message: 'violates check constraint "services_category_check"' }, 400);
    }
    if (req.method() === 'POST') {
      rows.push({ ...body, revision: 1 });
      return reply([rows.at(-1)], 201);
    }
    const i = rows.findIndex((r) =>
      (table !== 'site_entries' || url.searchParams.get('kind') === 'eq.' + r.kind) &&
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
  async function password() {
    await field('Email address').fill('staff@example.org');
    await field('Password').fill('test-only');
    await btn('Sign in').click();
  }
  async function confirmCode(code = '123456') {
    await field('Verification code').fill(code);
    await btn('Verify code').click();
  }
  async function signIn() {
    await password();
    await page.getByRole('heading', { name: 'Verify your sign-in' }).waitFor();
    await confirmCode();
  }
  async function checkLayout(name) {
    await page.evaluate(() => document.fonts.ready);
    if (process.env.STAFF_SHOTS) {
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
      await page.mouse.move(0, 0);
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
  await page.getByText('Step 1 of 2').waitFor();
  assert.equal(await page.getByText('Forgot password?').count(), 0);
  await checkLayout('sign-in');
  await password();
  await page.getByAltText('Authenticator setup QR code').waitFor();
  await page.getByText('Step 2 of 2').waitFor();
  await btn('Back to sign in').click();
  await password();
  await page.getByText('Enter a setup key manually').click();
  await page.getByText('TEST-KEY').waitFor();
  await confirmCode('000000');
  await page.getByText(/Verification failed/).waitFor();
  assert.equal(accessChecks, 0);
  assert.equal(await page.locator('.staff-shell').count(), 0);
  await confirmCode();
  await page.getByText('This account has no staff access.').waitFor();
  assert.equal(await page.locator('.staff-shell').count(), 0);
  access = { sales: true, hr: true, editor: true };
  await signIn();
  await page.getByText('Workspace overview').waitFor();
  const summary = page.locator('.summary-counts');
  await summary.getByRole('button', { name: /Enquiries.*1/ }).waitFor();
  await page.getByText('IE-ENQ-TEST000').waitFor();
  await page.getByText('Review and save the default details').waitFor();
  await checkLayout('overview');
  failedReview = true;
  await btn('Publication review').click();
  await page.getByText(/Review unavailable/).waitFor();
  assert.equal(await page.getByText('Catalog checks passed').count(), 0);
  failedReview = false;
  await btn('Try again').click();
  await page.getByText('2 publication blockers').waitFor();
  await page.getByText('1–15 of 53').waitFor();
  await checkLayout('publication-review');
  async function exportReview() {
    const event = page.waitForEvent('download');
    await btn('Download CSV').click();
    const download = await event;
    assert.match(download.suggestedFilename(), /^isolative-review-.*[.]csv$/);
    return (await readFile(await download.path(), 'utf8')).trim().split('\r\n');
  }
  const exported = await exportReview();
  assert.equal(exported.length, 54);
  assert.ok(exported.some(line => line.includes(PROJECTS_LIST[1].id)));
  assert.ok(!exported.join('').includes('IE-ENQ-TEST000'));
  await btn('Next listings').click();
  await page.getByText('16–30 of 53').waitFor();
  await btn('Needs review 1').click();
  await page.getByText('1–1 of 1').waitFor();
  const flagged = await exportReview();
  assert.equal(flagged.length, 2);
  assert.ok(flagged[1].includes(SERVICES_LIST[1].id));
  await page.getByText(SERVICES_LIST[1].title, { exact: true }).click();
  await field('Published on the website').check();
  await btn('Save changes').click();
  await page.getByText('Replace “to be confirmed” before publishing.').waitFor();
  assert.equal(tables.services[1].published, false);
  await btn('Back to review').click();
  await btn('All listings 53').click();
  await field('Review section').selectOption('equipment');
  await field('Search review').fill(EQUIPMENT_LIST[0].id);
  await page.getByText(EQUIPMENT_LIST[0].name, {exact:true}).click();
  await btn('Back to review').click();
  assert.equal(await field('Search review').inputValue(), EQUIPMENT_LIST[0].id);
  await btn('Review company details').click();
  await field('Company name').waitFor();
  await btn('Back to review').click();
  assert.equal(tables.company_profile.length, 0);
  // An unfinished public record beyond the first API batch must still block release.
  const previousCount = tables.site_entries.length;
  for (let i = previousCount; i <= 200; i++) {
    tables.site_entries.push({ ...tables.site_entries[0], id: 'item-' + i, published: i === 200,
      title: i === 200 ? 'Coming soon' : 'Sample ' + i });
  }
  await btn('Refresh').click();
  await page.getByText('3 publication blockers').waitFor();
  await page.getByText('1 published listing needs a copy review.').waitFor();
  await btn('Needs review 2').click();
  await page.getByText('Coming soon', {exact:true}).waitFor();
  tables.site_entries.length = previousCount;
  await btn('Overview').click();
  await page.getByText('Workspace overview').waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await btn('Open navigation').click();
  await btn('Close navigation').waitFor();
  await page.keyboard.press('Escape');
  assert.ok(await btn('Open navigation').evaluate(el => el === document.activeElement));
  await btn('Open navigation').click();
  await btn('Services').click();
  await field('Publication status').selectOption('published');
  await page.getByText('No matching listings.').waitFor();
  await field('Publication status').selectOption('draft');
  await page.getByText(SERVICES_LIST[0].title, { exact: true }).waitFor();
  const categories = field('Filter by category');
  await field('Publication status').selectOption('review');
  await page.getByText('Replace “to be confirmed” before publishing.').waitFor();
  assert.equal(await page.locator('.staff-list button').count(), 1);
  await field('Publication status').selectOption('draft');
  await categories.selectOption('switchgear');
  assert.equal(await page.locator('.staff-list button').count(), 19);
  await field('Search listings').fill('voltage ratio test');
  const pt = SERVICES_LIST.find(item => item.id === 'potential-transformer-testing');
  await page.getByText(pt.title, { exact: true }).waitFor();
  assert.equal(await page.locator('.staff-list button').count(), 1);
  await page.setViewportSize({ width: 1440, height: 930 });
  assert.equal(await categories.locator('option:checked').textContent(), 'Switchgear (1)');
  await checkLayout('service-filter');
  await btn('New service').click();
  assert.equal(await field('Category').inputValue(), 'switchgear');
  assert.equal(await field('Switchgear subgroup').inputValue(), '');
  assert.equal(await page.locator('#switchgear-groups option').count(), 11);
  await field('Switchgear subgroup').fill('Test subgroup');
  await field('Category').selectOption('oil');
  assert.equal(await field('Category label').inputValue(), 'Transformer oil');
  await field('Category').selectOption('switchgear');
  assert.equal(await field('Switchgear subgroup').inputValue(), 'Test subgroup');
  await btn('Back to list').click();
  await page.getByText(pt.title, { exact: true }).click();
  assert.equal(await field('Switchgear subgroup').inputValue(), pt.categoryLabel);
  await checkLayout('switchgear-editor');
  await field('Category').selectOption('motors');
  await btn('Save changes').click();
  await page.getByRole('alert').filter({ hasText: 'service category update' }).waitFor();
  assert.equal(await field('Service title').inputValue(), pt.title);
  await btn('Back to list').click();
  assert.equal(await categories.inputValue(), 'switchgear');
  await page.setViewportSize({ width: 390, height: 844 });
  await btn('Open navigation').click();
  await btn('Overview').click();
  await page.setViewportSize({ width: 1440, height: 930 });
  await page.getByText('IE-ENQ-TEST000').click();
  await page.locator('.staff-detail h2').waitFor();
  assert.equal(await field('Search inbox').inputValue(), 'IE-ENQ-TEST000');
  await btn('Overview').click();
  await summary.getByRole('button', { name: /Enquiries.*1/ }).click();
  assert.equal(await field('Filter by status').inputValue(), 'new');
  await btn('Clear filters').click();
  await page.getByText('Priya Shah').waitFor();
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
  await field('Image description').fill('Coming soon');
  await btn('Save changes').click();
  await page.getByText('Replace “Coming soon” before publishing.').waitFor();
  assert.equal(tables.services[0].published, false);
  await field('Image description').fill('Field engineer');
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
  await btn('Website library').click();
  await btn('Client logos').click();
  await btn('New client').click();
  await field('Permanent ID').fill('qa-client');
  await field('Client name').fill('Example client');
  await field('Sector').selectOption('industrial');
  await field('Sector label').fill('Industry');
  const file = page.locator('input[type=file]');
  await file.setInputFiles({ name: 'sample.txt', mimeType: 'text/plain', buffer: Buffer.from('invalid') });
  await page.getByRole('alert').filter({ hasText: 'Select a JPEG' }).waitFor();
  await file.setInputFiles('public/assets/images/field-engineer.webp');
  await btn('Upload public image').waitFor();
  assert.equal(uploads.size, 0);
  assert.ok(await btn('Save entry').isDisabled());
  await btn('Cancel upload').click();
  assert.equal(uploads.size, 0);
  await file.setInputFiles('public/assets/images/field-engineer.webp');
  await btn('Upload public image').click();
  await page.getByText(/Image uploaded/).waitFor();
  assert.equal(uploads.size, 1);
  await btn('Save entry').click();
  await page.getByText('Example client').click();
  assert.equal(tables.site_entries.at(-1).published, false);
  await field('Published on the website').check();
  await btn('Save entry').click();
  await page.getByText('Changes saved.').waitFor();
  assert.equal(tables.site_entries.at(-1).published, true);
  await btn('Projects').click();
  await page.getByText(PROJECTS_LIST[0].projectName, { exact: true }).waitFor();
  await categories.selectOption('railway');
  await page.getByText('No matches.').waitFor();
  await btn('New project').click();
  assert.equal(await field('Project filter').inputValue(), 'railway');
  await btn('Back to projects').click();
  await categories.selectOption(PROJECTS_LIST[0].category);
  await page.getByText(PROJECTS_LIST[0].projectName, { exact: true }).click();
  await field('Project name').fill('Published test project');
  await field('Scope of work').fill('Details will be updated soon.');
  await field('Published on the website').check();
  await btn('Save entry').click();
  await page.getByText('Replace “will be updated soon” before publishing.').waitFor();
  await field('Scope of work').fill('Insulation testing');
  await btn('Browse uploads').click();
  await btn('Choose uploaded image 1').click();
  await field('Image description').fill('Commissioning engineer on site');
  await field('Published on the website').check();
  await btn('Save entry').click();
  await page.getByText('Changes saved.').waitFor();
  await page.getByText(PROJECTS_LIST[1].projectName, { exact: true }).click();
  page.once('dialog', (dialog) => dialog.accept());
  await btn('Delete entry').click();
  await page.getByText('Entry deleted.').waitFor();
  assert.equal(tables.site_entries.filter((r) => r.kind === 'project').length, 1);
  await btn('Services').click();
  await page.getByText(SERVICES_LIST[0].title, { exact: true }).click();
  await btn('Browse uploads').click();
  await btn('Choose uploaded image 1').click();
  await btn('Save changes').click();
  await page.getByText('Listing published.').waitFor();
  assert.equal(tables.services[0].image_url, tables.site_entries.at(-1).image_path);
  await btn('Website library').click();
  await btn('Page banners').click();
  await btn('New banner').click();
  await field('Page').selectOption('projects');
  await field('Heading').fill('Our completed installations');
  await field('Text above heading').fill('Field portfolio');
  await field('Introduction').fill('Recent commissioning work');
  await field('Published on the website').check();
  await btn('Save entry').click();
  await page.getByText('Changes saved.').waitFor();
  await btn('Equipment').click();
  await page.getByText(EQUIPMENT_LIST[0].name, { exact: true }).waitFor();
  await categories.selectOption('protection');
  assert.equal(await page.locator('.staff-cards button').count(), 3);
  await btn('New equipment').click();
  assert.equal(await field('Equipment filter').inputValue(), 'protection');
  await btn('Back to equipment').click();
  await categories.selectOption('');
  await checkLayout('library');
  await page.getByText(EQUIPMENT_LIST[0].name, { exact: true }).click();
  await field('Published on the website').check();
  await checkLayout('equipment-editor');
  await btn('Save entry').click();
  await page.getByText('Changes saved.').waitFor();
  await btn('Industries').click();
  await page.getByText(INDUSTRIES_LIST[0].name, { exact: true }).click();
  await field('Published on the website').check();
  await btn('Save entry').click();
  await page.getByText('Changes saved.').waitFor();
  await btn('Overview').click();
  await page.getByText('IE-Q-TEST000').waitFor({ state: 'hidden' });
  await page.getByText('Profile saved').waitFor();
  await page.getByText('IE-APP-TEST000').waitFor();
  failedInbox = true;
  await btn('Refresh').click();
  await page.getByText(/Some inboxes/).waitFor();
  failedInbox = false;
  noRequests = true;
  await btn('Refresh').click();
  await page.getByText('No new requests').waitFor();
  await checkLayout('empty-overview');
  noRequests = false;
  await btn('Sign out').click();
  await field('Password').waitFor();
  assert.ok(signedOut >= 1);
  access = { sales: false, hr: true, editor: false };
  await signIn();
  await btn('Applications').waitFor();
  assert.equal(await btn('Enquiries').count(), 0);
  assert.equal(await btn('Services').count(), 0);
  assert.equal(await btn('Website library').count(), 0);
  assert.equal(await btn('Publication review').count(), 0);
  assert.equal(await page.getByText('Profile saved').count(), 0);
  await page.getByText('IE-APP-TEST000').waitFor();
  assert.equal(await summary.locator('button').count(), 1);
  const originalLength = records.length;
  for (let i = originalLength; i < 26; i++) records.push({ ...records[0], reference: 'IE-APP-BATCH' + i });
  await btn('Refresh').click();
  await summary.getByText('25+', { exact: true }).waitFor();
  records.length = originalLength;
  await btn('Sign out').click();
  access = { sales: false, hr: false, editor: true };
  await signIn();
  await page.getByText('Publication status').waitFor();
  assert.equal(await summary.count(), 0);
  await btn('Services').click();
  await field('Publication status').waitFor();
  expired = true;
  await btn('Refresh').click();
  await page.getByText(/session ended/).waitFor();
  await page.goto('/');
  await page.getByText('Updated homepage text for testing.').waitFor();
  await page.getByAltText('Example client').evaluate((img) => {
    img.scrollIntoView();
    return img.decode();
  });
  await page.locator('.metric dd').nth(3).waitFor();
  assert.deepEqual(await page.locator('.metric dd').allTextContents(), ['1', '1', '1', '1']);
  await page.goto('/services/' + SERVICES_LIST[0].id);
  await page.getByAltText('Field engineer', { exact: true }).first().evaluate((img) => img.decode());
  await page.goto('/equipment');
  await page.locator('.category-card').click();
  await page.getByText(EQUIPMENT_LIST[0].name, { exact: true }).first().waitFor();
  assert.equal(await page.getByText(EQUIPMENT_LIST[1].name, { exact: true }).count(), 0);
  await page.goto('/industries');
  await page.getByText(INDUSTRIES_LIST[0].name, { exact: true }).first().waitFor();
  offline = true;
  await page.goto('/projects');
  await btn('Try again').waitFor();
  assert.equal(await page.getByText(PROJECTS_LIST[0].projectName, { exact: true }).count(), 0);
  offline = false;
  await btn('Try again').click();
  await page.getByRole('heading', { name: 'Our completed installations' }).waitFor();
  await page.locator('.category-card').click();
  await page.getByText('Published test project').waitFor();
  await page.locator('tbody button').first().click();
  await page.getByAltText('Commissioning engineer on site').evaluate((img) => img.decode());
  assert.deepEqual(errors, []);
  console.log(
    'Staff enrollment, MFA, permissions, expiry, inbox, catalog changes, media, publication, accessibility and layouts passed',
  );
} finally {
  await browser?.close();
  server.httpServer.close();
}
