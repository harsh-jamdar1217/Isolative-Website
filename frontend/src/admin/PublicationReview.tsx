import { useEffect, useState } from 'react';
import { ArrowRight, Building2, Download, ChevronLeft, ChevronRight, ClipboardCheck, RefreshCw, TriangleAlert } from 'lucide-react';
import { imageSource, managed, type Entry } from '../data/entries';
import { publicationError, publicationRequirements } from '../data/publication.js';
import { originalProfile } from '../data/site';
import { message, request } from './api';
import { reviewSheet } from './reviewSheet.js';
import { Editor, switchgearGroups, type Row } from './Content';
import { EntryForm } from './Website';

const labels = {
  services: 'Services', job_openings: 'Job openings', project: 'Projects', equipment: 'Equipment',
  industry: 'Industries', client: 'Client logos', banner: 'Page banners',
};
type Section = keyof typeof labels;
type Item = { source: 'services' | 'job_openings'; row: Row } | { source: 'site_entries'; row: Entry };
type Catalog = Awaited<ReturnType<typeof loadReview>>;
const size = 15;
const back = 'Back to review';

async function loadReview(token: string, signal: AbortSignal) {
  // Only fetch editable content on demand. No inbox records, sessions or drafts are persisted.
  async function all<T>(table: string, order: string) {
    const rows: T[] = [];
    for (;;) {
      signal.throwIfAborted();
      const batch = await request<T[]>(token, table + '?order=' + order + '&limit=200&offset=' + rows.length);
      if (!Array.isArray(batch)) throw new Error('Invalid catalog response');
      rows.push(...batch);
      if (batch.length < 200) return rows;
    }
  }
  const [services, jobs, entries, profiles] = await Promise.all([
    all<Row>('services', 'display_order.asc,id.asc'),
    all<Row>('job_openings', 'display_order.asc,id.asc'),
    managed ? all<Entry>('site_entries', 'kind.asc,display_order.asc,id.asc') : [],
    request<Row[]>(token, 'company_profile?id=eq.main&limit=1'),
  ]);
  const items: Item[] = [
    ...services.map(row => ({ source: 'services' as const, row })),
    ...jobs.map(row => ({ source: 'job_openings' as const, row })),
    ...entries.map(row => ({ source: 'site_entries' as const, row })),
  ];
  const listings = items.map(item => {
    const library = item.source === 'site_entries';
    const section = library ? item.row.kind : item.source;
    const title = String(item.row.title || (!library && item.row.position) || item.row.id);
    const image = imageSource(library ? item.row.image_path : String(item.row.image_url || ''));
    const issue = publicationError(item.row);
    const rank = (issue ? 0 : 2) + (item.row.published ? 0 : 1);
    return { item, section, title, image, issue, rank };
  }).sort((a, b) => a.rank - b.rank);
  const profile = profiles[0];
  const blockers = publicationRequirements(services.some(row => row.published), true, Boolean(profile));
  if (profile && publicationError(profile)) blockers.push('Company details — ' + publicationError(profile));
  const flagged = listings.filter(entry => entry.issue);
  const live = flagged.filter(entry => entry.item.row.published).length;
  return { listings, profile, blockers, live, flagged: flagged.length, groups: switchgearGroups(services) };
}

