// Browser-only rehearsal. Run the actual validation and email templates against
// isolated adapters. The PC demo separately sends a synthetic reference to its local inbox.
import { createHandler } from '../../../supabase/functions/submit/handler';

export type PreviewMail = { subject: string; text: string };
export async function rehearse(input: object, topic: string) {
  const messages: PreviewMail[] = [];
  const tasks: Promise<unknown>[] = [];
  const jobs: object[] = [];
  const origin = 'https://example.test';
  const address = 'sample@example.org';
  const settings = {
    enabled: true, // Only the in-memory adapter below receives these calls.
    url: origin,
    origin,
    key: 'test',
    turnstile: 'test',
    resend: 'test',
    worker: 'test'.repeat(10),
    sender: 'website@example.org',
    hr: 'hr@example.org',
    sales: 'sales@example.org',
  };
  const adapter: typeof fetch = async (url, init) => {
    const reply = Response.json;
    switch (String(url).split('/').at(-1)) {
      case 'siteverify':
        return reply({ success: true, hostname: 'example.test', action: 'submit' });
      case 'record_submission': {
        const args = JSON.parse(String(init?.body));
        const kind = args.p_kind;
        const type = kind === 'application'
          ? 'APP-' + args.p_catalog_id.toUpperCase()
          : kind === 'quote'
          ? 'Q'
          : 'ENQ';
        const reference = 'IE-TEST-' + type + '-' + args.p_request_id.slice(0, 8).toUpperCase();
        for (const audience of ['visitor', 'team']) {
          jobs.push({
            kind,
            reference,
            audience,
            delivery_id: crypto.randomUUID(),
            lease: 'preview',
            visitor_email: address,
            subject: topic || args.p_subject,
            team: kind === 'application' ? 'hr' : 'sales',
          });
        }
        return reply(reference);
      }
      case 'claim_submission_mail':
        return reply(jobs.splice(0, 1));
      case 'delivery_context':
        return reply([{
          listing: topic || null,
          full_name: 'Sample Visitor',
          email: address,
          phone: null,
          message: 'Sample submission for testing only.',
        }]);
      case 'emails': {
        const { subject, text } = JSON.parse(String(init?.body));
        messages.push({ subject, text });
        return reply({ id: 'preview' });
      }
      case 'finish_submission_mail':
        return reply(true);
      default:
        throw new Error('Unsupported preview request');
    }
  };
  const handle = createHandler(settings, (p) => tasks.push(p), adapter);
  // Browser Request constructors strip Origin. Supply the fixture directly
  // to the handler so it exercises its usual origin and validation rules.
  const response = await handle({
    url: origin + '/submit',
    method: 'POST',
    headers: new Headers({ origin, 'Content-Type': 'application/json' }),
    body: new Blob([JSON.stringify(input)]).stream(),
  });
  const { reference } = await response.json();
  await Promise.all(tasks);
  if (!response.ok || !reference || messages.length !== 2) throw new Error('Preview failed');
  return { reference: String(reference), messages };
}
