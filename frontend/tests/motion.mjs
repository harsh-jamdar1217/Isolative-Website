import assert from 'node:assert/strict';

export async function checkMotion(page) {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 1440, height: 850 });
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
  await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'));
  await page.goto('/');
  const hero = page.locator('.feature');
  const active = hero.locator('.feature-panel:not([inert])');
  const track = page.locator('.client-track');
  await track.waitFor();
  await page.evaluate(() => document.fonts.ready);
  const height = (await hero.boundingBox()).height;
  const images = await hero.locator('img').evaluateAll(nodes => nodes.map(node => node.src));
  assert.equal(new Set(images).size, 3);
  for (const [i, title] of ['Electrical Testing', 'Protection Testing', 'Solar Plants', 'Electrical Testing'].entries()) {
    if (i) await page.clock.fastForward(1);
    await active.locator('h1').filter({ hasText: title }).waitFor();
    assert.equal(await active.locator('img').evaluate(node => node.src), images[i % 3]);
    assert.equal((await hero.boundingBox()).height, height);
    if (i) assert.equal(await active.evaluate(node => getComputedStyle(node).animationName), 'slide-in');
    await page.clock.fastForward(2999);
    assert.ok((await active.innerText()).includes(title));
  }
  assert.equal(await hero.locator('.arrows button').count(), 2);
  assert.equal(await page.locator('#clients button').count(), 2);
  assert.equal(await page.getByRole('button', {name:/pause|resume/i}).count(), 0);
  const logos = track.locator('ul:first-child img');
  const cards = await track.locator('ul:first-child li').count();
  assert.ok(cards > 5);
  assert.equal(await logos.count(), cards);
  const urls = await logos.evaluateAll(nodes => Promise.all(nodes.map(async img => {
    img.loading = 'eager';
    await img.decode();
    return img.alt && img.naturalWidth && img.src;
  })));
  assert.ok(urls.every(Boolean));
  assert.equal(new Set(urls).size, cards);
  await active.locator('a').first().focus();
  await page.clock.fastForward(6000);
  assert.match(await active.innerText(), /Electrical Testing/);

  // Web Animations use the document timeline independently of the JS timer clock.
  const state = () => track.evaluate(node => {
    const motion = node.getAnimations()[0];
    return { time: motion.currentTime, state: motion.playState, x: node.getBoundingClientRect().left };
  });
  await page.locator('#clients').evaluate(node => node.scrollIntoView({block:'center', behavior:'instant'}));
  await page.mouse.move(1, 1);
  const start = await state();
  await page.waitForFunction(x => document.querySelector('.client-track').getBoundingClientRect().left < x - 5, start.x);
  await page.locator('#clients h2').hover();
  await track.evaluate(node => node.getAnimations()[0].ready.then(() => true));
  const frozen = await state();
  assert.equal(frozen.state, 'paused');
  await page.locator('.client-viewport').hover();
  await page.waitForTimeout(250);
  assert.deepEqual(await state(), frozen);
  await page.mouse.move(1, 1);
  await page.waitForFunction(t => document.querySelector('.client-track').getAnimations()[0].currentTime > t + 100, frozen.time);
  const resumed = await state();
  assert.ok(resumed.x < frozen.x && resumed.time - frozen.time < 1500);
  await page.emulateMedia({ reducedMotion:'reduce' });
  await page.waitForFunction(() => document.querySelector('.client-track').getAnimations()[0].playState === 'paused');
  assert.equal((await state()).state, 'paused');
  await hero.getByLabel('Next slide').click();
  await page.clock.fastForward(6000);
  assert.match(await active.innerText(), /Protection Testing/);
  assert.equal(await active.evaluate(node => getComputedStyle(node).animationName), 'none');

  for (const width of [320, 390, 768, 1440, 1920, 3840, 6080, 7680]) {
    await page.setViewportSize({width, height:850});
    const bounds = await page.evaluate(() => {
      const rect = selector => document.querySelector(selector).getBoundingClientRect();
      return {
        overflow: document.documentElement.scrollWidth - innerWidth,
        controlsGap: rect('.feature .arrows').left - rect('.steps').right,
        content: rect('.feature-stage').width / innerWidth,
        seam: rect('.client-set + .client-set').left - rect('.client-set').left - rect('.client-track').width,
      };
    });
    assert.equal(bounds.overflow, 0, 'overflow at ' + width);
    assert.ok(bounds.controlsGap >= 0 && bounds.content > 0.65, JSON.stringify({width,bounds}));
    assert.ok(Math.abs(bounds.seam) < 0.1, 'logo loop gap at ' + width);
  }
  console.log('Verified three-second slides, client pause and resume, reduced motion and widths through 7680px');
}
