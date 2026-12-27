import {rehearsing} from '../data/staging';
declare const __CATALOG__: {url:string; key:string} | null;
export const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim() || '';
export const online = rehearsing || Boolean(__CATALOG__ && siteKey);

type Challenge = {
  render(element: HTMLElement, options: Record<string,unknown>): string;
  remove(widget: string): void;
};
declare global { interface Window { turnstile?: Challenge } }

let challenge: Promise<Challenge> | undefined;
export function loadChallenge() {
  if (!challenge) challenge = new Promise<Challenge>((resolve,reject) => {
    if (window.turnstile) return resolve(window.turnstile);
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    const timer = window.setTimeout(fail,15000);
    function fail() {
      clearTimeout(timer);
      script.remove();
      challenge = undefined;
      reject(new Error('Verification unavailable'));
    }
    script.onerror = fail;
    script.onload = () => {
      clearTimeout(timer);
      if (window.turnstile) resolve(window.turnstile);
      else fail();
    };
    document.head.append(script);
  });
  return challenge;
}

const feedback: Record<string,string> = {
  invalid: 'Check your name, email, phone number and message.',
  limit: 'The hourly submission limit has been reached. Please try again later or email us directly.',
  listing: 'This listing is no longer available. Please refresh the page to see current listings.',
  challenge: 'Verification expired. Please complete the check and try again.',
  conflict: 'This request number has already been used. Please contact us before sending again.',
};
export async function submit(payload: object) {
  const fallback = 'We couldn’t confirm receipt. Retry with the same details or email us directly.';
  try {
    if (!online || !__CATALOG__) throw new Error();
    const res = await fetch(__CATALOG__.url + '/functions/v1/submit', {
      method:'POST', credentials:'omit', redirect:'error', signal:AbortSignal.timeout(20000),
      headers:{'Content-Type':'application/json',apikey:__CATALOG__.key}, body:JSON.stringify(payload),
    });
    const body = await res.json();
    if (res.ok && typeof body.reference === 'string' && /^IE-[A-Z0-9-]+$/.test(body.reference))
      return {reference:body.reference as string};
    return {error:feedback[body.error] || fallback};
  } catch {return {error:fallback};}
}
