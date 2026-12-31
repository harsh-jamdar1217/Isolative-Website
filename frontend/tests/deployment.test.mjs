import { checkDeploymentOrigin } from '../scripts/output.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { directoryVisible } from '../src/data/publication.js';
import { checkFormSettings } from '../scripts/forms.mjs';

test('only populated managed directories appear in navigation and the sitemap', () => {
  const counts = { industry: 0, project: 1, equipment: 0 };
  assert.equal(directoryVisible('/projects', counts), true);
  assert.equal(directoryVisible('/industries', counts), false);
  assert.equal(directoryVisible('/equipment', counts), false);
  assert.equal(directoryVisible('/services', counts), true);
  assert.equal(directoryVisible('/careers', counts), true);
  assert.equal(directoryVisible('/equipment', {}), true);
  assert.equal(directoryVisible('/equipment', { ...counts, equipment: 1 }), true);
});

test('live submissions require deliberate activation independently of the site key', () => {
  const site = { VITE_SUPABASE_URL: 'https://test.supabase.co' };
  const live = { ...site, VITE_LIVE_FORMS: 'true', VITE_TURNSTILE_SITE_KEY: 'example' };
  checkFormSettings({});
  checkFormSettings({ ...site, VITE_TEST_FORMS: 'true' });
  checkFormSettings(live);
  for (const change of [{ VITE_LIVE_FORMS: undefined }, { VITE_LIVE_FORMS: 'false' },
    { VITE_LIVE_FORMS: 'yes' }, { VITE_TURNSTILE_SITE_KEY: '' }, { VITE_TEST_FORMS: 'true' },
    { VITE_SUPABASE_URL: '' }]) {
    assert.throws(() => checkFormSettings({ ...live, ...change }), /forms/i);
  }
});

test('managed production builds need a public HTTPS domain', () => {
  checkDeploymentOrigin('https://site.pages.dev');
  checkDeploymentOrigin('https://www.company.co.in/');
  for (const domain of ['', 'http://website.in', 'https://127.0.0.1', 'https://localhost',
    'https://release.example', 'https://www.example.org', 'https://company.in/path',
    'https://company.in?preview', 'https://user@company.in']) {
    assert.throws(() => checkDeploymentOrigin(domain), /VITE_SITE_URL/);
  }
});
