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
    ) return route.continue();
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
  await run('ENQ');
  await page.goto('/services/transformer-tan-delta');
  await page.locator('.service-layout .action').click();
  await run('Q');
  await page.goto('/careers');
  await page.locator('#careers article button').first().click();
  await run('APP');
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
