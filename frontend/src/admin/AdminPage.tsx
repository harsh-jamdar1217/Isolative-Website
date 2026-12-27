import { managed } from '../data/entries';
import { Website } from './Website';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  BriefcaseBusiness,
  Building2,
  Eye,
  EyeOff,
  FileText,
  Images,
  Inbox,
  LockKeyhole,
  LogOut,
  Users,
  Workflow,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { checkAccess, enabled, login, logout, message, type Staff } from './api';
import { InboxView } from './Inbox';
import { Content } from './Content';
import './admin.css';

const sections = [
  { key: 'enquiry', name: 'Enquiries', role: 'sales', icon: Inbox },
  { key: 'quote', name: 'Quotations', role: 'sales', icon: FileText },
  { key: 'application', name: 'Applications', role: 'hr', icon: Users },
  { key: 'services', name: 'Services', role: 'editor', icon: Workflow },
  { key: 'job_openings', name: 'Job openings', role: 'editor', icon: BriefcaseBusiness },
  { key: 'website', name: 'Website library', role: 'editor', icon: Images },
  { key: 'company_profile', name: 'Company details', role: 'editor', icon: Building2 },
] as const;

function SignIn({ start, notice }: { start: (s: Staff) => void; notice: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [visible, setVisible] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!enabled || busy) return;
    const data = new FormData(e.currentTarget);
    setBusy(true);
    setError('');
    try {
      start(await login(String(data.get('email')).trim(), String(data.get('password'))));
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className='staff staff-login'>
      <div className='staff-picture' aria-hidden='true' />
      <div className='staff-entry'>
        <a href='/' aria-label='Isolative Electricals home'>
          <BrandLogo className='staff-logo' />
        </a>
        <form onSubmit={submit}>
          <span className='staff-label'>
            <LockKeyhole size={15} /> Staff portal
          </span>
          <h1>Sign in</h1>
          <p>Use the email address assigned to your staff account.</p>
          {!enabled && <p role='status' className='staff-note'>Staff sign-in is disabled in this preview.</p>}
          <fieldset disabled={!enabled || busy}>
            <label>
              Email address<input name='email' type='email' required autoComplete='username' />
            </label>
            <label>
              Password<span className='staff-password'>
                <input
                  name='password'
                  required
                  type={visible ? 'text' : 'password'}
                  autoComplete='current-password'
                />
                <button
                  type='button'
                  aria-label={visible ? 'Hide password' : 'Show password'}
                  onClick={() => setVisible(!visible)}
                >
                  {visible ? <EyeOff /> : <Eye />}
                </button>
              </span>
            </label>
            {(error || notice) && <p role='alert'>{error || notice}</p>}
            <button className='staff-primary' type='submit'>
              {busy ? 'Signing in…' : 'Sign in'}
              <ArrowUpRight size={18} />
            </button>
          </fieldset>
        </form>
        <a href='/'>
          <ArrowLeft size={17} /> Back to website
        </a>
      </div>
    </main>
  );
}

function Dashboard({ staff, end }: { staff: Staff; end: (reason?: string) => void }) {
  const available = sections.filter((item) => staff.access[item.role] && (managed || item.key !== 'website'));
  const [page, select] = useState(available[0]);
  useEffect(() => {
    let active = true;
    let last = Date.now();
    function check() {
      if (Date.now() >= staff.expires || Date.now() - last >= 20 * 60 * 1000) {
        end('Your session ended. Please sign in again.');
        return false;
      }
      return true;
    }
    function touch() {
      if (check()) last = Date.now();
    }
    async function refresh() {
      if (document.hidden || !check()) return;
      try {
        const access = await checkAccess(staff.token);
        if (active && sections.some((s) => access[s.role] !== staff.access[s.role])) {
          end('Permissions changed. Sign in again.');
        }
      } catch {
        if (active) end('Please sign in again to verify your access.');
      }
    }
    const interval = setInterval(check, 10000);
    const expired = () => end('Your session ended. Please sign in again.');
    window.addEventListener('staff-expired', expired);
    window.addEventListener('pagehide', expired);
    document.addEventListener('visibilitychange', refresh);
    document.addEventListener('pointerdown', touch, true);
    document.addEventListener('keydown', touch, true);
    return () => {
      active = false;
      clearInterval(interval);
      window.removeEventListener('staff-expired', expired);
      window.removeEventListener('pagehide', expired);
      document.removeEventListener('visibilitychange', refresh);
      document.removeEventListener('pointerdown', touch, true);
      document.removeEventListener('keydown', touch, true);
    };
  }, [staff, end]);
  return (
    <div className='staff staff-shell'>
      <header>
        <BrandLogo className='staff-logo' />
        <span>Staff portal</span>
        <a href='/' target='_blank' rel='noopener'>
          View website <ArrowUpRight size={16} />
        </a>
        <button onClick={() => end()}>
          <LogOut size={17} /> Sign out
        </button>
      </header>
      <nav aria-label='Dashboard'>
        {available.map((item) => (
          <button
            key={item.key}
            aria-current={item === page ? 'page' : undefined}
            onClick={() => select(item)}
          >
            <item.icon size={19} />
            {item.name}
          </button>
        ))}
        <small>
          Signed in as<br />
          {staff.email}
        </small>
      </nav>
      <main key={page.key}>
        <div className='staff-label'>
          {page.role === 'editor' ? 'Website content' : page.role === 'sales' ? 'Sales inbox' : 'Recruitment'}
        </div>
        <h1>{page.name}</h1>
        {page.key === 'enquiry' || page.key === 'quote' || page.key === 'application'
          ? <InboxView token={staff.token} kind={page.key} />
          : page.key === 'website'
          ? <Website token={staff.token} />
          : <Content token={staff.token} table={page.key} />}
      </main>
    </div>
  );
}

export default function AdminPage() {
  const [staff, setStaff] = useState<Staff>();
  const [notice, setNotice] = useState('');
  const end = useCallback((reason = '') => {
    setStaff(undefined);
    setNotice(reason);
    void logout();
  }, []);
  useEffect(() => {
    document.title = 'Staff portal | Isolative Electricals';
    document.querySelector('meta[name="robots"]')?.setAttribute('content', 'noindex, nofollow');
  }, []);
  return staff ? <Dashboard staff={staff} end={end} /> : <SignIn start={setStaff} notice={notice} />;
}
