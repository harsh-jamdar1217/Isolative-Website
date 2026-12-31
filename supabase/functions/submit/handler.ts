type Settings = {
  enabled: boolean;
  url: string;
  key: string;
  origin: string;
  turnstile: string;
  sender: string;
  sales: string;
  hr: string;
  resend: string;
  worker: string;
};
type Job = {
  delivery_id: string;
  lease: string;
  reference: string;
  audience: 'visitor' | 'team';
  team: 'sales' | 'hr';
  kind: 'quote' | 'application' | 'enquiry';
  subject: string;
  visitor_email: string;
};
type Details = {
  listing: string | null;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  message: string | null;
};

const address =
  /^[A-Za-z0-9_+%-]+(?:[.][A-Za-z0-9_+%-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?[.])+[a-z]{2,63}$/i;
const validEmail = (value: string) => value.length <= 254 && address.test(value);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const text = (v: unknown) => typeof v === 'string' ? v.trim() : '';

function validate(data: Record<string, unknown>) {
  const id = text(data.requestId), kind = text(data.kind), name = text(data.fullName);
  const email = text(data.email), phone = text(data.phone), message = text(data.message);
  const catalog = text(data.catalogId), topic = text(data.subject), token = text(data.token);
  if (
    !uuid.test(id) || !['quote', 'application', 'enquiry'].includes(kind) || data.consent !== true ||
    name.length < 2 || name.length > 120 || !validEmail(email) || message.length < 5 ||
    message.length > 4000 || message.includes('\0') || /[\x00-\x1f\x7f]/.test(name + topic) ||
    phone.length > 32 || (phone && (!/^\+?[0-9 ()-]+$/.test(phone) ||
      !/^\d{7,15}$/.test(phone.replace(/\D/g, '')))) ||
    !token || token.length > 2048 ||
    (catalog
      ? (!/^[a-z0-9-]{1,100}$/.test(catalog) || topic)
      : (kind === 'application' || topic.length < 2 || topic.length > 200))
  ) return null;
  return {
    token,
    args: {
      p_request_id: id,
      p_kind: kind,
      p_full_name: name,
      p_email: email,
      p_phone: phone || null,
      p_message: message,
      p_catalog_id: catalog || null,
      p_subject: topic || null,
    },
  };
}

function compose(job: Job, details: Details, env: Settings) {
  const application = job.kind === 'application';
  const type = application ? 'Job application' : job.kind === 'quote' ? 'Quotation request' : 'Enquiry';
  const team = env[job.team];
  const subject = type + ' received • ' + job.reference;
  const signature = '\n\nIsolative Electricals Private Limited';
  if (job.audience === 'team') {
    return {
      from: env.sender,
      to: [team],
      subject,
      reply_to: details.email,
      text: [
        type,
        job.subject,
        job.reference,
        '',
        details.full_name,
        details.email,
        details.phone || '',
        '',
        details.message,
      ].join('\n'),
    };
  }
  const body = application
    ? 'Thank you for applying for ' + details.listing +
      ' at Isolative Electricals. Our recruitment team has received your application.\n\nPlease send your CV to ' +
      env.hr + ' with this reference in the subject line.'
    : 'Thank you for your interest in ' + (details.listing || 'our electrical engineering services') +
      '. Our team has received your ' + type.toLowerCase() + ' and will review the details you shared.';
  return {
    from: env.sender,
    to: [job.visitor_email],
    reply_to: team,
    subject,
    text: body + '\n\nYour reference is ' + job.reference + '. Please include it when replying.' + signature,
  };
}

class RpcError extends Error {}
export function createHandler(env: Settings, defer: (task: Promise<unknown>) => void, send = fetch) {
  async function rpc<T>(name: string, args: object = {}): Promise<T> {
    const headers: Record<string, string> = { apikey: env.key, 'Content-Type': 'application/json' };
    if (!env.key.startsWith('sb_secret_')) headers.Authorization = 'Bearer ' + env.key;
    const res = await send(env.url + '/rest/v1/rpc/' + name, {
      method: 'POST',
      headers,
      body: JSON.stringify(args),
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    });
    const data = await res.json();
    if (!res.ok) throw new RpcError(data.code);
    return data;
  }

  async function drain(limit: number) {
    let accepted = 0;
    for (let i = 0; i < limit; i++) {
      const [job] = await rpc<Job[]>('claim_submission_mail');
      if (!job) break;
      const lease = { p_delivery_id: job.delivery_id, p_lease: job.lease };
      let sent = false;
      try {
        const [details] = await rpc<Details[]>('delivery_context', lease);
        if (!details) continue;
        const result = await send('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: 'Bearer ' + env.resend,
            'Content-Type': 'application/json',
            'Idempotency-Key': 'isolative/' + job.delivery_id,
          },
          body: JSON.stringify(compose(job, details, env)),
          redirect: 'error',
          signal: AbortSignal.timeout(9000),
        });
        sent = result.ok && !!(await result.json()).id;
      } catch { /* Release the lease for a delayed retry without logging personal data. */ }
      const finished = await rpc<boolean>('finish_submission_mail', { ...lease, p_sent: sent });
      if (sent && finished) accepted++;
    }
    return accepted;
  }

  return async function handle(req: Pick<Request, 'url' | 'headers' | 'method' | 'body'>) {
    const headers = new Headers({ 'Cache-Control': 'no-store', 'Vary': 'Origin' });
    const json = (status: number, body: object) => Response.json(body, { status, headers });
    const origin = req.headers.get('origin');
    const worker = new URL(req.url).pathname.endsWith('/drain');
    if (worker) {
      if (origin || env.worker.length < 32 || req.headers.get('x-mail-worker-key') !== env.worker) {
        return json(403, { error: 'forbidden' });
      }
    } else {
      if (!origin || origin !== env.origin || !/^https:\/\//.test(origin)) {
        return json(403, { error: 'forbidden' });
      }
      headers.set('Access-Control-Allow-Origin', origin);
      headers.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
      headers.set('Access-Control-Allow-Headers', 'apikey, content-type');
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    }
    if (req.method !== 'POST') return json(405, { error: 'method' });
    if (
      env.enabled !== true || !env.key || !env.url || !env.resend || ![env.sender, env.hr, env.sales].every(validEmail) ||
      (!worker && (!env.turnstile || env.worker.length < 32))
    ) return json(503, { error: 'unavailable' });
    try {
      if (worker) return json(200, { accepted: await drain(6) });
      if (req.headers.get('content-type')?.split(';')[0] !== 'application/json' || !req.body) {
        return json(415, { error: 'format' });
      }
      const reader = req.body.getReader();
      const decoder = new TextDecoder();
      let size = 0, raw = '';
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 24576) {
          await reader.cancel();
          return json(413, { error: 'size' });
        }
        raw += decoder.decode(value, { stream: true });
      }
      let data;
      try {
        data = JSON.parse(raw + decoder.decode());
      } catch {
        return json(400, { error: 'invalid' });
      }
      const body = data && validate(data);
      if (!body) return json(400, { error: 'invalid' });
      const verification = await send('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        body: new URLSearchParams({ secret: env.turnstile, response: body.token }),
        signal: AbortSignal.timeout(6500),
        redirect: 'error',
      });
      if (!verification.ok) return json(503, { error: 'unavailable' });
      const challenge = await verification.json();
      if (
        challenge.success !== true || challenge.hostname !== new URL(env.origin).hostname ||
        challenge.action !== 'submit'
      ) return json(403, { error: 'challenge' });
      const reference = await rpc<string>('record_submission', body.args);
      if (!reference || !reference.startsWith('IE-')) throw new Error('No reference');
      defer(drain(2).catch(() => console.error('Mail queue pending')));
      return json(200, { reference });
    } catch (error) {
      if (error instanceof RpcError) {
        if (error.message === 'PT429') return json(429, { error: 'limit' });
        if (error.message === '22023') return json(409, { error: 'listing' });
        if (error.message === '23505') return json(409, { error: 'conflict' });
        if (error.message === '23514') return json(400, { error: 'invalid' });
      }
      return json(503, { error: 'unavailable' });
    }
  };
}
