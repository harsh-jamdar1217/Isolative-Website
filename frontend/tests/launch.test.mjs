import test from 'node:test';
import assert from 'node:assert/strict';
import { checkPublication, readPublicCatalog } from '../scripts/catalog.mjs';
import { readFile } from 'node:fs/promises';
import { publicationError } from '../src/data/publication.js';

const env = {
  VITE_SUPABASE_URL: 'https://example.supabase.co',
  VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_example',
  VITE_STAFF_PORTAL: 'true',
  VITE_MANAGED_CONTENT: 'true',
};
const service = {id: 'testing', title: 'Testing', short_description: 'Description', published: true};
const profile = {id: 'main', company: 'Test company'};
function inspect(rows) {
  return readPublicCatalog(env, {
    inspect: true,
    async get(url, options) {
      assert.equal(url.origin, env.VITE_SUPABASE_URL);
      assert.equal(options.redirect, 'error');
      assert.equal(options.method ?? 'GET', 'GET');
      assert.deepEqual(options.headers, {apikey: env.VITE_SUPABASE_PUBLISHABLE_KEY});
      const table = url.pathname.split('/').pop();
      assert.ok(['services', 'job_openings', 'site_entries', 'company_profile'].includes(table));
      if (table !== 'company_profile') assert.equal(url.searchParams.get('published'), 'eq.true');
      const offset = Number(url.searchParams.get('offset'));
      return Response.json((rows[table] ?? []).slice(offset, offset + 200));
    },
  });
}

test('a hosted launch needs services and contact details, but no open vacancy', async () => {
  const empty = await inspect({});
  assert.throws(() => checkPublication(empty), /approved service[\s\S]*Company details/);
  const result = await inspect({services:[service], company_profile:[profile]});
  checkPublication(result);
  assert.equal(result.counts.jobs, 0);
  assert.equal(result.catalog[0].shortDescription, 'Description');
});

test('detects drafts and unfinished public copy even on subsequent pages', async () => {
  const entries = Array.from({length:201}, (_, index) => ({kind:'project', id:String(index), published:true}));
  entries[200].data = {availableDetails:'Capacity details will be updated soon.'};
  const result = await inspect({
    services:[service, {...service, id:'draft', published:false}], company_profile:[profile], site_entries:entries,
  });
  assert.equal(result.counts.project, 201);
  assert.equal(result.catalog.length, 1);
  assert.throws(() => checkPublication(result), /unpublished[\s\S]*entries\/200/);
});

test('invalid configuration and unavailable catalog fail closed', async () => {
  await assert.rejects(readPublicCatalog({...env,VITE_SUPABASE_URL:'https://example.supabase.co.example.org'}), /Configure/);
  await assert.rejects(readPublicCatalog(env, {get:async () => new Response(null,{status:503})}), /HTTP 503/);
});

test('bundled content has no known placeholder phrases', async () => {
  assert.equal(publicationError(JSON.parse(await readFile('src/data/site.json','utf8'))), '');
});

test('editing notes and unconditional relay guarantees require review', () => {
  for (const text of ['Update imageUrl in companyData.ts', 'Update with the exact unit make/model',
    'Guarantees that protection relays clear system faults at the exact right moment.',
    'to guarantee that protection CTs do not saturate during heavy fault conditions.']) {
    assert.match(publicationError({data: [text]}), /before publishing/);
  }
});

test('review and hosted builds distinguish potential and current transformer ratio tests', async () => {
  const pt = {...service, category:'switchgear', category_label:'Potential transformers (PT)',
    key_activities:['Insulation Resistance Test', 'Current Ratio Test']};
  const result = await inspect({ services:[pt], company_profile:[profile] });
  assert.throws(() => checkPublication(result), /Voltage Ratio Test/);
  const ct = {...pt, category_label:'Current transformers (CT)'};
  assert.equal(publicationError(ct), '');
  assert.equal(publicationError({...pt, key_activities:['Voltage Ratio Test']}), '');
  assert.match(publicationError({...ct, title:'Voltage Ratio Test and Polarity'}), /Current Ratio Test/);
});
