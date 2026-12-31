import assert from 'node:assert/strict';
import test from 'node:test';
import { createHandler } from '../functions/submit/handler.ts';

const env = {
  enabled: true,
  origin: 'https://site.example',
  url: 'https://test.supabase.co',
  key: 'sb_secret_test',
  worker: 'x'.repeat(36),
  resend: 'dummy',
  turnstile: 'dummy',
  hr: 'hr@example.org',
  sales: 'sales@example.org',
  sender: 'website@example.org',
};
const input = {
  requestId: crypto.randomUUID(),
  kind: 'quote',
  fullName: 'Example Visitor',
  email: 'test@example.org',
  message: 'Site test',
  catalogId: 'test-service',
  consent: true,
  token: 'pass',
  phone: '+91 98765 43210',
};
const req = (data, origin = env.origin) =>
  new Request(env.url + '/functions/v1/submit', {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json' },
    body: JSON.stringify(data),
  });
const worker = (key) =>
  new Request(env.url + '/functions/v1/submit/drain', {
    method: 'POST',
    headers: { 'x-mail-worker-key': key },
  });
const json = (data, status = 200) => Response.json(data, { status });

test('fail closed before calling the database', async () => {
  let calls = 0;
  const fake = async () => {
    calls++;
    return json({ success: true, action: 'submit', hostname: 'untrusted.example' });
  };
  const handle = createHandler(env, () => {}, fake);
  for (
    const fields of [
      { email: 'bad' },
      { email: 'x@e.org\nBcc: y@e.org' },
      { phone: '12' },
      { message: '  ' },
      { consent: false },
      { requestId: 'not-a-uuid' },
      { kind: 'application', catalogId: null },
      { kind: 'other' },
      { catalogId: '../invalid' },
      { subject: 'Override' },
      { token: '' },
    ]
  ) {
    assert.equal((await handle(req({ ...input, ...fields }))).status, 400);
  }
  assert.equal((await handle(req({ ...input, message: 'm'.repeat(24577) }))).status, 413);
  assert.equal((await handle(req(input, 'https://other.example'))).status, 403);
  assert.equal((await handle(worker('wrong'))).status, 403);
  assert.equal((await createHandler({ ...env, resend: '' }, () => {}, fake)(req(input))).status, 503);
  assert.equal(calls, 0);
  assert.equal((await handle(req(input))).status, 403);
  assert.equal(calls, 1);
});

for (const kind of ['enquiry', 'quote', 'application']) {
  test(kind + ' queues two different messages and routes staff mail privately', async () => {
    const application = kind === 'application', team = application ? 'hr' : 'sales';
    const reference = application ? 'IE-APP-ENGINEER-123456ABCDEF' : 'IE-Q-123456ABCDEF';
    const jobs = ['visitor', 'team'].map((audience) => ({
      delivery_id: audience,
      lease: 'test',
      audience,
      team,
      visitor_email: input.email,
      subject: 'Topic',
      reference,
      kind,
    }));
    const results = [], mails = [], pending = [];
    const handle = createHandler(env, (t) => pending.push(t), async (url, init) => {
      if (url.includes('siteverify')) {
        return json({ success: true, hostname: 'site.example', action: 'submit' });
      }
      const data = JSON.parse(init.body);
      if (url.includes('/emails')) {
        assert.equal(init.headers['Idempotency-Key'], 'isolative/' + (mails.length ? 'team' : 'visitor'));
        mails.push(data);
        return mails.length === 1 ? json({ id: 1 }) : json({}, 503);
      }
      assert.equal(init.headers.apikey, env.key);
      if (url.endsWith('record_submission')) {
        assert.equal(data.p_kind, kind);
        assert.equal(data.p_request_id, input.requestId);
        assert.ok(!data.recipient && !data.token);
        return json(reference);
      }
      if (url.endsWith('claim_submission_mail')) return json([jobs.shift()]);
      if (url.endsWith('delivery_context')) {
        return json([{
          listing: application ? 'Engineer' : 'Transformer testing',
          full_name: input.fullName,
          message: 'Private details',
          email: input.email,
        }]);
      }
      if (url.endsWith('finish_submission_mail')) {
        results.push(data.p_sent);
        return json(true);
      }
      throw Error('Unexpected network request');
    });
    const res = await handle(req({ ...input, kind, recipient: 'untrusted@example.org' }));
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { reference });
    await Promise.all(pending);
    assert.deepEqual(results, [true, false]);
    assert.deepEqual(mails[0].to, [input.email]);
    assert.deepEqual(mails[1].to, [env[team]]);
    assert.ok(
      mails[0].text.includes(reference) &&
        mails[0].text.includes(application ? 'Engineer' : 'Transformer testing'),
    );
    assert.equal(mails[0].text.includes('CV'), application);
    assert.ok(!mails[0].text.includes('Private details') && mails[1].text.includes('Private details'));
  });
}
test('worker authentication and safe errors', async () => {
  const handle = createHandler(
    env,
    () => {},
    async (url) =>
      url.endsWith('claim_submission_mail')
        ? json([])
        : url.includes('siteverify')
        ? json({ success: true, hostname: 'site.example', action: 'submit' })
        : json({ code: 'PT429', message: 'private' }, 429),
  );
  const res = await handle(req(input));
  assert.equal(res.status, 429);
  assert.deepEqual(await res.json(), { error: 'limit' });
  assert.deepEqual(await (await handle(worker(env.worker))).json(), { accepted: 0 });
});

test('a disabled deployment neither accepts submissions nor drains queued mail', async () => {
  let calls = 0;
  for (const enabled of [false, undefined]) {
    const handle = createHandler({ ...env, enabled }, () => calls++, async () => calls++);
    assert.equal((await handle(req(input))).status, 503);
    assert.equal((await handle(worker(env.worker))).status, 503);
  }
  assert.equal(calls, 0);
});
