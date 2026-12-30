// Run against "npm run review". Block remote traffic, even when the shell has staging settings.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const origin = 'http://127.0.0.1:' + (process.env.REVIEW_PORT || '3002');
  const page = await browser.newPage({ baseURL: origin, viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => sessionStorage.setItem('ie-catalog', 'published'));
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin === origin) return route.continue();
    errors.push(url.origin);
    return route.abort();
  });
  for (const [path, count] of [['services', 8], ['projects', 5], ['equipment', 7]]) {
    await page.goto('/' + path);
    await page.getByText(/Sample catalog/).waitFor();
    await page.locator('.category-card').first().waitFor();
    assert.equal(await page.locator('.category-card').count(), count);
    assert.equal(await page.locator('.staging-bar button, .staging-bar a').count(), 0);
    console.log(path, count, 'categories');
  }
  await page.goto('/contact');
  await page.getByRole('button', { name: 'Fill sample details' }).click();
  await page.locator('form.ie-intake').getByRole('checkbox').check();
  await page.locator('form.ie-intake button[type=submit]').click();
  await page.getByText(/No email was sent/).waitFor();
  await page.goto('/admin');
  await page.getByText(/Staff sign-in is disabled/).waitFor();
  assert.deepEqual(errors, []);
  console.log('Local sample review passed without external requests.');
} finally {
  await browser.close();
}
