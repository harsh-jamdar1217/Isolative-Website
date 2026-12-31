// Disposable data for the PC demo only. Never import a network or database client.
import { readFileSync } from 'node:fs';

const site = JSON.parse(readFileSync(new URL('../../src/data/site.json', import.meta.url), 'utf8'));
export const pages = new Set([...Object.keys(site.SEO), '/admin', '/industries-we-serve', '/our-equipment']);
export const access = { editor: true, sales: true, hr: true };
const collections = {
  project: site.PROJECTS_LIST, equipment: site.EQUIPMENT_LIST,
  industry: site.INDUSTRIES_LIST, client: site.CLIENTS_LIST,
};
const sales = { new: ['contacted', 'closed'], contacted: ['quoted', 'closed'], quoted: ['won', 'closed'] };
const hiring = {
  new: ['reviewing', 'rejected', 'withdrawn'], reviewing: ['shortlisted', 'rejected', 'withdrawn'],
  shortlisted: ['interview', 'rejected', 'withdrawn'], interview: ['hired', 'rejected', 'withdrawn'],
};

function listing(item, display_order) {
  const fields = Object.entries(item).map(([k, v]) => [k.replace(/[A-Z]/g, c => '_' + c.toLowerCase()), v]);
  return { ...Object.fromEntries(fields), display_order, published: true, revision: 1 };
}
function entries() {
  return Object.entries(collections).flatMap(([kind, items]) => items.map((item, display_order) => {
    const { id, name, projectName, imageUrl, logoUrl, image, imageAlt, filterCategories, ...data } = item;
    return {
      id, kind, title: name || projectName, image_path: imageUrl || logoUrl || image || '',
      image_alt: imageAlt || '', data, display_order, revision: 1, published: true,
    };
  }));
}

function valid(table, row) {
  const strings = keys => keys.split(' ').every(k => typeof row[k] === 'string');
  if (!strings('id') || !/^[a-z0-9-]{1,100}$/.test(row.id)) return false;
  if (table === 'company_profile') {
    return row.id === 'main' && strings('company tagline address phone alternate whatsapp email hr_email other_email maps linkedin introduction') &&
      /^https:\/\/(maps\.app\.goo\.gl\/|www\.google\.com\/maps\/|maps\.google\.com\/)/.test(row.maps) &&
      /^https:\/\/(www\.)?linkedin\.com\/company\//.test(row.linkedin);
  }
  if (!Number.isInteger(row.display_order) || typeof row.published !== 'boolean') return false;
  if (table === 'site_entries') {
    return strings('kind title image_path image_alt') && (Object.hasOwn(collections, row.kind) || row.kind === 'banner') &&
      row.data && typeof row.data === 'object' && !Array.isArray(row.data);
  }
  const list = table === 'services' ? row.key_activities : row.key_responsibilities;
  if (!Array.isArray(list) || !list.every(s => typeof s === 'string')) return false;
  if (table === 'job_openings') return strings('position location experience employment_type short_description');
  return strings('title number category category_label icon_name short_description detailed_overview importance image_alt image_url') &&
    site.FILTER_TABS.some(tab => tab.id === row.category && tab.id !== 'all');
}

