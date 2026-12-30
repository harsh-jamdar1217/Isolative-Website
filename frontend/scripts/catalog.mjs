import { publicationError } from '../src/data/publication.js';

// Use the same public access as a visitor, including for release builds.
export async function readPublicCatalog(env, { inspect = false, get = fetch } = {}) {
  const origin = env.VITE_SUPABASE_URL?.trim().replace(/\/$/, '');
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(origin) || !/^sb_publishable_[\w-]+$/.test(key)) {
    throw new Error('Configure VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY for the hosted catalog.');
  }
  const managed = env.VITE_MANAGED_CONTENT === 'true';
  const staff = env.VITE_STAFF_PORTAL === 'true';
  if (managed && !staff) throw new Error('Managed content requires VITE_STAFF_PORTAL=true.');

  async function read(table, query) {
    const rows = [];
    for (let offset = 0; ; offset += 200) {
      const url = new URL('/rest/v1/' + table, origin);
      url.search = query + '&limit=200&offset=' + offset;
      const result = await get(url, {
        headers: { apikey: key }, redirect: 'error', credentials: 'omit', signal: AbortSignal.timeout(15000),
      });
      if (!result.ok) throw new Error('Cannot read ' + table + ' (HTTP ' + result.status + ').');
      const batch = await result.json();
      if (!Array.isArray(batch)) throw new Error('Invalid response from ' + table);
      rows.push(...batch);
      if (batch.length < 200) return rows;
    }
  }

  const byOrder = 'published=eq.true&order=display_order.asc,id.asc';
  const [services, jobs, entries, profiles] = await Promise.all([
    read('services', byOrder + (inspect ? '' : '&select=id,title,short_description,published')),
    inspect ? read('job_openings', byOrder) : [],
    inspect && managed ? read('site_entries', 'published=eq.true&order=display_order.asc,kind.asc,id.asc') : [],
    inspect && staff ? read('company_profile', 'id=eq.main') : [],
  ]);
  const issues = [];
  const catalog = services.filter(row => row.published === true);
  if (inspect) {
    if (!catalog.length) issues.push('Publish at least one approved service in Services.');
    if (staff && !profiles.length) issues.push('Review and save Company details in the staff portal.');
    for (const [table, rows] of Object.entries({ services, jobs, entries, profiles })) {
      for (const row of rows) {
        if (table !== 'profiles' && row.published !== true) {
          issues.push('Unexpected unpublished record in public ' + table + '. Check access rules.');
          continue;
        }
        const issue = publicationError(row);
        if (issue) issues.push(table + '/' + row.id + ' — ' + issue);
      }
    }
  }
  return {
    catalog: catalog.map(row => ({ ...row, shortDescription: row.short_description })),
    profile: profiles[0],
    counts: {
      services: catalog.length,
      jobs: jobs.filter(row => row.published === true).length,
      ...(managed && Object.fromEntries(['project','industry','equipment','client','banner'].map(kind =>
        [kind, entries.filter(row => row.kind === kind && row.published === true).length]))),
    },
    issues,
  };
}

export function checkPublication(result) {
  if (result.issues.length) throw new Error('Hosted release blocked.\n- ' + result.issues.join('\n- '));
}
