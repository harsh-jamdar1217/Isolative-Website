import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { createDemo } from '../scripts/demo/server.mjs';

const { server, password, email } = createDemo();
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const direct = 'http://127.0.0.1:' + server.address().port;
// Model a forwarded port after the visitor has passed the tunnel's sign-in screen.
// A missing tunnel cookie redirects even API requests to an HTML login page.
const errors = [];
const tunnel = createServer((req, res) => {
  if (req.headers.cookie !== 'forwarded=accepted') {
    errors.push('Missing forwarding cookie for ' + req.url.split('?')[0]);
    res.writeHead(302, { Location: '/tunnel-sign-in' });
    return res.end();
  }
  server.emit('request', req, res);
});
tunnel.listen(0, '127.0.0.1');
await once(tunnel, 'listening');
const baseURL = 'http://127.0.0.1:' + tunnel.address().port;
const api = (path, method = 'GET', body, token) => fetch(direct + path, {
  method, body: JSON.stringify(body),
  headers: { 'Content-Type': 'application/json', ...(token ? { 'X-Demo-Session': token } : {}) },
});
let browser;
try {
  for (const path of ['/.env', '/src/data/site.json', '/package.json', '/scripts/demo/server.mjs']) {
    assert.equal((await api(path)).status, 404);
  }
  const services = '/rest/v1/services';
  assert.equal((await api(services)).status, 401);
  assert.equal((await api(services, 'POST', {})).status, 401);
  assert.equal((await api('/rest/v1/rpc/staff_inbox', 'POST', {})).status, 401);
  assert.equal((await api('/demo/login', 'POST', { email, password: 'wrong' })).status, 401);
  const { token } = await (await api('/demo/login', 'POST', { email, password })).json();
  assert.ok(token);
  const [first] = await (await api(services, 'GET', undefined, token)).json();
  const draft = { ...first, id: 'private-service', published: false };
  assert.equal((await api(services, 'POST', draft, token)).status, 201);
  const published = await (await api(services + '?published=eq.true')).json();
  assert.ok(!published.some(r => r.id === draft.id));
  const url = services + '?id=eq.private-service&revision=eq.';
  assert.equal((await (await api(url + 1, 'PATCH', { title: 'Updated draft' }, token)).json()).length, 1);
  assert.deepEqual(await (await api(url + 1, 'DELETE', undefined, token)).json(), []);
  assert.equal((await (await api(url + 2, 'DELETE', undefined, token)).json()).length, 1);
  await api('/demo/logout', 'POST', {}, token);
  assert.equal((await api(services, 'GET', undefined, token)).status, 401);
  console.log('Session, draft, revision and file isolation passed');

  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  const context = await browser.newContext({ baseURL });
  await context.addCookies([{ name: 'forwarded', value: 'accepted', url: baseURL, httpOnly: true }]);
  context.setDefaultTimeout(10000);
  context.on('page', p => {
    p.on('pageerror', e => errors.push(e.message));
    p.on('console', msg => { if (msg.type() === 'error') console.warn(msg.text()); });
  });
  await context.route('**/*', route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== baseURL) {
      errors.push(url.origin);
      return route.abort();
    }
    if (url.pathname === '/demo/receipt') {
      assert.ok(Object.keys(request.postDataJSON()).every(k => ['reference', 'kind', 'catalogId', 'topic'].includes(k)));
    }
    return route.continue();
  });
  const visitor = await context.newPage();
  await visitor.setViewportSize({ width: 390, height: 844 });
  for (const [path, count] of [['/services', 8], ['/projects', 5], ['/equipment', 7]]) {
    await visitor.goto(path);
    await visitor.locator('.category-card').first().waitFor();
    assert.equal(await visitor.locator('.category-card').count(), count, path);
    assert.ok(await visitor.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  }
  await visitor.goto('/industries');
  await visitor.getByText('8 of 8 sectors', { exact: true }).waitFor();
  assert.equal(await visitor.locator('.catalog-section article').count(), 8);
  console.log('Forwarded services, projects, equipment and industries passed');
  async function submit(tag) {
    await visitor.getByRole('button', { name: 'Fill sample details' }).click();
    await visitor.locator('form.ie-intake input[type=checkbox]').check();
    await visitor.locator('form.ie-intake button[type=submit]').click();
    const receipt = visitor.locator('.ie-receipt');
    const ref = await receipt.locator('strong').innerText();
    assert.ok(ref.startsWith('IE-TEST-' + tag + '-'));
    assert.equal(await receipt.locator('details').count(), 2);
    return ref;
  }
  await visitor.goto('/contact');
  const enquiry = await submit('ENQ');
  await visitor.goto('/services/' + first.id);
  await visitor.locator('.service-layout .action').click();
  const quote = await submit('Q');
  await visitor.goto('/careers');
  await visitor.locator('#careers article button').first().click();
  const application = await submit('APP');
  console.log('Three sample form and email preview flows passed');

  const page = await context.newPage();
  const btn = name => page.getByRole('button', { name, exact: true });
  const txt = name => page.getByText(name, { exact: true }).first();
  await page.goto('/admin');
  assert.equal(await page.locator('input[name=email]').inputValue(), email);
  await page.locator('input[name=password]').fill(password);
  await btn('Sign in').click();
  await txt('Workspace overview').waitFor();
  for (const [name, ref] of [['Applications', application], ['Quotations', quote], ['Enquiries', enquiry]]) {
    await btn(name).click();
    await txt(ref).waitFor();
  }
  await txt(enquiry).click();
  await page.getByLabel('Next status').selectOption('contacted');
  await btn('Update status').click();
  await page.getByText(/moved to contacted/).waitFor();
  console.log('Sign-in, reference matching and status change passed');
  await btn('Services').click();
  await txt(first.title).click();
  await page.locator('input[name=title]').fill('Updated transformer service');
  await btn('Save changes').click();
  await txt('Listing published.').waitFor();
  await visitor.goto('/services/' + first.id);
  await visitor.getByText('Updated transformer service', { exact: true }).first().waitFor();
  await btn('Job openings').click();
  await btn('New job opening').click();
  for (const [key, value] of Object.entries({
    id: 'demo-engineer', position: 'Demo engineer', location: 'Satara', experience: '2 years',
    employment_type: 'Full-time', short_description: 'Field engineer', key_responsibilities: 'Work on site',
  })) await page.locator('[name=' + key + ']').fill(value);
  await page.locator('input[name=published]').check();
  await btn('Save changes').click();
  await txt('Listing published.').waitFor();
  await visitor.goto('/careers');
  await visitor.getByText('Demo engineer', { exact: true }).first().waitFor();
  await txt('Demo engineer').click();
  await btn('Delete listing').click();
  await btn('Confirm deletion').click();
  await txt('Listing deleted.').waitFor();
  await btn('Company details').click();
  await page.locator('textarea[name=address]').fill('Test office,\nSample building');
  await page.locator('input[name=alternate]').fill('+1 (202) 555-0100 / +1 202 555 0101');
  await page.locator('textarea[name=introduction]').fill('Sample introduction for the client.');
  await btn('Save changes').click();
  await txt('Company details saved.').waitFor();
  await visitor.goto('/contact');
  await visitor.locator('#contact figcaption').getByText('Test office, Sample building', { exact:true }).waitFor();
  for (const tel of ['+12025550100', '+12025550101']) {
    assert.equal(await visitor.locator(`#contact a[href="tel:${tel}"]`).count(), 1);
  }
  assert.ok(!await visitor.locator('#contact').getByText(/Taj Nandanvan/).count());
  console.log('Published service edit, job posting, deletion and company profile passed');
  await btn('Website library').click();
  await btn('Client logos').click();
  await btn('New client').click();
  await page.getByLabel('Permanent ID').fill('demo-client');
  await page.getByLabel('Client name').fill('Demo Electricals');
  await page.locator('select[name=sector]').selectOption('industrial');
  await page.getByLabel('Sector label').fill('Industry');
  await page.locator('input[type=file]').setInputFiles('public/assets/images/field-engineer.webp');
  await btn('Upload public image').click();
  await page.getByText(/Image uploaded/).waitFor();
  await btn('Save entry').click();
  await txt('Demo Electricals').waitFor();
  await btn('Publication review').click();
  await txt('Catalog checks passed').waitFor();
  await btn('Drafts 1').click();
  await txt('Demo Electricals').click();
  await page.getByLabel('Client name').fill('Reviewed client');
  await btn('Save entry').click();
  await txt('Reviewed client').waitFor();
  const publicEntries = await (await api('/rest/v1/site_entries?published=eq.true')).json();
  assert.ok(!publicEntries.some(row => row.id === 'demo-client'));
  console.log('Saved a draft from publication review without exposing it to visitors');
  const logout = page.waitForResponse(res => res.url() === baseURL + '/demo/logout');
  await btn('Sign out').click();
  assert.equal((await logout).status(), 200);
  await btn('Sign in').waitFor();
  assert.deepEqual(errors, []);
  console.log('Public edit, image upload, draft creation, logout and zero external requests passed');
} finally {
  await browser?.close();
  tunnel.close();
  tunnel.closeAllConnections();
  server.close();
  server.closeAllConnections();
}
