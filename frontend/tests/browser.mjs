import { checkMotion } from './motion.mjs';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { readFile } from 'node:fs/promises';

const {SEO: routes, SITE_CONFIG, SERVICES_LIST, PROJECTS_LIST, EQUIPMENT_LIST, CAREER_OPENINGS} = JSON.parse(await readFile('src/data/site.json', 'utf8'));
const server = await preview({ preview: { host: '127.0.0.1', port: 4397, strictPort: true } });
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  const page = await browser.newPage({ baseURL: server.resolvedUrls.local[0], reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
    if (response.status() >= 400) errors.push(response.url());
  });
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.pathname.startsWith('/api/')) {
      errors.push('Unexpected API call: ' + url.pathname);
      return route.abort();
    }
    if (url.hostname !== '127.0.0.1') return route.abort();
    return route.continue();
  });

  routes['/services/' + SERVICES_LIST[0].id] = SERVICES_LIST[0];
  for (const [path, {title}] of Object.entries(routes)) {
    await page.goto(path === '/404' ? '/unknown-page' : path);
    await page.waitForSelector('main h1');
    assert.equal(await page.title(), title + ' | Isolative Electricals');
    assert.equal(await page.locator('h1').count(), 1);
    for (const width of [320, 390, 768, 1024, 1280, 1440]) {
      await page.setViewportSize({width, height: 850});
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), path + ' at ' + width);
    }
    await page.addScriptTag({path:'node_modules/axe-core/axe.min.js'});
    const issues = await page.evaluate(async () => (await axe.run(document, {
      runOnly: {type:'tag', values:['wcag2a','wcag2aa','wcag21aa']},
    })).violations.map(v => [v.id, v.nodes.length, v.nodes[0].target]));
    if (issues.length) errors.push({path, issues});
    console.log(path, issues);
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await page.click('#menu-toggle');
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#menu-toggle').getAttribute('aria-expanded'), 'false');

  // Check controls and category links at a narrow phone width.
  await page.goto('/');
  await page.getByRole('button', { name:'Next slide' }).click();
  assert.match(await page.locator('h1').innerText(), /Protection Testing/);
  await page.getByRole('button', { name:'Show Renewable energy' }).click();
  assert.equal(await page.locator('.feature-panel:not([inert]) .feature-links a').first().getAttribute('href'), '/industries');
  await page.getByRole('button', { name:'Previous slide' }).click();
  assert.match(await page.locator('h1').innerText(), /Protection Testing/);
  await page.locator('.approach summary').first().click();
  assert.equal(await page.locator('.approach details[open]').count(), 1);
  await page.locator('.cap-link').first().click();
  await page.waitForSelector('#services article');
  assert.equal(await page.locator('#services article').count(), SERVICES_LIST.filter(row => row.category === 'transformer').length);
  await page.locator('.directory-back').click();
  await page.locator('.category-card').first().waitFor();
  assert.equal(await page.locator('#services article').count(), 0);
  for (const [path, rows, field, selector] of [
    ['services', SERVICES_LIST, 'category', '.service-row'],
    ['projects', PROJECTS_LIST, 'category', '.project-results tbody tr'],
    ['equipment', EQUIPMENT_LIST, 'group', '.directory-equipment article'],
  ]) {
    await page.goto('/'+path);
    const cards = page.locator('.category-card');
    await cards.first().waitFor();
    const ids = new Set(rows.map(row => row[field]));
    assert.equal(await cards.count(), ids.size);
    assert.equal(await page.locator(selector).count(), 0);
    for (const id of ids) {
      await page.locator('.category-card[href$="?category='+id+'"]').click();
      await page.locator('.directory-back').waitFor();
      assert.equal(await page.locator(selector).count(), rows.filter(row => row[field] === id).length);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), path + '/' + id);
      await page.locator('.directory-back').click();
    }
  }
  const foot = page.locator('footer');
  assert.ok(await foot.evaluate(el => el.clientHeight < 650));
  const toggle = foot.getByRole('button', { name:/Our Services/i });
  await toggle.click();
  await foot.locator('a[href="/services?category=switchgear"]').click();
  await page.waitForURL('**/services?category=switchgear');
  const pt = page.locator('details').filter({hasText:'Potential transformers (PT)'});
  await pt.locator('summary').click();
  await pt.getByText('Voltage Ratio Test',{exact:true}).waitFor();
  assert.doesNotMatch(await pt.innerText(), /Current Ratio Test/i);
  await pt.getByRole('button',{name:'Request quote'}).click();
  await page.locator('#enquiry-service').waitFor();
  assert.match(await page.locator('#enquiry-service').inputValue(), /Voltage Ratio Test/);
  await page.goto('/services?q=Current%20Ratio%20Test');
  await page.locator('.service-row h3').filter({hasText:'Current Transformer (CT)'}).waitFor();
  assert.equal(await page.locator('.service-row h3').filter({hasText:'Potential Transformer (PT)'}).count(),0);
  console.log('Verified categories, mobile widths, CT/PT distinction and PT quotation');
  await page.locator('.quote-link').click();
  await page.waitForSelector('#enquiry-service');
  assert.equal(new URL(page.url()).pathname,'/contact');
  await page.click('#menu-toggle');
  await page.locator('#mobile-navigation a[href="/projects"]').click();
  await page.waitForSelector('#projects');
  assert.equal(await page.locator('#menu-toggle').getAttribute('aria-expanded'),'false');
  for (const path of ['/services', '/equipment', '/careers']) {
    await page.goto(path);
    if (path !== '/careers') await page.locator('.category-card').first().click();
    const trigger = path === '/careers' ? page.locator('#careers button').first() : page.locator('main article button').first();
    await trigger.click();
    await page.waitForSelector('dialog[open]');
    await page.keyboard.press('Escape');
    await page.waitForSelector('dialog', {state:'detached'});
    assert.ok(await trigger.evaluate(button => document.activeElement === button));
  }
  await page.goto('/services?category=transformer');
  await page.locator('main article').first().locator('button').last().click();
  const selector = page.locator('#enquiry-service');
  const quote = page.getByRole('link', {name: 'Open email draft'});
  assert.equal(await selector.inputValue(), SERVICES_LIST[0].title);
  assert.equal(await selector.locator('optgroup').count(), new Set(SERVICES_LIST.map(row => row.category)).size);
  assert.equal(await selector.locator('optgroup option').count(), SERVICES_LIST.length);
  for (const {title} of SERVICES_LIST) {
    await selector.selectOption(title);
    const link = new URL(await quote.getAttribute('href'));
    assert.equal(link.protocol, 'mailto:');
    assert.equal(link.pathname, SITE_CONFIG.contact.emailPrimary);
    assert.equal(link.searchParams.get('subject'), 'Quotation request - ' + title);
    assert.ok(link.searchParams.get('body').includes(title));
  }
  await page.goto('/contact?service=unknown%0D%0ABcc%3Atest%40example.org');
  assert.equal(await selector.inputValue(), '');
  assert.equal(new URL(await quote.getAttribute('href')).searchParams.get('subject'), 'Electrical service enquiry');
  await page.getByLabel('Full name').fill('QA Visitor');
  await page.getByLabel('Project details').fill('Voltage & installation + timing');
  const draft = new URL(await quote.getAttribute('href'));
  assert.ok(draft.searchParams.get('body').includes('Voltage & installation + timing'));
  assert.ok(draft.searchParams.get('body').includes('QA Visitor'));
  assert.equal(draft.searchParams.has('bcc'), false);
  await page.getByRole('button',{name:'General enquiry'}).click();
  const draftPT = SERVICES_LIST.find(row => row.id === 'potential-transformer-testing');
  await selector.selectOption(draftPT.title);
  const enquiry = new URL(await quote.getAttribute('href'));
  assert.equal(enquiry.searchParams.get('subject'), 'Electrical service enquiry - ' + draftPT.title);
  assert.ok(enquiry.searchParams.get('body').includes('Name: QA Visitor'));
  await page.getByRole('button',{name:'Request a quote', exact:true}).click();
  await page.getByLabel('Phone (optional)').fill('+91 98765 43210');
  const prepared = new URL(await quote.getAttribute('href'));
  assert.equal(prepared.searchParams.get('subject'), 'Quotation request - ' + draftPT.title);
  assert.ok(prepared.searchParams.get('body').includes('Phone: +91 98765 43210'));
  assert.ok(prepared.searchParams.get('body').includes('Voltage & installation + timing'));
  const copyDraft = page.getByRole('button',{name:'Copy draft'});
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await copyDraft.click();
  await page.getByText(/Draft copied/).waitFor();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  assert.ok(copied.includes('To: ' + SITE_CONFIG.contact.emailPrimary));
  assert.ok(copied.includes('Subject: ' + prepared.searchParams.get('subject')));
  assert.ok(copied.replaceAll('\r','').endsWith(prepared.searchParams.get('body').replaceAll('\r','')));
  await page.getByLabel('Full name').fill('New visitor');
  assert.equal(await page.getByText(/Draft copied/).count(),0);
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', {value: undefined}));
  await copyDraft.click();
  await page.getByLabel('Email draft',{exact:true}).waitFor();
  assert.match(await page.getByLabel('Email draft',{exact:true}).inputValue(),/New visitor/);
  console.log('Grouped services, request type, clipboard and manual email copy passed');
  await page.goto('/careers');
  await page.locator('#careers button').first().click();
  await page.getByLabel('Relevant experience').fill('Three years of field testing');
  for (const role of CAREER_OPENINGS) {
    await page.locator('#position').selectOption(role.id);
    const link = new URL(await page.getByRole('link', {name:'Apply by email'}).getAttribute('href'));
    assert.equal(link.protocol, 'mailto:');
    assert.equal(link.pathname, SITE_CONFIG.contact.emailHr || SITE_CONFIG.contact.emailPrimary);
    assert.equal(link.searchParams.get('subject'), 'Application for ' + role.position);
    assert.equal(link.searchParams.get('body'), 'Three years of field testing');
  }
  await page.goto('/services');
  const search = page.getByRole('searchbox', {name:'Search services'});
  await search.fill('unknown-service');
  await page.getByText(/No matching services/).waitFor();
  await page.getByRole('button',{name:'Clear filters'}).click();
  await search.fill('tan delta');
  await page.locator('#services article').first().locator('h3 a').click();
  await page.waitForSelector('.service-layout');
  await page.reload();
  await page.waitForSelector('.service-layout');
  assert.equal(await page.locator('main h1').innerText(), SERVICES_LIST[0].title);
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByRole('button', {name:'Copy service link'}).click();
  await page.getByText('Link copied').waitFor();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), page.url());
  await page.locator('.related-tests a').first().click();
  await page.waitForURL('**/services/' + SERVICES_LIST[1].id);
  await page.getByText('Link copied').waitFor({state:'hidden'});
  await page.goto('/services/not-a-service');
  await page.waitForSelector('main h1');
  assert.equal(await page.title(), routes['/404'].title + ' | Isolative Electricals');
  for (const {id, title, keyActivities} of SERVICES_LIST) {
    const path = '/services/'+id;
    const response = await page.goto(path + '/');
    assert.equal(response.status(), 200);
    assert.ok((await response.text()).includes(path+'"'), 'Missing static link for '+path);
    await page.waitForSelector('.service-layout');
    assert.equal(await page.locator('h1').innerText(), title);
    assert.equal(await page.title(), title+' | Isolative Electricals');
    assert.equal(new URL(await page.locator('link[rel="canonical"]').getAttribute('href')).pathname, path);
    assert.deepEqual(await page.locator('.service-layout li').allTextContents(), keyActivities);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), path);
    await page.locator('.service-layout .action').click();
    assert.equal(await selector.inputValue(), title);
  }
  console.log('Verified all service pages, search, direct loads and quote links');
  await page.goto('/admin');
  await page.waitForSelector('main h1');
  assert.equal(await page.title(), 'Staff portal | Isolative Electricals');
  assert.ok(await page.getByRole('button',{name:'Sign in'}).isDisabled());
  assert.equal(await page.locator('meta[name=robots]').getAttribute('content'),'noindex, nofollow');
  console.log('Verified quote and career drafts and disabled staff login');
  // Use a fresh document so the browser has to request the lazy route chunk.
  await page.route('**/assets/ProjectsPage-*.js', route=>route.abort(), {times:1});
  await page.goto('/projects');
  await page.getByText('Page download interrupted').waitFor();
  await page.getByRole('button',{name:'Reload Page'}).click();
  await page.locator('main .page-banner h1').waitFor();
  assert.equal(await page.title(),routes['/projects'].title+' | Isolative Electricals');
  console.log('Verified recovery after a missing page chunk');
  await checkMotion(page);
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  server.httpServer.close();
}
