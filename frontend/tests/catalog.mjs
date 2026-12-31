// Build an isolated cloud-mode preview with a dummy public key. Never send a request outside localhost.
import { chromium } from 'playwright';
import { build, preview } from 'vite';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const origin = 'https://catalogtest.supabase.co';
process.env.VITE_SUPABASE_URL = origin;
process.env.VITE_TURNSTILE_SITE_KEY = 'mock';
process.env.VITE_LIVE_FORMS = 'true';
process.env.VITE_TEST_FORMS = 'false';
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
  page.setDefaultTimeout(20000);
  const posted=[];
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  let scenario = 'empty';
  await page.route('**/*', async route => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.hostname === '127.0.0.1') return route.continue();
    if (url.hostname === 'challenges.cloudflare.com') return route.fulfill({
      contentType:'application/javascript',body:"window.turnstile={render(el,opts){opts.callback('test');return 'widget'},remove(){}}"});
    if (url.origin !== origin) return route.abort();
    if (url.pathname==='/functions/v1/submit') {
      const headers={'access-control-allow-origin':server.resolvedUrls.local[0].replace(/\/$/,''),
        'access-control-allow-methods':'POST, OPTIONS','access-control-allow-headers':'content-type,apikey'};
      if (req.method()==='OPTIONS') return route.fulfill({headers,status:204});
      if (req.method()!=='POST' || req.headers().apikey!==process.env.VITE_SUPABASE_PUBLISHABLE_KEY) errors.push('bad intake request');
      const data=req.postDataJSON();
      posted.push(data);
      if (posted.length===1) return route.fulfill({headers,status:503,json:{error:'unavailable'}});
      return route.fulfill({headers,json:{reference:'IE-'+data.kind.toUpperCase()+'-A1B2C3D4E5F6'}});
    }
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
  await page.locator('.category-card').first().waitFor();
  assert.equal(await page.locator('.category-card').count(), 1);
  await page.locator('.category-card').click();
  await page.locator('main article').getByText('Published test service').waitFor();
  assert.equal(await page.locator('main article').count(), 1);
  await page.getByRole('link', {name: 'Published test service'}).first().click();
  await page.locator('.service-layout .action').click();
  assert.equal(await page.locator('#enquiry-service').inputValue(), 'Published test service');
  const form=page.locator('form.ie-intake');
  async function complete() {
    await form.getByLabel('Full name').fill('Example Visitor');
    await form.getByLabel('Email address').fill('visitor@example.org');
    await form.getByLabel('Phone').fill('+91 98765 43210');
    await form.locator('textarea').fill('Test submission for this listing');
    await form.getByRole('checkbox').check();
    await form.locator('button[type=submit]').click();
  }
  await page.setViewportSize({width:320,height:800});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await form.locator('button[type=submit]').click();
  assert.equal(posted.length,0);
  await complete();
  await page.getByText(/couldn’t confirm receipt/).waitFor();
  assert.equal(await form.getByLabel('Full name').inputValue(),'Example Visitor');
  await form.locator('button[type=submit]').click();
  await page.getByText('IE-QUOTE-A1B2C3D4E5F6').waitFor();
  assert.equal(posted[0].requestId,posted[1].requestId);
  assert.equal(posted[1].catalogId,samples.services[1].id);
  await page.goto('/contact');
  await complete();
  await page.getByText('IE-ENQUIRY-A1B2C3D4E5F6').waitFor();
  assert.equal(posted[2].subject,'General enquiry');
  await page.goto('/careers');
  await page.locator('#careers article button').first().click();
  await complete();
  await page.getByText('IE-APPLICATION-A1B2C3D4E5F6').waitFor();
  assert.equal(posted[3].catalogId,samples.job_openings[1].id);
  assert.ok((await page.locator('.ie-receipt a').getAttribute('href')).includes('IE-APPLICATION-A1B2C3D4E5F6'));
  assert.equal(posted.length,4);
  assert.ok(posted.every(item=>item.consent && item.token==='test'));
  await page.goto('/services/' + samples.services[0].id);
  await page.getByRole('heading', {name:'Page Not Found',exact:false}).waitFor();
  assert.equal(await page.locator('.service-layout').count(), 0);
  assert.deepEqual(errors, []);
  console.log('Cloud mode passed empty, offline, retry, draft filtering, quote preselection and three submission flows.');
} finally {
  await browser?.close();
  server.httpServer.close();
}
