import { rehearsing } from '../data/staging';
import { managed } from '../data/entries';
import { Website } from './Website';
import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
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
import {
  cancelVerification,
  checkAccess,
  enabled,
  login,
  logout,
  message,
  type Staff,
  type Verification,
  verify,
} from './api';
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
  const [pending, setPending] = useState<Verification>();
  const deadline = useRef(0);
  useEffect(() => {
    if (!pending) return;
    const expire = () => {
      deadline.current = 0;
      setPending(undefined);
      setError('Verification expired. Sign in again.');
      void logout();
    };
    const timer = setTimeout(expire, 5 * 60 * 1000);
    window.addEventListener('pagehide', expire);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('pagehide', expire);
    };
  }, [pending]);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!enabled || busy) return;
    const form = e.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setError('');
    try {
      if (!pending) {
        const result = await login(String(data.get('email')).trim(), String(data.get('password')));
        form.reset();
        setVisible(false);
        deadline.current = Date.now() + 5 * 60 * 1000;
        setPending(result);
        return;
      }
      const factorId = String(data.get('factor') || pending.factors[0].id);
      const code = String(data.get('code'));
      (form.elements.namedItem('code') as HTMLInputElement).value = '';
      const session = await verify(factorId, code);
      try {
        const access = await checkAccess(session.token);
        if (Date.now() >= deadline.current) {
          setPending(undefined);
          setError('Verification expired. Sign in again.');
          await logout();
          return;
        }
        start({ email: pending.email, access, ...session });
      } catch (err) {
        setPending(undefined);
        await logout();
        throw err;
      }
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
        {pending
          ? (
            <form onSubmit={submit} key='verify'>
              <span className='staff-label'>
                <LockKeyhole size={15} />Staff portal
              </span>
              <h1>{pending.setup ? 'Set up verification' : 'Verify your sign-in'}</h1>
              {pending.setup
                ? (
                  <div className='staff-setup'>
                    <p>Scan this code with your authenticator app. Keep the setup key private.</p>
                    <img src={pending.setup.qr} alt='Authenticator setup QR code' width='192' height='192' />
                    <details>
                      <summary>Enter a setup key manually</summary>
                      <code>{pending.setup.secret}</code>
                    </details>
                  </div>
                )
                : <p>Enter the six-digit code from your authenticator app.</p>}
              <fieldset disabled={busy}>
                {pending.factors.length > 1 && (
                  <label>
                    Authenticator<select name='factor'>
                      {pending.factors.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
                    </select>
                  </label>
                )}
                <label>
                  Verification code<input
                    required
                    autoFocus
                    name='code'
                    autoComplete='one-time-code'
                    inputMode='numeric'
                    pattern='[0-9]{6}'
                    maxLength={6}
                  />
                </label>
                {error && <p role='alert'>{error}</p>}
                <button className='staff-primary' type='submit'>{busy ? 'Verifying…' : 'Verify code'}</button>
                <button
                  type='button'
                  onClick={async () => {
                    setBusy(true);
                    await cancelVerification(pending);
                    setError('');
                    setPending(undefined);
                    setBusy(false);
                  }}
                >
                  Back to sign in
                </button>
              </fieldset>
            </form>
          )
          : (
            <form onSubmit={submit} key='password'>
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
          )}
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
        {rehearsing && <p className='staff-note'>Staff changes save to Supabase. Uploads are public. Test forms stay in the browser and do not appear in these inboxes.</p>}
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
