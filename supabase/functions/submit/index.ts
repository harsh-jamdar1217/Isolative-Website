import { createHandler } from './handler.ts';
declare const EdgeRuntime: { waitUntil(task: Promise<unknown>): void };
const get = (key: string) => Deno.env.get(key)?.trim() || '';
const keys = JSON.parse(get('SUPABASE_SECRET_KEYS') || '{}');
Deno.serve(createHandler({
  enabled: get('IE_LIVE_FORMS') === 'true',
  url: get('SUPABASE_URL'),
  key: keys.default || get('SUPABASE_SERVICE_ROLE_KEY'),
  origin: get('IE_SITE_ORIGIN'),
  turnstile: get('IE_TURNSTILE_SECRET'),
  sender: get('IE_FROM'),
  sales: get('IE_SALES'),
  hr: get('IE_HR'),
  resend: get('IE_RESEND_KEY'),
  worker: get('IE_WORKER_KEY'),
}, (task) => EdgeRuntime.waitUntil(task)));
