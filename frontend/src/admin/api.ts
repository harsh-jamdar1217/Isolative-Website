import { apiCredentials, pcDemo } from '../data/staging';
import { AuthClient } from '@supabase/auth-js';

declare const __CATALOG__: { url: string; key: string } | null;
export type Access = { editor: boolean; sales: boolean; hr: boolean };
export type Staff = { email: string; token: string; expires: number; access: Access };
export const enabled = Boolean(__CATALOG__ && import.meta.env.VITE_STAFF_PORTAL === 'true');
const auth = !pcDemo && enabled && __CATALOG__
  ? new AuthClient({
    url: __CATALOG__.url + '/auth/v1',
    headers: { apikey: __CATALOG__.key },
    storageKey: 'ie-staff',
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
    fetch: (url, init) =>
      fetch(url, { ...init, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(15000) }),
  })
  : null;

export class ApiError extends Error {}
export function message(e: unknown) {
  return e instanceof ApiError ? e.message : 'Unable to connect. Check your connection and try again.';
}
export async function request<T>(token: string, path: string, method = 'GET', body?: unknown): Promise<T> {
  if (!__CATALOG__ || !token) throw new ApiError('Sign in to continue.');
  const res = await fetch(__CATALOG__.url + '/rest/v1/' + path, {
    method,
    headers: {
      apikey: __CATALOG__.key,
      ...(pcDemo ? { 'X-Demo-Session': token } : { Authorization: 'Bearer ' + token }),
      'Content-Type': 'application/json',
      ...(!path.startsWith('rpc/') && method !== 'GET' ? { Prefer: 'return=representation' } : {}),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
    cache: 'no-store',
    credentials: apiCredentials,
    redirect: 'error',
  });
  if (res.status === 401) {
    window.dispatchEvent(new Event('staff-expired'));
    throw new ApiError('Your session has expired.');
  }
  if (!res.ok) {
    const { code, message } = await res.json().catch(() => ({})) ?? {};
    if (code === '23514' && String(message).includes('services_category_check')) {
      throw new ApiError('This category is unavailable in this database. Ask the administrator to apply the service category update.');
    }
    if (code === 'P0002') {
      throw new ApiError('This record has changed or is no longer available. Refresh the list.');
    }
    if (code === '23505') throw new ApiError('That ID already exists. Refresh the list or choose a different ID.');
    if (res.status === 403) throw new ApiError('You do not have permission to do that.');
    if (res.status === 404) throw new ApiError('Dashboard setup is incomplete. Contact your administrator.');
    throw new ApiError('The request failed. Check your details and try again.');
  }
  const data = await res.text();
  return JSON.parse(data || 'null');
}
export async function checkAccess(token: string) {
  const access = await request<Access>(token, 'rpc/staff_access', 'POST', {});
  if (
    !access || ![access.editor, access.sales, access.hr].every((x) => typeof x === 'boolean') ||
    !(access.editor || access.sales || access.hr)
  ) throw new ApiError('This account has no staff access.');
  return access;
}
let demoToken = '';
export async function demoLogin(email: string, password: string): Promise<Staff> {
  if (!pcDemo) throw new ApiError('Demo sign-in is disabled.');
  const res = await fetch('/demo/login', {
    method: 'POST', credentials: apiCredentials, redirect: 'error', cache: 'no-store',
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }),
    signal: AbortSignal.timeout(10000),
  });
  if (res.status === 429) throw new ApiError('Please wait one minute before trying again.');
  if (!res.ok) throw new ApiError('Check the demo email and current password from the VS Code terminal.');
  const staff: Staff = await res.json();
  demoToken = staff.token;
  return staff;
}
export async function logout() {
  if (pcDemo && demoToken) {
    const token = demoToken;
    demoToken = '';
    await fetch('/demo/logout', { method: 'POST', credentials: apiCredentials, redirect: 'error',
      keepalive: true, headers: { 'X-Demo-Session': token } }).catch(() => {});
    return;
  }
  await auth?.signOut({ scope: 'local' }).catch(() => {});
}
export type Verification = {
  email: string;
  factors: { id: string; label: string }[];
  setup?: { qr: string; secret: string };
};
export async function login(email: string, password: string): Promise<Verification> {
  if (!auth) throw new ApiError('Staff access is disabled.');
  const { data, error } = await auth.signInWithPassword({ email, password });
  if (error || !data.session) {
    throw new ApiError(
      error?.status === 429
        ? 'Too many attempts. Try again later.'
        : 'Sign-in failed. Check your email and password.',
    );
  }
  try {
    const verified = (data.user.factors || []).filter((f) => f.status === 'verified');
    const factors = verified.filter((f) => f.factor_type === 'totp').map((f, i) => ({
      id: f.id,
      label: f.friendly_name || 'Authenticator ' + (i + 1),
    }));
    if (factors.length) return { email, factors };
    if (verified.length) throw new ApiError('Contact your administrator to configure an authenticator app.');
    const enrollment = await auth.mfa.enroll({ factorType: 'totp', issuer: 'Isolative Electricals' });
    if (enrollment.error) throw new ApiError('Authenticator setup is unavailable. Contact your administrator.');
    const { id, totp } = enrollment.data;
    return { email, factors: [{ id, label: 'Authenticator' }], setup: { qr: totp.qr_code, secret: totp.secret } };
  } catch (e) {
    await logout();
    throw e;
  }
}
export async function cancelVerification(pending: Verification) {
  if (pending.setup) await auth?.mfa.unenroll({ factorId: pending.factors[0].id }).catch(() => {});
  await logout();
}
export async function verify(factorId: string, code: string) {
  if (!auth || !/^\d{6}$/.test(code)) throw new ApiError('Enter the six digits from your authenticator app.');
  const { data, error } = await auth.mfa.challengeAndVerify({ factorId, code });
  if (error || !data?.access_token || !data.expires_in) {
    throw new ApiError(
      error?.status === 429
        ? 'Too many attempts. Try again later.'
        : 'Verification failed. Try a fresh code or sign in again.',
    );
  }
  return { token: data.access_token, expires: Date.now() + data.expires_in * 1000 };
}
export async function save(
  token: string,
  table: string,
  id: string,
  revision: number | undefined,
  body?: object,
  kind?: string,
) {
  const query = revision === undefined ? '' : '?' +
    new URLSearchParams({ id: 'eq.' + id, revision: 'eq.' + revision, ...(kind ? { kind: 'eq.' + kind } : {}) });
  const rows = await request<unknown[]>(
    token,
    table + query,
    revision === undefined ? 'POST' : body ? 'PATCH' : 'DELETE',
    body,
  );
  if (rows?.length !== 1) {
    throw new ApiError('This item changed or access was removed. Refresh before editing again.');
  }
}
