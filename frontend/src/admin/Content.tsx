import { publicationError } from '../data/publication.js';
import { useCategoryFilter } from './CategoryFilter';
import { usePublicationFilter } from './PublicationFilter';
import { type FormEvent, useEffect, useState } from 'react';
import { ArrowLeft, ChevronRight, Plus, RefreshCw, Save, Trash2 } from 'lucide-react';
import { defaults, originalProfile } from '../data/site';
import { message, request, save } from './api';

import { ImageField } from './ImageField';
type Table = 'services' | 'job_openings' | 'company_profile';
export type Row = {
  id: string;
  revision?: number;
  published?: boolean;
  [key: string]: string | number | boolean | string[] | undefined;
};
const labels: Record<string, string> = {
  company: 'Company name',
  tagline: 'Tagline',
  address: 'Office address',
  phone: 'Primary phone',
  alternate: 'Other phones (separate numbers with /)',
  whatsapp: 'WhatsApp number',
  email: 'Enquiry email',
  hr_email: 'HR email',
  other_email: 'Other email',
  maps: 'Google Maps link',
  linkedin: 'LinkedIn company link',
  introduction: 'Homepage introduction',
  title: 'Service title',
  number: 'Service number',
  short_description: 'Summary',
  importance: 'Why it matters',
  detailed_overview: 'Technical overview',
  key_activities: 'Scope of work',
  image_alt: 'Image description',
  position: 'Position',
  location: 'Location',
  experience: 'Experience',
  employment_type: 'Employment type',
  key_responsibilities: 'Responsibilities',
};
const multi = [
  'address',
  'introduction',
  'short_description',
  'importance',
  'detailed_overview',
  'key_activities',
  'key_responsibilities',
];
const list = ['key_activities', 'key_responsibilities'];
const fields = {
  company_profile: Object.keys(originalProfile),
  services: [
    'title',
    'number',
    'short_description',
    'detailed_overview',
    'importance',
    'key_activities',
    'image_alt',
  ],
  job_openings: [
    'position',
    'location',
    'experience',
    'employment_type',
    'short_description',
    'key_responsibilities',
  ],
};
const categories = defaults.FILTER_TABS.filter((item) => item.id !== 'all');
const categoryNames = Object.fromEntries(categories.map(c => [c.id, c.shortLabel]));
declare const __SWITCHGEAR_GROUPS__: string[];
declare const __SERVICE_ICONS__:string[];
const icons=__SERVICE_ICONS__;
const name = (r: Row) => String(r.title || r.position || r.company || '');
type Props = { token: string; table: Table };

function ServiceCategory({ row, groups }: { row: Row; groups: string[] }) {
  const [category, choose] = useState(String(row.category || 'transformer'));
  // Keep unsaved labels with the category they belong to if the editor switches back.
  const [labels, update] = useState<Record<string, string>>(
    row.category_label ? { [category]: String(row.category_label) } : {},
  );
  const switchgear = category === 'switchgear';
  const label = labels[category] ?? (switchgear ? '' : categoryNames[category]);
  return <>
    <label>
      Category<select name="category" value={category} onChange={e => choose(e.target.value)}>
        {categories.map(c => <option key={c.id} value={c.id}>{c.shortLabel}</option>)}
      </select>
    </label>
    <label>
      {switchgear ? 'Switchgear subgroup' : 'Category label'}
      <input name="category_label" required maxLength={140} list={switchgear ? 'switchgear-groups' : undefined}
        placeholder={switchgear ? 'Choose a group or type a new one' : undefined}
        aria-describedby={switchgear ? 'subgroup-help' : undefined}
        value={label} onChange={e => update({ ...labels, [category]: e.target.value })} />
    </label>
    {switchgear && <>
      <datalist id="switchgear-groups">
        {groups.map(group => <option key={group} value={group} />)}
      </datalist>
      <small id="subgroup-help" className="staff-wide">
        Services with the same subgroup appear together. Use Voltage Ratio Test for potential transformers
        and Current Ratio Test for current transformers.
      </small>
    </>}
  </>;
}

export function switchgearGroups(rows: Row[]) {
  return [...new Set([...__SWITCHGEAR_GROUPS__, ...rows
    .filter(r => r.category === 'switchgear' && r.category_label)
    .map(r => String(r.category_label))])];
}

