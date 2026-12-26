// Generate a UTF-8 SQL file without credentials or a database connection.
import { readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const site = JSON.parse(await readFile(new URL('../frontend/src/data/site.json', import.meta.url), 'utf8'));

function insert(table, items, fields) {
  assert.ok(items.length > 0, 'No rows for ' + table);
  assert.equal(new Set(items.map(row => row.id)).size, items.length, 'Duplicate IDs in ' + table);
  const columns = fields.map(key => key.replace(/[A-Z]/g, c => '_' + c.toLowerCase()));
  const rows = items.map((item, display_order) => {
    assert.deepEqual(Object.keys(item).sort(), [...fields].sort(), 'Check schema for ' + item.id);
    const row = { display_order };
    fields.forEach((key, i) => { row[columns[i]] = item[key]; });
    return row;
  });
  const names = ['display_order', ...columns].join(', ');
  const data = JSON.stringify(rows, null, 2).replaceAll("'", "''");
  return `insert into public.${table} (${names})
select ${names} from jsonb_populate_recordset(null::public.${table}, '${data}'::jsonb)
on conflict (id) do nothing;`;
}

const sql = [
  'begin;',
  'set local standard_conforming_strings = on;',
  insert('services', site.SERVICES_LIST, ['id', 'number', 'title', 'category', 'categoryLabel',
    'iconName', 'shortDescription', 'importance', 'detailedOverview', 'keyActivities', 'imageUrl', 'imageAlt']),
  insert('job_openings', site.CAREER_OPENINGS, ['id', 'position', 'experience', 'location',
    'employmentType', 'shortDescription', 'keyResponsibilities']),
  'commit;',
].join('\n\n');
await writeFile(new URL('./catalog-import.sql', import.meta.url), sql + '\n');
console.log('Created supabase/catalog-import.sql. Existing IDs will be skipped.');