export function PublicationReview({ token }: { token: string }) {
  const [data, setData] = useState<Catalog>();
  const [error, fail] = useState('');
  const [notice, announce] = useState('');
  const [version, reload] = useState(0);
  const [section, choose] = useState('');
  const [status, filter] = useState('all');
  const [term, search] = useState('');
  const [page, setPage] = useState(0);
  const [selected, edit] = useState<Item | 'profile'>();
  useEffect(() => {
    const controller = new AbortController();
    loadReview(token, controller.signal).then(result => {
      if (!controller.signal.aborted) setData(result);
    }).catch(e => {
      if (!controller.signal.aborted) fail(message(e));
    });
    return () => controller.abort();
  }, [token, version]);

  function refresh(note = '') {
    fail('');
    announce(note);
    setData(undefined);
    reload(n => n + 1);
  }
  function finish(note?: string) {
    edit(undefined);
    if (note) refresh(note);
    window.scrollTo(0, 0);
  }
  function reset(nextSection = '', nextStatus = 'all') {
    choose(nextSection);
    filter(nextStatus);
    search('');
    setPage(0);
  }

  if (error) return <div role="alert">Review unavailable. {error} <button onClick={() => refresh()}>Try again</button></div>;
  if (!data) return <p role="status">Checking website content…</p>;
  if (selected) {
    const props = { token, finish, back };
    if (selected === 'profile') return <Editor {...props} groups={[]} table="company_profile"
      row={data.profile || { id: 'main', ...originalProfile }} />;
    return selected.source === 'site_entries' ? <EntryForm {...props} row={selected.row} />
      : <Editor {...props} table={selected.source} row={selected.row} groups={data.groups} />;
  }
  const { listings, blockers, live, flagged } = data;
  const published = listings.filter(entry => entry.item.row.published).length;
  const query = term.trim().toLowerCase();
  const matches = listings.filter(({ item, title, section: key, issue }) =>
    (!section || key === section) &&
    (status === 'all' || (status === 'flagged' ? issue : item.row.published ? status === 'published' : status === 'draft')) &&
    (!query || [title, item.row.id, issue, labels[key]].join(' ').toLowerCase().includes(query))
  );
  function downloadReview() {
    const csv = reviewSheet(matches.map(({ section, item, title, issue }) => ({
      section, label: labels[section], row: item.row, title, issue,
    })));
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'isolative-review-' + new Date().toISOString().slice(0, 10) + '.csv';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const current = Math.min(page, Math.max(0, Math.ceil(matches.length / size) - 1));
  const start = current * size;
  const count = blockers.length + live;
  const Icon = count ? TriangleAlert : ClipboardCheck;
  const sections: Section[] = managed ? Object.keys(labels) as Section[] : ['services', 'job_openings'];
  return (
    <>
      {notice && <p role="status" className="staff-note">{notice}</p>}
      <section className="review-panel staff-box">
        <div>
          <h2><Icon size={21} />{count ? count + (count === 1 ? ' publication blocker' : ' publication blockers') : 'Catalog checks passed'}</h2>
          {blockers.map(issue => <p key={issue}>{issue}</p>)}
          {live > 0 && <p>{live} published {live === 1 ? 'listing needs' : 'listings need'} a copy review.</p>}
          <p>Confirm technical details, contact numbers and permissions before publishing. Drafts stay private.</p>
        </div>
        <button onClick={() => edit('profile')}><Building2 size={17} />Review company details<ArrowRight size={16} /></button>
      </section>
      <div className="review-stats staff-box" role="group" aria-label="Filter publication review">
        {([['all', 'All listings', listings.length], ['draft', 'Drafts', listings.length - published],
          ['published', 'Published', published], ['flagged', 'Needs review', flagged]] as const).map(([key, label, n]) =>
          <button key={key} aria-pressed={status === key} onClick={() => reset('', key)}>
            <span>{label}</span><strong>{n}</strong>
          </button>
        )}
      </div>
      <div className="staff-tools collection-tools review-tools">
        <input type="search" placeholder="Search by name, ID or flagged text" aria-label="Search review"
          value={term} onChange={e => { search(e.target.value); setPage(0); }} />
        <select aria-label="Review section" value={section} onChange={e => { choose(e.target.value); setPage(0); }}>
          <option value="">All sections</option>
          {sections.map(key => <option value={key} key={key}>{labels[key]}</option>)}
        </select>
        <button disabled={!matches.length} onClick={downloadReview} aria-describedby="review-download-note">
          <Download size={16}/>Download CSV
        </button>
        <button onClick={() => refresh()}><RefreshCw size={16} />Refresh</button>
      </div>
      <p id="review-download-note">The private CSV includes all {matches.length} matching listings across pages.
        Record decisions in the file. Nothing is published.</p>
      <section className="staff-box review-list" aria-label="Website listings">
        <div className="staff-paging">
          <span role="status">{matches.length ? (start + 1) + '–' + Math.min(start + size, matches.length) + ' of ' + matches.length : 'No matching listings'}</span>
          <div>
            <button aria-label="Previous listings" disabled={!current} onClick={() => setPage(current - 1)}><ChevronLeft size={18}/></button>
            <button aria-label="Next listings" disabled={start + size >= matches.length} onClick={() => setPage(current + 1)}><ChevronRight size={18}/></button>
          </div>
        </div>
        {!matches.length && <div className="staff-empty">
          <h2>{!listings.length ? 'No listings yet' : status === 'flagged' && !query && !section ? 'No flagged copy' : 'No matching records'}</h2>
          {listings.length > 0 && <button onClick={() => reset()}>Show all listings</button>}
        </div>}
        {matches.slice(start, start + size).map(({ item, title, image, issue, section: key }) =>
          <button className="summary-row" key={key + '/' + item.row.id} onClick={() => { announce(''); edit(item); window.scrollTo(0, 0); }}>
            {image && <img loading="lazy" src={image} alt="" width="64" height="48" />}
            <span>
              <strong>{title}</strong>
              <small>{labels[key]} · {item.row.id}</small>
              {issue && <small className="review-issue">{issue}</small>}
            </span>
            <span className={'staff-badge' + (item.row.published ? ' published' : '')}>{item.row.published ? 'Published' : 'Draft'}</span>
            <ChevronRight size={17} />
          </button>
        )}
      </section>
    </>
  );
}
