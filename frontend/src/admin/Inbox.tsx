import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Clock3, Inbox, Mail, Phone, RefreshCw, Search } from 'lucide-react';
import type { InboxKind } from './sections';
import { message, request } from './api';

type Entry = {
  reference: string;
  subject: string;
  full_name: string;
  email: string;
  phone: string | null;
  message: string;
  status: string;
  created_at: string;
};
type Activity = { status: string; occurred_at: string };
const sales: Record<string, string[]> = {
  new: ['contacted', 'closed'],
  contacted: ['quoted', 'closed'],
  quoted: ['won', 'closed'],
  won: [],
  closed: [],
};
const hr: Record<string, string[]> = {
  new: ['reviewing', 'rejected', 'withdrawn'],
  reviewing: ['shortlisted', 'rejected', 'withdrawn'],
  shortlisted: ['interview', 'rejected', 'withdrawn'],
  interview: ['hired', 'rejected', 'withdrawn'],
  hired: [],
  rejected: [],
  withdrawn: [],
};
const date = (s: string) =>
  new Date(s).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

function RecordDetails(
  { entry, token, options, changed, close }: {
    entry: Entry;
    token: string;
    options: string[];
    changed: (s: string) => void;
    close: () => void;
  },
) {
  const [events, setEvents] = useState<Activity[]>();
  const [failure, fail] = useState('');
  const [next, choose] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    request<Activity[]>(token, 'rpc/inbox_history', 'POST', { p_reference: entry.reference })
      .then((data) => {
        if (active) setEvents(data);
      }).catch((e) => {
        if (active) fail(message(e));
      });
    return () => {
      active = false;
    };
  }, [entry.reference, token]);
  async function update() {
    if (!next || busy) return;
    setBusy(true);
    fail('');
    try {
      await request(token, 'rpc/advance_submission', 'POST', {
        p_reference: entry.reference,
        p_expected: entry.status,
        p_next: next,
      });
      changed(entry.reference + ' moved to ' + next + '.');
    } catch (e) {
      fail(message(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className='staff-box staff-detail'>
      <button className='staff-back' onClick={close}>
        <ArrowLeft size={16} /> Back to list
      </button>
      <div className="staff-detail-line">
        <code>{entry.reference}</code>
        <span className={'staff-badge ' + entry.status}>{entry.status}</span>
      </div>
      <h2>{entry.full_name}</h2>
      <a href={'mailto:' + entry.email + '?subject=' + encodeURIComponent(entry.reference)}>
        <Mail size={16} />
        {entry.email}
      </a>
      {entry.phone && (
        <a href={'tel:' + entry.phone.replace(/[^+0-9]/g, '')}>
          <Phone size={16} />
          {entry.phone}
        </a>
      )}
      <hr />
      <h3>{entry.subject}</h3>
      <p className='staff-copy'>{entry.message}</p>
      <hr />
      <h3>
        <Clock3 size={17} /> Status history
      </h3>
      <ol>
        {events?.map((e) => (
          <li key={e.status}>
            {e.status} <small>{date(e.occurred_at)}</small>
          </li>
        ))}
      </ol>
      {failure && <p role='alert'>{failure}</p>}
      {options.length > 0 && (
        <div className='staff-move'>
          <label>
            Next status<select value={next} onChange={(e) => choose(e.target.value)} disabled={busy}>
              <option value=''>Choose status</option>
              {options.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
          <button className='staff-primary' disabled={!next || busy} onClick={update}>
            {busy ? 'Saving…' : 'Update status'}
          </button>
        </div>
      )}
    </section>
  );
}

export function InboxView({ token, kind, newOnly, reference = '' }: {
  token: string; kind: InboxKind; newOnly?: boolean; reference?: string;
}) {
  const flow = kind === 'application' ? hr : sales;
  const [status, filter] = useState(newOnly ? 'new' : '');
  const [search, setSearch] = useState(reference);
  const [term, find] = useState(reference);
  const [cursors, setCursors] = useState<Pick<Entry, 'reference' | 'created_at'>[]>([]);
  const [rows, setRows] = useState<Entry[]>();
  const [selected, select] = useState(reference);
  const [error, fail] = useState('');
  const [notice, announce] = useState('');
  const [version, refresh] = useState(0);
  const cursor = cursors.at(-1);
  const current = rows?.find((row) => row.reference === selected);
  function reset() {
    setCursors([]);
    select('');
    announce('');
    refresh((n) => n + 1);
  }
  function clearFilters() {
    setSearch('');
    find('');
    filter('');
    reset();
  }
  useEffect(() => {
    let active = true;
    setRows(undefined);
    fail('');
    request<Entry[]>(token, 'rpc/staff_inbox', 'POST', {
      p_kind: kind,
      p_status: status || null,
      p_search: term,
      p_before: cursor?.created_at,
      p_before_reference: cursor?.reference,
    })
      .then((data) => {
        if (active) setRows(data);
      }).catch((e) => {
        if (active) fail(message(e));
      });
    return () => {
      active = false;
    };
  }, [kind, status, term, cursor, token, version]);
  return (
    <>
      <div className='staff-tools'>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            find(search.trim());
            reset();
          }}
        >
          <input
            type='search'
            aria-label='Search inbox'
            placeholder='Name, email, subject or reference'
            maxLength={120}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              if (!e.target.value) {
                find('');
                reset();
              }
            }}
          />
          <button aria-label='Search'>
            <Search size={18} />
          </button>
        </form>
        <select
          aria-label='Filter by status'
          value={status}
          onChange={(e) => {
            filter(e.target.value);
            reset();
          }}
        >
          <option value=''>All statuses</option>
          {Object.keys(flow).map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        {(term || status) && <button onClick={clearFilters}>Clear filters</button>}
        <button onClick={reset}>
          <RefreshCw size={16} />Refresh
        </button>
      </div>
      {notice && <p role='status' className='staff-note'>{notice}</p>}
      {error
        ? <p role='alert'>{error}</p>
        : !rows
        ? <p role='status'>Loading records…</p>
        : !rows.length
        ? (
          <div className="staff-box staff-empty">
            <Inbox size={32} />
            <h2>{term || status ? 'No matching records' : 'Your inbox is empty'}</h2>
            <p>{term || status ? 'Clear the filters to see all records.' : 'New submissions will appear here.'}</p>
          </div>
        )
        : (
          <div className={'staff-grid ' + (current ? 'detail-open' : '')}>
            <div className='staff-box staff-list'>
              {rows.slice(0, 25).map((r) => (
                <button
                  key={r.reference}
                  aria-pressed={selected === r.reference}
                  onClick={() => {
                    select(r.reference);
                    if (innerWidth <= 760) window.scrollTo({ top: 0, behavior: 'instant' });
                  }}
                >
                  <strong>{r.full_name}</strong>
                  <span className={'staff-badge ' + r.status}>{r.status}</span>
                  <span>{r.subject}</span>
                  <small>{date(r.created_at)}</small>
                  <small>{r.reference}</small>
                </button>
              ))}
              <div className='staff-paging'>
                <button
                  aria-label='Previous page'
                  disabled={!cursor}
                  onClick={() => {
                    setCursors((c) => c.slice(0, -1));
                    select('');
                  }}
                >
                  <ArrowLeft size={17} />
                </button>
                Page {cursors.length + 1}
                <button
                  aria-label='Next page'
                  disabled={rows.length <= 25}
                  onClick={() => {
                    setCursors((c) => [...c, { reference: rows[24].reference, created_at: rows[24].created_at }]);
                    select('');
                  }}
                >
                  <ArrowRight size={17} />
                </button>
              </div>
            </div>
            {current
              ? (
                <RecordDetails
                  key={current.reference}
                  token={token}
                  entry={current}
                  options={flow[current.status] || []}
                  close={() => select('')}
                  changed={(s) => {
                    reset();
                    announce(s);
                  }}
                />
              )
              : (
                <div className='staff-box staff-empty staff-hint'>
                  Select a record to view details and update its status.
                </div>
              )}
          </div>
        )}
    </>
  );
}