export function createStore() {
  const tables = new Map([
    ['services', site.SERVICES_LIST.map(listing)], ['job_openings', site.CAREER_OPENINGS.map(listing)],
    ['site_entries', entries()], ['company_profile', []],
  ]);
  const inbox = [];
  function add(kind, reference, subject) {
    if (inbox.some(item => item.reference === reference)) return;
    const created_at = new Date().toISOString();
    inbox.unshift({
      kind, reference, subject, full_name: 'Sample Visitor', email: 'sample@example.org', phone: null,
      message: 'Sample submission for testing only.', status: 'new', created_at,
      history: [{ status: 'new', occurred_at: created_at }],
    });
    if (inbox.length > 150) inbox.pop();
  }
  add('enquiry', 'IE-TEST-ENQ-00000001', 'General enquiry');
  add('quote', 'IE-TEST-Q-00000002', site.SERVICES_LIST[0].title);
  add('application', 'IE-TEST-APP-SR-TESTING-ENGINEER-00000003', site.CAREER_OPENINGS[0].position);

  function receipt({ kind, catalogId, reference, topic }, reply) {
    const job = kind === 'application';
    const item = tables.get(job ? 'job_openings' : 'services').find(r => r.id === catalogId && r.published);
    const tag = job && item ? 'APP-' + item.id.toUpperCase() : kind === 'quote' ? 'Q' : kind === 'enquiry' ? 'ENQ' : '';
    if (!tag || (catalogId && !item) || typeof reference !== 'string' ||
        reference.slice(0, -8) !== 'IE-TEST-' + tag + '-' || !/^[A-F0-9]{8}$/.test(reference.slice(-8))) return reply(400);
    // Store only known public titles and fixed sample fields, never arbitrary visitor input.
    const known = ['Substation Testing & Commissioning', 'Multiple / Turnkey Testing & Commissioning',
      'Other Electrical Engineering Requirement'];
    const matched = known.includes(topic) || tables.get('site_entries').some(r => r.published &&
      (r.kind === 'project' ? 'Project Testing: ' + r.title : r.title) === topic);
    const fallback = kind === 'quote' ? 'Custom quotation' : 'General enquiry';
    add(kind, reference, item?.position || item?.title || (matched ? topic : fallback));
    return reply(200);
  }

  function rpc(name, body, reply) {
    if (name === 'staff_access') return reply(200, access);
    if (name === 'staff_inbox') {
      const { p_kind, p_status, p_search, p_before_reference } = body;
      const start = inbox.findIndex(r => r.reference === p_before_reference) + 1;
      const query = String(p_search || '').toLowerCase();
      const rows = inbox.slice(start).filter(r => r.kind === p_kind && (!p_status || r.status === p_status) &&
        [r.reference, r.full_name, r.email, r.subject].some(v => v.toLowerCase().includes(query)));
      return reply(200, rows.slice(0, 26).map(({ history, ...row }) => row));
    }
    const item = inbox.find(r => r.reference === body.p_reference);
    if (!item) return reply(409, { code: 'P0002' });
    if (name === 'inbox_history') return reply(200, item.history);
    if (name !== 'advance_submission') return reply(404);
    const flow = item.kind === 'application' ? hiring : sales;
    if (item.status !== body.p_expected || !flow[item.status]?.includes(body.p_next)) return reply(409, { code: 'P0002' });
    item.status = body.p_next;
    item.history.unshift({ status: item.status, occurred_at: new Date().toISOString() });
    return reply(200);
  }

  function catalog(table, params, method, body, staff, reply) {
    const rows = tables.get(table);
    if (!rows) return reply(404);
    const matches = r => ['id', 'kind', 'revision', 'published'].every(k => !params.has(k) || params.get(k) === 'eq.' + r[k]);
    if (method === 'GET') {
      if (!staff && table !== 'company_profile' && params.get('published') !== 'eq.true') return reply(401);
      const offset = Math.max(0, Number(params.get('offset')) || 0);
      const limit = Math.min(500, Math.max(1, Number(params.get('limit')) || 500));
      return reply(200, rows.filter(matches).sort((a, b) => a.display_order - b.display_order).slice(offset, offset + limit));
    }
    if (!staff) return reply(401);
    if (method === 'POST') {
      if (!valid(table, body) || rows.length >= 500) return reply(400);
      if (rows.some(r => r.id === body.id && (table !== 'site_entries' || r.kind === body.kind))) return reply(409, { code: '23505' });
      const row = { ...body, revision: 1 };
      rows.push(row);
      return reply(201, [row]);
    }
    if (!params.has('id') || !params.has('revision') || (table === 'site_entries' && !params.has('kind'))) return reply(400);
    const index = rows.findIndex(matches);
    if (index < 0) return reply(200, []);
    if (method === 'DELETE' && table !== 'company_profile') return reply(200, rows.splice(index, 1));
    if (method !== 'PATCH') return reply(405);
    const previous = rows[index];
    const row = { ...previous, ...body, revision: previous.revision + 1 };
    if (row.id !== previous.id || row.kind !== previous.kind || !valid(table, row)) return reply(400);
    rows[index] = row;
    return reply(200, [row]);
  }
  return { catalog, receipt, rpc };
}
