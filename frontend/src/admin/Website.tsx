import { publicationError } from '../data/publication.js';
import { useCategoryFilter } from './CategoryFilter';
import { usePublicationFilter } from './PublicationFilter';
import { type FormEvent, useEffect, useState } from 'react';
import { ArrowLeft, Plus, RefreshCw, Save, Trash2 } from 'lucide-react';
import { type Entry, imageSource, type Kind } from '../data/entries';
import { defaults } from '../data/site';
import { message, request, save } from './api';
import { ImageField } from './ImageField';

const names = {
  project: ['Projects', 'project', 'Project name'],
  equipment: ['Equipment', 'equipment', 'Equipment name'],
  client: ['Client logos', 'client', 'Client name'],
  industry: ['Industries', 'industry', 'Industry name'],
  banner: ['Page banners', 'banner', 'Heading'],
};
const pages = ['about', 'services', 'industries', 'equipment', 'projects', 'careers', 'contact'];
const choices = {
  category: Object.fromEntries(Object.values(defaults.CATEGORY_INTRO_CONFIG)
    .filter(c => c.id !== 'all').map(c => [c.id, c.tabLabel])),
  sector: {
    'power-oem': 'Power & OEM',
    industrial: 'Industrial',
    'epc-infra': 'EPC & infrastructure',
    'solar-renewable': 'Solar & renewable',
  },
  group: Object.fromEntries(defaults.categories.filter((c) => c.id !== 'all').map((c) => [c.id, c.label])),
};
type Field = [string, string, ('long' | 'list' | 'number' | 'select' | 'text')?, boolean?];
const fields: Record<Kind, Field[]> = {
  project: [
    ['category', 'Project filter', 'select'],
    ['categoryLabel', 'Category label'],
    ['location', 'Location'],
    ['capacity', 'Capacity', 'text', true],
    ['capacityMw', 'Capacity in MW', 'number', true],
    ['voltageLevel', 'Voltage level', 'text', true],
    ['capacityOrVoltage', 'Capacity or voltage shown on card'],
    ['client', 'Client', 'text', true],
    ['associatedCompany', 'Associated company', 'text', true],
    ['scopeOfWork', 'Scope of work', 'long'],
    ['availableDetails', 'Additional details', 'long', true],
  ],
  equipment: [
    ['number', 'Equipment number'],
    ['manufacturer', 'Manufacturer'],
    ['fullForm', 'Full name', 'text', true],
    ['category', 'Category label'],
    ['group', 'Equipment filter', 'select'],
    ['shortPurpose', 'Purpose'],
    ['detailedUsage', 'Usage', 'long'],
    ['applications', 'Applications', 'list'],
    ['supportedTests', 'Supported tests', 'list'],
    ['technicalNotes', 'Technical notes', 'long'],
  ],
  client: [['sector', 'Sector', 'select'], ['sectorLabel', 'Sector label'], [
    'subtitle',
    'Subtitle',
    'text',
    true,
  ]],
  industry: [
    ['number', 'Industry number'],
    ['tagline', 'Tagline'],
    ['description', 'Description', 'long'],
    ['voltageLevels', 'Voltage levels'],
    ['capabilities', 'Capabilities', 'list'],
    ['equipmentTested', 'Equipment tested', 'list'],
    ['featuredProjects', 'Featured projects', 'long', true],
  ],
  banner: [['kicker', 'Text above heading'], ['subtitle', 'Introduction', 'long']],
};
export function EntryForm({ row, token, finish, back }: { back?: string; row: Entry; token: string; finish: (note?: string) => void }) {
  const { kind } = row;
  const [plural, single, title] = names[kind];
  const creating = row.revision === undefined;
  const [image, change] = useState(row.image_path);
  const [pending, setPending] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState('');
  async function commit(body?: object) {
    if (pending || busy) return;
    setBusy(true);
    fail('');
    try {
      await save(token, 'site_entries', row.id, row.revision, body, kind);
      finish(body ? 'Changes saved.' : 'Entry deleted.');
    } catch (e) {
      fail(message(e));
      setBusy(false);
    }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const get = (key: string) => String(form.get(key) ?? '').trim();
    const data: Entry['data'] = { ...row.data };
    if (get('id') === 'all') return fail('Choose another ID. The filter uses “all”.');
    if (!get('title') || (image && kind !== 'client' && kind !== 'banner' && !get('image_alt'))) {
      return fail('Complete all required fields.');
    }
    for (const [key, label, type, optional] of fields[kind]) {
      const v = get(key);
      if (!optional && !v) return fail('Enter a value for ' + label + '.');
      data[key] = type === 'list'
        ? v.split('\n').map((line) => line.trim()).filter(Boolean)
        : type === 'number'
        ? Number(v)
        : v;
    }
    const entry = {
      kind,
      id: get('id'),
      title: get('title'),
      published: form.has('published'),
      display_order: Number(get('display_order')),
      image_path: image,
      image_alt: image ? get('image_alt') : '',
      data,
    };
    const issue = entry.published && publicationError(entry);
    if (issue) return fail(issue);
    void commit(entry);
  }
  return (
    <form className='staff-box staff-editor' onSubmit={submit}>
      <button type='button' className='staff-back' disabled={busy} onClick={() => finish()}>
        <ArrowLeft size={16} />{back || 'Back to ' + plural.toLowerCase()}
      </button>
      <h2>{creating ? 'New ' : 'Edit '}{single}</h2>
      <p>
        {kind === 'banner'
          ? 'Unpublishing restores the original page banner. '
          : 'Leave the entry unpublished to save a draft. '}Optional fields are marked.
      </p>
      <fieldset disabled={busy}>
        {kind === 'banner' && creating
          ? (
            <label>
              Page<select name='id'>{pages.map((p) => <option key={p} value={p}>/{p}</option>)}</select>
            </label>
          )
          : (
            <label>
              Permanent ID<input
                name='id'
                required
                readOnly={!creating}
                defaultValue={row.id}
                pattern='[a-z0-9\-]+'
                maxLength={100}
                title='Use lowercase letters, numbers and hyphens'
              />
            </label>
          )}
        <label>
          Display order<input
            type='number'
            name='display_order'
            min={0}
            max={2147483647}
            required
            defaultValue={row.display_order}
          />
        </label>
        <label className='staff-wide'>
          {title}
          <input name='title' required maxLength={180} defaultValue={row.title} />
        </label>
        {fields[kind].map(([key, label, type, optional]) => {
          const value = row.data[key];
          const props = {
            name: key,
            required: !optional,
            defaultValue: Array.isArray(value) ? value.join('\n') : value ?? '',
          };
          return (
            <label key={key} className={type === 'long' ? 'staff-wide' : ''}>
              {label}
              {optional ? ' (optional)' : ''}
              {type === 'list' ? ' · One per line' : ''}
              {type === 'select'
                ? (
                  <select {...props}>
                    <option value=''>Choose a filter</option>
                    {Object.entries(choices[key as keyof typeof choices]).map(([id, name]) => (
                      <option value={id} key={id}>{name}</option>
                    ))}
                  </select>
                )
                : type === 'long' || type === 'list'
                ? <textarea {...props} rows={4} maxLength={5000} />
                : type === 'number'
                ? <input {...props} type='number' min={0} step='any' />
                : <input {...props} maxLength={500} />}
            </label>
          );
        })}
        <ImageField
          label={kind === 'client' ? 'Client logo' : 'Image'}
          token={token}
          value={image}
          change={change}
          pending={setPending}
          required={kind === 'equipment' || kind === 'industry'}
        />
        {image && kind !== 'banner' && kind !== 'client' && (
          <label className='staff-wide'>
            Image description<input name='image_alt' required maxLength={240} defaultValue={row.image_alt} />
          </label>
        )}
        <label className='staff-wide staff-check'>
          <input type='checkbox' name='published' defaultChecked={row.published} />Published on the website
        </label>
        {error && <p role='alert' className='staff-wide'>{error}</p>}
        <button type='submit' disabled={pending} className='staff-primary'>
          <Save size={17} />
          {busy ? 'Saving…' : 'Save entry'}
        </button>
        {!creating && (
          <button
            type='button'
            disabled={pending}
            className='staff-danger'
            onClick={() => {
              if (
                window.confirm('Delete “' + row.title + '”? Uploaded images will stay in the library.')
              ) void commit();
            }}
          >
            <Trash2 size={17} />Delete entry
          </button>
        )}
      </fieldset>
    </form>
  );
}
function Collection({ kind, token }: { kind: Kind; token: string }) {
  const [rows, setRows] = useState<Entry[]>();
  const [error, fail] = useState('');
  const [notice, setNotice] = useState('');
  const [query, search] = useState('');
  const [editing, edit] = useState<Entry>();
  const [version, reload] = useState(0);
  const key = kind === 'equipment' ? 'group' : kind === 'project' ? 'category' : undefined;
  const labels = key && choices[key];
  const categoryName = (row: Entry) => key && labels?.[String(row.data[key])];
  const searched = rows?.filter(row =>
    [row.title, row.id, categoryName(row), row.data.location, row.data.manufacturer, row.data.supportedTests]
      .join(' ').toLowerCase().includes(query.trim().toLowerCase())
  );
  const category = useCategoryFilter(searched, labels, row => key ? String(row.data[key]) : '');
  const publication = usePublicationFilter(category.filtered);
  const [plural, single] = names[kind];
  useEffect(() => {
    let active = true;
    async function load() {
      const entries: Entry[] = [];
      for (let offset = 0; active; offset += 200) {
        const batch = await request<Entry[]>(
          token,
          'site_entries?kind=eq.' + kind + '&order=display_order.asc,id.asc&limit=200&offset=' + offset,
        );
        entries.push(...batch.filter((row) => row.kind === kind));
        if (batch.length < 200) break;
      }
      if (active) setRows(entries);
    }
    load().catch((e) => {
      if (active) fail(message(e));
    });
    return () => {
      active = false;
    };
  }, [token, kind, version]);
  function refresh(note = '') {
    setNotice(note);
    setRows(undefined);
    fail('');
    reload((v) => v + 1);
  }
  function open(row?: Entry) {
    edit(row);
    setNotice('');
    window.scrollTo(0, 0);
  }
  if (editing) {
    return (
      <EntryForm
        token={token}
        row={editing}
        finish={(note) => {
          open();
          if (note) {
            search('');
            publication.clear();
            category.clear();
            refresh(note);
          }
        }}
      />
    );
  }
  const filtered = category.filtered?.filter(publication.matches);
  return (
    <>
      <div className='staff-tools collection-tools'>
        <input
          type='search'
          aria-label={'Search ' + plural}
          placeholder={'Search ' + plural.toLowerCase()}
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        {category.control}
        {publication.control}
        <button onClick={() => refresh()}>
          <RefreshCw size={16} />Refresh
        </button>
        <button
          className='staff-primary'
          onClick={() =>
            open({
              kind,
              id: '',
              title: '',
              image_path: '',
              image_alt: '',
              data: key && category.selected ? { [key]: category.selected } : {},
              published: false,
              display_order: (rows?.at(-1)?.display_order ?? -1) + 1,
            })}
        >
          <Plus size={17} />New {single}
        </button>
      </div>
      {notice && <p role='status' className='staff-note'>{notice}</p>}
      {error
        ? <p role='alert'>{error}</p>
        : !filtered
        ? <p role='status'>Loading…</p>
        : !filtered.length
        ? <p className='staff-box staff-empty'>{query || rows?.length ? 'No matches.' : 'No entries yet.'}</p>
        : (
          <div className='staff-cards'>
            {filtered.map((row) => (
              <button key={row.id} className='staff-box' onClick={() => open(row)}>
                {imageSource(row.image_path) && (
                  <img
                    className={kind === 'client' ? 'logo' : kind === 'equipment' ? 'instrument' : ''}
                    src={imageSource(row.image_path)}
                    loading='lazy'
                    alt=''
                  />
                )}
                <span className={'staff-badge ' + (row.published ? 'published' : '')}>
                  {row.published ? 'Published' : 'Draft'}
                </span>
                <strong>{row.title}</strong>
                {publication.issues.get(row) && <small className="staff-review">{publication.issues.get(row)}</small>}
                <small>{categoryName(row) && <b>{categoryName(row)} · </b>}{row.id}</small>
              </button>
            ))}
          </div>
        )}
    </>
  );
}
export function Website({ token }: { token: string }) {
  const [kind, select] = useState<Kind>('project');
  return (
    <>
      <div className='staff-tabs' role='group' aria-label='Website sections'>
        {(Object.keys(names) as Kind[]).map((key) => (
          <button
            key={key}
            aria-pressed={key === kind}
            onClick={() => select(key)}
          >
            {names[key][0]}
          </button>
        ))}
      </div>
      <Collection key={kind} kind={kind} token={token} />
    </>
  );
}
