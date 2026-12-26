// Build an isolated cloud-mode preview with a dummy public key. Never send a request outside localhost.
import { chromium } from 'playwright';
import { build, preview } from 'vite';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const origin = 'https://catalogtest.supabase.co';
process.env.VITE_SUPABASE_URL = origin;
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_browser_test';
const { SERVICES_LIST, CAREER_OPENINGS } = JSON.parse(await readFile('src/data/site.json', 'utf8'));
function row(item, published) {
  return {published, ...Object.fromEntries(Object.entries(item).map(([k, v]) =>
    [k.replace(/[A-Z]/g, c => '_' + c.toLowerCase()), v]))};
}
const samples = {
  services: [row(SERVICES_LIST[0], false), row({...SERVICES_LIST[1],title:'Published test service'}, true)],
  job_openings: [row(CAREER_OPENINGS[0], false), row({...CAREER_OPENINGS[1],position:'Published test job'}, true)],
};
const config = { build: { outDir: 'node_modules/.catalog-preview' }, logLevel:'error' };
await build(config);
const server = await preview({...config, preview: { host: '127.0.0.1', port: 4398, strictPort: true } });
let browser;
try {
  browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({baseURL:server.resolvedUrls.local[0], reducedMotion:'reduce'});
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  let scenario = 'empty';
  await page.route('**/*', async route => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.hostname === '127.0.0.1') return route.continue();
    if (url.origin !== origin) return route.abort();
    const table = url.pathname.split('/').pop();
    if (req.method() !== 'GET' || req.headers().apikey !== process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
        url.searchParams.get('published') !== 'eq.true' || url.searchParams.get('order') !== 'display_order.asc,id.asc')
      errors.push(url.pathname);
    if (scenario === 'offline') return route.abort();
    await route.fulfill({json: scenario === 'empty' ? [] : samples[table],
      headers:{'access-control-allow-origin':'*'}});
  });
  await page.goto('/careers');
  await page.getByText(/There are no open positions/).waitFor();
  assert.equal(await page.locator('#careers article').count(), 0);
  await page.goto('/services');
  await page.getByText(/No services are currently listed/).waitFor();
  assert.equal(await page.locator('main article').count(), 0);
  scenario = 'offline';
  await page.goto('/careers');
  await page.getByText(/couldn’t load job openings/).waitFor();
  scenario = 'published';
  await page.getByRole('button',{name:'Try again'}).click();
  await page.getByText('Published test job',{exact:true}).waitFor();
  assert.equal(await page.locator('#careers article').count(), 1);
  await page.goto('/services');
  await page.locator('main article').getByText('Published test service').waitFor();
  assert.equal(await page.locator('main article').count(), 1);
  await page.getByRole('link', {name: 'Published test service'}).first().click();
  await page.locator('.service-layout .action').click();
  assert.equal(await page.locator('#enquiry-service').inputValue(), 'Published test service');
  await page.goto('/services/' + samples.services[0].id);
  await page.getByRole('heading', {name:'Page Not Found',exact:false}).waitFor();
  assert.equal(await page.locator('.service-layout').count(), 0);
  assert.deepEqual(errors, []);
  console.log('Cloud mode passed empty, offline, retry, draft filtering and quote preselection tests.');
} finally {
  await browser?.close();
  server.httpServer.close();
}
