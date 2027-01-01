import { isDeepStrictEqual } from 'node:util';
import { companyProfile } from '../src/data/profile.js';
import { checkDeploymentOrigin } from './output.mjs';
import { checkFormSettings } from './forms.mjs';

export function checkHostedSettings(env, { firstLaunch = false, rehearse = false } = {}) {
  const issues = [];
  if (!rehearse) {
    try { checkDeploymentOrigin(env.VITE_SITE_URL); }
    catch (error) { issues.push(error.message); }
  }
  if (!/^https:\/\/[a-z0-9]+\.supabase\.co\/?$/.test(env.VITE_SUPABASE_URL?.trim() || ''))
    issues.push('Configure the hosted project URL in VITE_SUPABASE_URL.');
  if (!/^sb_publishable_[\w-]+$/.test(env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() || ''))
    issues.push('Use a public sb_publishable_ key in VITE_SUPABASE_PUBLISHABLE_KEY.');
  for (const flag of ['VITE_MANAGED_CONTENT', 'VITE_STAFF_PORTAL']) {
    if (env[flag] !== 'true') issues.push('Set ' + flag + '=true.');
  }
  if (env.VITE_TEST_FORMS && env.VITE_TEST_FORMS !== 'false') issues.push('Set VITE_TEST_FORMS=false.');
  if (firstLaunch && (env.VITE_LIVE_FORMS === 'true' || env.VITE_TURNSTILE_SITE_KEY?.trim()))
    issues.push('First launch uses email drafts. Set VITE_LIVE_FORMS=false and remove VITE_TURNSTILE_SITE_KEY.');
  try { checkFormSettings(env); }
  catch (error) { issues.push(error.message); }
  if (issues.length) throw new Error('Hosted settings need attention.\n- ' + issues.join('\n- '));
}

// Only the first launch is limited to the approved profile and service list.
// Later managed releases can include newly approved listings without editing this check.
export function checkFirstLaunch(result, seed) {
  const issues = [];
  const expected = companyProfile(seed.SITE_CONFIG);
  for (const key of Object.keys(expected)) {
    if (result.profile?.[key] !== expected[key]) issues.push('Company profile differs in ' + key + '.');
  }
  const byId = new Map(result.catalog.map(row => [row.id, row]));
  if (seed.SERVICES_LIST.length !== 37 || result.catalog.length !== 37 || byId.size !== 37)
    issues.push('Expected the 37 distinct approved services.');
  for (const item of seed.SERVICES_LIST) {
    const row = byId.get(item.id);
    if (!row) {
      issues.push('Missing approved service ' + item.id + '.');
      continue;
    }
    for (const [field, value] of Object.entries(item)) {
      const column = field.replace(/[A-Z]/g, c => '_' + c.toLowerCase());
      if (!isDeepStrictEqual(row[column], value)) issues.push(item.id + ' differs in ' + column + '.');
    }
  }
  for (const [section, count] of Object.entries(result.counts)) {
    if (section !== 'services' && count !== 0) issues.push('Review public ' + section + ' listings (' + count + ').');
  }
  if (issues.length) throw new Error('First-launch catalog differs from the approved scope.\n- ' + issues.join('\n- '));
  console.log('First-launch catalog verified. Company profile and 37 services match the approved copy.');
}