export function Editor({ token, table, row, groups, finish, back }: { back?: string; row: Row; groups: string[]; finish: (result?: string) => void } & Props) {
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);
  const company = table === 'company_profile';
  const service = table === 'services';
  const creating = row.revision === undefined;
  const [image, setImage] = useState(String(row.image_url || ''));
  const [pending, setPending] = useState(false);
  const [error, fail] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirm, ask] = useState(false);
  async function commit(body?: Record<string, unknown>) {
    if (busy) return;
    setBusy(true);
    fail('');
    try {
      await save(token, table, row.id, row.revision, body);
      finish(
        !body
          ? 'Listing deleted.'
          : company
          ? 'Company details saved.'
          : body.published
          ? 'Listing published.'
          : 'Saved as a draft.',
      );
    } catch (e) {
      fail(message(e));
    } finally {
      setBusy(false);
    }
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending || busy) return;
    const form = new FormData(e.currentTarget);
    const body: Record<string, unknown> = {};
    for (const [key, value] of form) {
      const v = String(value).trim();
      if (!v && !['alternate', 'other_email', 'image_url', 'image_alt'].includes(key)) {
        fail('Complete all required fields.');
        return;
      }
      body[key] = list.includes(key) ? v.split('\n').map((s) => s.trim()).filter(Boolean) : v;
    }
    if (company) {
      body.id = 'main';
      if (
        !/^https:\/\/(maps\.app\.goo\.gl\/|www\.google\.com\/maps\/|maps\.google\.com\/)/.test(
          String(body.maps),
        ) ||
        !/^https:\/\/(www\.)?linkedin\.com\/company\//.test(String(body.linkedin))
      ) {
        fail('Use a Google Maps link and a LinkedIn company page, both starting with https://.');
        return;
      }
    } else {
      body.published = form.has('published');
      body.display_order = Number(body.display_order);
      if (service) {
        body.image_url = image;
        if (!image) body.image_alt = '';
        else if (!body.image_alt) {
          fail('Add an image description.');
          return;
        }
      }
    }
    if (company || body.published) {
      const issue = publicationError(body);
      if (issue) return fail(issue);
    }
    void commit(body);
  }
  return (
    <form onSubmit={submit} className='staff-box staff-editor'>
      {(!company || back) && (
        <button className='staff-back' type='button' onClick={() => finish()} disabled={busy}>
          <ArrowLeft size={16} /> {back || 'Back to list'}
        </button>
      )}
      <h2>
        {company
          ? 'Public contact information'
          : creating
          ? (service ? 'New service' : 'New job opening')
          : name(row)}
      </h2>
      {company && creating && <p className="staff-note">These are the default details. Confirm the phone numbers, WhatsApp, email addresses and links before saving.</p>}
      {company && <p>Changes appear on the public site. Mail delivery settings are managed separately.</p>}
      <fieldset disabled={busy || confirm}>
        {!company && (
          <>
            <label>
              Permanent URL ID<input
                name='id'
                defaultValue={row.id}
                readOnly={!creating}
                required
                maxLength={100}
                pattern='[a-z0-9\-]+'
                placeholder='e.g. relay-testing'
              />
            </label>
            <label>
              Display order<input
                name='display_order'
                type='number'
                min={0}
                max={2147483647}
                required
                defaultValue={Number(row.display_order || 0)}
              />
            </label>
          </>
        )}
        {service && (
          <>
            <ServiceCategory row={row} groups={groups} />
            <label>
              Icon<select name='icon_name' defaultValue={String(row.icon_name || 'Transformer')}>
                {icons.map((i) => <option key={i}>{i}</option>)}
              </select>
            </label>
          </>
        )}
        {fields[table].map((key) => {
          const value = row[key];
          const optional = ['alternate', 'other_email'].includes(key) || (key === 'image_alt' && !image);
          const props = {
            name: key,
            required: !optional,
            defaultValue: Array.isArray(value) ? value.join('\n') : String(value || ''),
          };
          return (
            <label key={key} className={multi.includes(key) ? 'staff-wide' : ''}>
              {labels[key]}
              {optional ? ' (optional)' : ''}
              {list.includes(key) || key === 'address' ? ' · One per line' : ''}
              {multi.includes(key)
                ? (
                  <textarea
                    {...props}
                    rows={4}
                    maxLength={key === 'introduction' ? 220 : key === 'address' ? 500 : 6000}
                  />
                )
                : (
                  <input
                    {...props}
                    maxLength={key === 'alternate' ? 64 : ['maps', 'linkedin'].includes(key)
                      ? 500
                      : key === 'position'
                      ? 150
                      : key === 'title'
                      ? 200
                      : 140}
                    type={key.includes('email') ? 'email' : ['maps', 'linkedin'].includes(key) ? 'url' : 'text'}
                  />
                )}
            </label>
          );
        })}
        {service && (
          <ImageField
            token={token}
            name='image_url'
            label='Service image'
            value={image}
            change={setImage}
            pending={setPending}
          />
        )}
        {!company && (
          <label className='staff-check staff-wide'>
            <input type='checkbox' name='published' defaultChecked={row.published} /> Published on the website
          </label>
        )}
        <button disabled={pending} type='submit' className='staff-primary'>
          <Save size={17} />
          {busy ? 'Saving…' : 'Save changes'}
        </button>
        {!company && !creating && (
          <button className='staff-danger' type='button' onClick={() => ask(true)}>
            <Trash2 size={16} />Delete listing
          </button>
        )}
      </fieldset>
      {confirm && (
        <div className='staff-note'>
          <p>Permanently delete “{name(row)}”? Existing requests will retain their original details.</p>
          <button type='button' disabled={busy} onClick={() => ask(false)}>Cancel</button>
          <button type='button' className='staff-danger' disabled={busy} onClick={() => commit()}>
            Confirm deletion
          </button>
        </div>
      )}
      {error && <p role='alert'>{error}</p>}
    </form>
  );
}

