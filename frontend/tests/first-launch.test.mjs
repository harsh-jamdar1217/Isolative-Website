import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkHostedSettings, checkFirstLaunch } from '../scripts/first-launch.mjs';
import { companyProfile } from '../src/data/profile.js';
import seed from '../src/data/site.json' with { type: 'json' };

const settings = {
  VITE_SITE_URL:'https://site.pages.dev',
  VITE_MANAGED_CONTENT:'true', VITE_STAFF_PORTAL:'true',
  VITE_SUPABASE_URL:'https://sample.supabase.co',
  VITE_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_sample',
  VITE_TEST_FORMS:'false', VITE_LIVE_FORMS:'false',
};
test('first launch requires the hosted catalog and draft emails, even when provider settings exist', () => {
  const first = {firstLaunch:true};
  checkHostedSettings(settings, first);
  const live = {...settings, VITE_LIVE_FORMS:'true', VITE_TURNSTILE_SITE_KEY:'sample'};
  checkHostedSettings(live);
  assert.throws(() => checkHostedSettings(live, first), /email drafts/);
  for (const key of Object.keys(settings).filter(key => !key.endsWith('_FORMS'))) {
    assert.throws(() => checkHostedSettings({...settings,[key]:''}, first), new RegExp(key));
  }
  assert.throws(() => checkHostedSettings({...settings, VITE_TEST_FORMS:'true'}, first), /VITE_TEST_FORMS/);
  assert.throws(() => checkHostedSettings({...settings, VITE_SUPABASE_PUBLISHABLE_KEY:'sb_secret_sample'}, first),
    error => !error.message.includes('sb_secret_sample') && error.message.includes('VITE_SUPABASE_PUBLISHABLE_KEY'));
});

test('first launch compares the approved copy, including test names and inboxes, without printing values', () => {
  const result = {
    catalog:seed.SERVICES_LIST.map(item => Object.fromEntries(Object.entries(item).map(([field, value]) =>
      [field.replace(/[A-Z]/g, c => '_' + c.toLowerCase()), value]))).reverse(),
    profile:companyProfile(seed.SITE_CONFIG),
    counts:{services:37, jobs:0, client:0},
  };
  checkFirstLaunch(result, seed);
  assert.throws(() => checkFirstLaunch({...result, counts:{...result.counts, jobs:1}}, seed), /jobs/);
  assert.throws(() => checkFirstLaunch({...result, catalog:result.catalog.slice(1)}, seed), /37 distinct/);
  result.catalog[0].key_activities = ['Unapproved activity'];
  result.profile.email = 'changed@example.org';
  assert.throws(() => checkFirstLaunch(result, seed), error => /key_activities/.test(error.message) &&
    /email/.test(error.message) && !/Unapproved activity|changed@example/.test(error.message));
});
