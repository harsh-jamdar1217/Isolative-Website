import { chromium } from 'playwright';
import assert from 'node:assert/strict';

// Exercise an already running staging preview. Never send a form to a provider.
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage({ baseURL: 'http://127.0.0.1:' + (process.env.STAGING_PORT || '3000'), viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(45000);
  const errors = [];
  page.on('pageerror', (err) => {
    errors.push(err.message);
    console.error(err.message);
  });
  await page.route('**/*', (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.hostname === '127.0.0.1') return route.continue();
    if (
      url.hostname.endsWith('.supabase.co') && url.pathname.startsWith('/rest/v1/') && request.method() === 'GET'
    ) return route.fulfill({ json: [], headers: {'access-control-allow-origin': '*'} });
    errors.push(url.origin);
    return route.abort();
  });
  const button = (name) => page.getByRole('button', { name, exact: true });
  async function run(kind) {
    await button('Fill sample details').click();
    const form = page.locator('form.ie-intake');
    await form.getByRole('checkbox').check();
    await form.locator('button[type=submit]').click();
    const receipt = page.locator('.ie-receipt');
    const reference = await receipt.locator('strong').innerText({ timeout: 12000 });
    assert.ok(reference.startsWith('IE-TEST-' + kind + '-'));
    assert.equal(await receipt.locator('details').count(), 2);
    for (const detail of await receipt.locator('details').all()) {
      assert.ok((await detail.textContent()).includes(reference));
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    console.log(kind, 'two preview messages verified');
  }
  await page.goto('/contact');
  await page.getByText('Test session', { exact: true }).waitFor();
  const selector = page.locator('#enquiry-service');
  await selector.selectOption({index:1});
  await button('Send quote request').waitFor();
  await button('General enquiry').click();
  await selector.selectOption({index:2});
  await button('Send enquiry').waitFor();
  await selector.selectOption('');
  await run('ENQ');
  await page.goto('/projects');
  await button('Enquire For Your Project').click();
  assert.equal(await selector.inputValue(), 'Substation Testing & Commissioning');
  await run('Q');
  await page.goto('/');
  await page.locator('.quote-link').click();
  await button('Send quote request').waitFor();
  await page.goto('/services/transformer-tan-delta');
  await page.locator('.service-layout .action').click();
  await run('Q');
  await page.goto('/careers');
  await page.locator('#careers article button').first().click();
  await run('APP');
  await page.goto('/?catalog=published&keep=1#start');
  await page.getByText(/Published catalog/).waitFor();
  assert.equal(new URL(page.url()).search, '?keep=1');
  assert.equal(new URL(page.url()).hash, '#start');
  await page.goto('/services');
  await page.getByText(/No services are currently listed/).waitFor();
  await button('View samples').click();
  await page.getByText(/Sample catalog/).waitFor();
  await page.locator('#services .category-card').first().waitFor();
  await button('View published data').click();
  await page.getByText(/Published catalog/).waitFor();
  await page.goto('/services?catalog=samples&category=switchgear');
  await page.getByText(/Sample catalog/).waitFor();
  assert.equal(new URL(page.url()).search, '?category=switchgear');
  await page.getByText('Potential transformers (PT)', { exact: true }).click();
  await page.getByText('Voltage Ratio Test', { exact: true }).waitFor();
  await page.goto('/services');
  await page.locator('.category-card').first().waitFor();
  assert.equal(await page.locator('.category-card').count(), 8);
  await page.goto('/admin');
  assert.ok(await button('Sign in').isEnabled());
  await page.getByRole('link', { name: 'Forgot password?' }).click();
  await button('Send reset email').waitFor();
  await page.getByRole('link', { name: 'Back to staff sign-in' }).click();
  await button('Sign in').waitFor();
  assert.deepEqual(errors, []);
  console.log('Staff login enabled');
} finally {
  await browser.close();
}
