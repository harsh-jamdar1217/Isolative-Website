import { pcDemo, rehearsing } from '../data/staging';
import { PublicationReview } from './PublicationReview';
import { Overview } from './Overview';
import { visibleSections, type Destination } from './sections';
import { Website } from './Website';
import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronRight,
  Eye,
  EyeOff,
  FlaskConical,
  LayoutDashboard,
  KeyRound,
  Mail,
  LogOut,
  Menu,
  ShieldCheck,
  X,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import {
  cancelVerification,
  checkAccess,
  demoLogin,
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

function SignInProgress({ verification = false }: { verification?: boolean }) {
  return (
    <div className="staff-progress">
      <div className="staff-label"><ShieldCheck size={17} /> Staff portal</div>
      <small>Step {verification ? 2 : 1} of 2</small>
      <div aria-hidden="true"><span /><span className={verification ? 'verified-step' : ''} /></div>
    </div>
  );
}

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
      if (pcDemo) {
        const staff = await demoLogin(String(data.get('email')).trim(), String(data.get('password')));
        form.reset();
        start(staff);
        return;
      }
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
              <SignInProgress verification />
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
              {pcDemo ? <strong className="staff-label">Client demo</strong> : <SignInProgress />}
              <h1>Sign in</h1>
              <p>{pcDemo ? 'Enter the temporary password provided for this demo. Use sample data only.' :
                'Use your staff email and password, then verify with your authenticator app.'}</p>
              {!enabled && <p role='status' className='staff-note'>
                Staff sign-in is disabled in this preview.
                {import.meta.env.DEV && import.meta.env.MODE === 'staging' &&
                  ' Check the staff portal and Supabase settings in frontend/.env.staging.local, then restart Vite.'}
              </p>}
              <fieldset disabled={!enabled || busy}>
                <label>
                  Email address
                  <span className="staff-credential">
                    <Mail size={18} />
                    <input name="email" type="email" defaultValue={pcDemo ? "demo@isolative.example" : undefined} required autoComplete="username" />
                  </span>
                </label>
                <label>
                  Password
                  <span className="staff-credential staff-password">
                    <KeyRound size={18} />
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
                {enabled && import.meta.env.DEV && import.meta.env.MODE === 'staging' &&
                  location.hostname === '127.0.0.1' &&
                  <a className="staff-recover" href="/staff-reset.html">Forgot password?</a>}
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
  const { work, website } = visibleSections(staff.access);
  const [destination, select] = useState<Destination>({ key: 'overview' });
  const { key } = destination;
  const menu = useRef<HTMLDialogElement>(null);
  const main = useRef<HTMLElement>(null);
  const page = [...work, ...website].find(item => item.key === key);
  function open(next: Destination) {
    menu.current?.close();
    select(next);
    window.scrollTo({ top: 0, behavior: 'instant' });
    main.current?.focus({ preventScroll: true });
  }
  const navigation = (
    <nav aria-label="Dashboard">
      <button aria-current={key === 'overview' ? 'page' : undefined} onClick={() => open({ key: 'overview' })}>
        <LayoutDashboard size={19} />Overview
      </button>
      {[{ name: 'Inboxes', items: work }, { name: 'Website', items: website }].map(({ name, items }) =>
        items.length > 0 && (
          <div key={name} className="staff-group">
            <span>{name}</span>
            {items.map(item => (
              <button key={item.key} aria-current={item.key === key ? 'page' : undefined}
                onClick={() => open({ key: item.key })}>
                <item.icon size={19} />{item.name}
              </button>
            ))}
          </div>
        )
      )}
      <div className="staff-account">
        <span aria-hidden="true">{staff.email.slice(0, 2).toUpperCase()}</span>
        <div><strong>{staff.email}</strong><small><ShieldCheck size={14} /> {pcDemo ? "Demo session" : "MFA verified"}</small></div>
      </div>
    </nav>
  );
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
        if (active && (access.hr !== staff.access.hr || access.sales !== staff.access.sales || access.editor !== staff.access.editor)) {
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
      <aside className="staff-rail">
        <BrandLogo className="staff-logo" />
        {navigation}
      </aside>
      <div className="staff-body">
        <header>
          <button className="staff-menu" aria-haspopup="dialog" aria-label="Open navigation"
            onClick={() => menu.current?.showModal()}><Menu size={22} /></button>
          <div className="staff-crumb">Staff portal <ChevronRight size={15} /><strong>{page?.name ?? 'Overview'}</strong></div>
          <BrandLogo className="staff-compact-logo" />
          <a href={!pcDemo && rehearsing ? "/?catalog=published" : "/"} target="_blank" rel="noopener" aria-label={!pcDemo && rehearsing ? 'View published site' : 'View website'}>
            <span>{!pcDemo && rehearsing ? 'View published site' : 'View website'}</span> <ArrowUpRight size={17} />
          </a>
          <button onClick={() => end()} aria-label="Sign out"><LogOut size={17} /><span>Sign out</span></button>
        </header>
        <dialog className="staff-drawer" aria-label="Staff navigation" ref={menu}>
          <button aria-label="Close navigation" onClick={() => menu.current?.close()}><X size={20} /></button>
          {navigation}
        </dialog>
        <main ref={main} tabIndex={-1}>
          {page && <h1>{page.name}</h1>}
          {pcDemo && <div className="staff-staging"><FlaskConical size={17}/>
            <span><strong>Client demo</strong> · Published edits appear for everyone on this link.
            Use sample details and images only. Stopping the demo clears all changes.</span>
          </div>}
          {!pcDemo && rehearsing && (
            <div className="staff-staging">
              <FlaskConical size={17} />
              <div>
                <strong>Test mode</strong> · The published site hides drafts. Forms stay in this browser.
                Staff edits save to Supabase and uploads are public.
                <div><a href="/services?catalog=samples" target="_blank" rel="noopener">
                  Preview sample categories <ArrowUpRight size={16} />
                </a></div>
              </div>
            </div>
          )}
          <div key={key + (destination.reference ?? '') + (destination.newOnly ? '-new' : '')}>
            {key === 'overview' ? <Overview staff={staff} open={open} />
              : key === 'enquiry' || key === 'quote' || key === 'application'
              ? <InboxView token={staff.token} kind={key} newOnly={destination.newOnly} reference={destination.reference} />
              : key === 'review' ? staff.access.editor && <PublicationReview token={staff.token} />
              : key === 'website' ? <Website token={staff.token} />
              : <Content token={staff.token} table={key} />}
          </div>
        </main>
      </div>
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