export function Content({ token, table }: Props) {
  const company = table === 'company_profile';
  const [rows, setRows] = useState<Row[]>();
  const service = table === 'services';
  const [selected, edit] = useState<Row>();
  const [term, search] = useState('');
  const searched = rows?.filter(r =>
    [name(r), r.id, r.category_label, categoryNames[String(r.category)], r.key_activities]
      .join(' ').toLowerCase().includes(term.trim().toLowerCase())
  );
  const category = useCategoryFilter(searched, service ? categoryNames : undefined, r => String(r.category));
  const publication = usePublicationFilter(category.filtered);
  const [error, fail] = useState('');
  const [notice, announce] = useState('');
  const [version, reload] = useState(0);
  useEffect(() => {
    let active = true;
    setRows(undefined);
    fail('');
    request<Row[]>(token, table + (company ? '?id=eq.main' : '?order=display_order.asc,id.asc'))
      .then((data) => {
        if (active) setRows(data);
      }).catch((e) => {
        if (active) fail(message(e));
      });
    return () => {
      active = false;
    };
  }, [token, table, company, version]);
  function finish(result?: string) {
    window.scrollTo({ top: 0, behavior: 'instant' });
    edit(undefined);
    announce(result || '');
    if (result) {
      search('');
      publication.clear();
      category.clear();
      reload((n) => n + 1);
    }
  }
  const filtered = category.filtered?.filter(publication.matches);
  return (
    <>
      {notice && <p className='staff-note' role='status'>{notice}</p>}
      {error
        ? (
          <p role='alert'>
            {error} <button onClick={() => reload((n) => n + 1)}>Try again</button>
          </p>
        )
        : !rows
        ? <p role='status'>Loading content…</p>
        : company || selected
        ? (
          <Editor
            groups={service ? switchgearGroups(rows) : []}
            row={selected || rows[0] || { id: 'main', ...originalProfile }}
            token={token}
            table={table}
            finish={finish}
          />
        )
        : (
          <>
            <div className='staff-tools collection-tools'>
              <input
                type='search'
                value={term}
                onChange={(e) => search(e.target.value)}
                placeholder={service ? 'Search services, tests or IDs' : 'Search by title or ID'}
                aria-label='Search listings'
              />
              {category.control}
              {publication.control}
              <button onClick={() => reload((n) => n + 1)}>
                <RefreshCw size={16} /> Refresh
              </button>
              <button
                className='staff-primary'
                onClick={() => {
                  announce('');
                  edit({ id: '', display_order: rows.length + 1, category: category.selected });
                }}
              >
                <Plus size={18} />
                {table === 'services' ? 'New service' : 'New job opening'}
              </button>
            </div>
            <div className='staff-box staff-list'>
              {!filtered?.length && <p className='staff-empty'>No matching listings.</p>}
              {filtered?.map((r) => (
                <button
                  key={r.id}
                  onClick={() => {
                    announce('');
                    edit(r);
                  }}
                >
                  <strong>{name(r)}</strong>
                  <span className={'staff-badge ' + (r.published ? 'published' : '')}>
                    {r.published ? 'Published' : 'Draft'}
                  </span>
                  <small>{service && <b>{r.category_label} · </b>}{r.id}</small>
                  <ChevronRight size={16} />
                  {publication.issues.get(r) && <small className="staff-review">{publication.issues.get(r)}</small>}
                </button>
              ))}
            </div>
          </>
        )}
    </>
  );
}
