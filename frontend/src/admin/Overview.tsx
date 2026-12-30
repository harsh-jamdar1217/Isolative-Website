import { useEffect, useState } from 'react';
import { ArrowUpRight, Building2, CalendarDays, ChevronRight, Inbox, RefreshCw } from 'lucide-react';
import { message, request, type Staff } from './api';
import { visibleSections, type Destination } from './sections';

type Summary = { subject: string; reference: string; created_at: string };
type Totals = { published: number; drafts: number };
type State<T> = { data: T; error?: never } | { error: string; data?: never };
type Sections = ReturnType<typeof visibleSections>;

async function publicationTotals(token: string, table: string) {
  let published = 0;
  let total = 0;
  const order = table === 'site_entries' ? 'kind.asc,id.asc' : 'id.asc';
  while (true) {
    const rows = await request<{ published: boolean }[]>(
      token, table + '?select=published&order=' + order + '&limit=200&offset=' + total,
    );
    total += rows.length;
    published += rows.filter(row => row.published).length;
    if (rows.length < 200) return { published, drafts: total - published };
  }
}

export function Overview({ staff, open }: { staff: Staff; open: (destination: Destination) => void }) {
  const { work, content } = visibleSections(staff.access);
  const [queues, setQueues] = useState<Record<string, State<Summary[]>>>({});
  const [counts, setCounts] = useState<Record<string, State<Totals>>>({});
  const [profile, setProfile] = useState<State<boolean>>();
  const [version, refresh] = useState(0);
  const { access, token } = staff;
  useEffect(() => {
    let active = true;
    const sections = visibleSections(access);
    setQueues({});
    setCounts({});
    setProfile(undefined);
    if (access.editor) {
      request<{ id: string }[]>(token, 'company_profile?select=id&id=eq.main&limit=1').then(rows => {
        if (active) setProfile({ data: rows.length > 0 });
      }).catch(e => {
        if (active) setProfile({ error: message(e) });
      });
    }
    for (const { key } of sections.work) {
      // The inbox RPC returns at most 26 rows. Never present that as a total.
      request<Summary[]>(token, 'rpc/staff_inbox?select=reference,subject,created_at', 'POST', {
        p_kind: key, p_status: 'new', p_search: '',
      }).then(rows => {
        if (active) setQueues(q => ({ ...q, [key]: { data: rows } }));
      }).catch(e => {
        if (active) setQueues(q => ({ ...q, [key]: { error: message(e) } }));
      });
    }
    for (const { key, table } of sections.content) {
      publicationTotals(token, table).then(data => {
        if (active) setCounts(c => ({ ...c, [key]: { data } }));
      }).catch(e => {
        if (active) setCounts(c => ({ ...c, [key]: { error: message(e) } }));
      });
    }
    return () => { active = false; };
  }, [access, token, version]);

  const waiting = work.some(item => !queues[item.key]);
  const failed = work.some(item => queues[item.key]?.error);
  const busy = waiting || (access.editor && !profile) || content.some(item => !counts[item.key]);
  const recent = work.flatMap(item =>
    (queues[item.key]?.data ?? []).map(row => ({ ...row, item }))
  ).sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)).slice(0, 5);
  return (
    <>
      <div className="staff-hero">
        <div><CalendarDays size={16} />{new Date().toLocaleDateString('en-IN', {
          weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
        })}</div>
        <h1>Workspace overview</h1>
      </div>
      <div className="summary-title">
        <h2>{work.length ? 'New requests' : 'Website content'}</h2>
        <button disabled={busy} onClick={() => refresh(n => n + 1)}>
          <RefreshCw size={15} />Refresh
        </button>
      </div>
      {work.length > 0 && (
        <div className="summary-counts">
          {work.map(({ key, icon: Icon, name }) => {
            const n = queues[key]?.data?.length;
            return (
              <button key={key} className="staff-box" onClick={() => open({ key, newOnly: true })}>
                <span className={'summary-icon ' + key}><Icon size={23} /></span>
                <span>{name}
                  {queues[key]?.error ? <strong className="summary-unavailable">Unavailable</strong>
                    : <strong>{n === undefined ? '…' : n > 25 ? '25+' : n}</strong>}
                </span>
                <ArrowUpRight size={18} />
              </button>
            );
          })}
        </div>
      )}
      <div className="summary-panels">
        {work.length > 0 && (
          <section className="staff-box">
            <h2>Latest requests</h2>
            {failed && <p role="alert">Some inboxes could not be loaded. Refresh to retry.</p>}
            {waiting ? <p className="staff-empty" role="status">Checking inboxes…</p>
              : recent.length ? recent.map(({ item, subject, created_at, reference }) => (
                <button className="summary-row" key={reference} onClick={() => open({ key: item.key, reference })}>
                  <span className={'summary-icon ' + item.key}><item.icon size={18} /></span>
                  <span><strong>{subject}</strong><small>{reference}</small></span>
                  <time dateTime={created_at}>{new Date(created_at).toLocaleDateString('en-IN', {
                    day: 'numeric', month: 'short',
                  })}</time>
                  <ChevronRight size={16} />
                </button>
              )) : !failed && (
                <div className="staff-empty">
                  <Inbox size={30} />
                  <h3>No new requests</h3>
                  <p>Open an inbox to review earlier submissions.</p>
                </div>
              )}
          </section>
        )}
        {content.length > 0 && (
          <section className="staff-box">
            <h2>{work.length ? 'Website content' : 'Publication status'}</h2>
            <button className="summary-row" onClick={() => open({ key: 'company_profile' })}>
              <span className="summary-icon"><Building2 size={18} /></span>
              <span>
                <strong>Company details</strong>
                <small>{!profile ? 'Loading…' : profile.error ? 'Status unavailable' :
                  profile.data ? 'Profile saved' : 'Review and save the default details'}</small>
              </span>
              <ChevronRight size={16} />
            </button>
            {content.map(item => <CollectionRow key={item.key} item={item} state={counts[item.key]} open={open} />)}
          </section>
        )}
      </div>
    </>
  );
}

function CollectionRow({ item, state, open }: {
  item: Sections['content'][number]; state?: State<Totals>; open: (destination: Destination) => void;
}) {
  const totals = state?.data;
  return (
    <button className="summary-row" onClick={() => open({ key: item.key })}>
      <span className="summary-icon"><item.icon size={18} /></span>
      <span>
        <strong>{item.name}</strong>
        {totals ? <small>{totals.published} published · {totals.drafts} drafts</small>
          : <small>{state?.error ? 'Counts unavailable' : 'Loading…'}</small>}
      </span>
      <ChevronRight size={16} />
    </button>
  );
}
