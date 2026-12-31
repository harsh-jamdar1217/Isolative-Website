# Online forms and email delivery

**Status** — The website uses email drafts by default. The submit function is repository code only. No function, provider credentials, background schedule or live delivery has been enabled. The hosted database includes the intake limits and delivery context migration.

## Visitor experience

| Journey | Draft mode | Online mode under test |
| --- | --- | --- |
| Enquiry | Opens a message to the company | Saves a sales record and returns an IE-ENQ reference |
| Quotation | Includes the selected service or equipment | Saves the request, returns an IE-Q reference and acknowledges the selected published service |
| Careers | Opens an application email for the chosen position | Saves an HR record, returns an IE-APP reference with the job ID and offers a CV email link |

In draft mode the form fields are optional. They prepare a message in the visitor's email app. The visitor must send it. Keep VITE_LIVE_FORMS=false and leave the Turnstile site key unset in draft mode. The site does not upload CVs or store drafts.

The online implementation uses an explicit consent checkbox and a Turnstile challenge. It only shows success after receiving a database reference. A retry with unchanged form data in the same mounted form reuses its request ID. Reloading or closing the form resets that ID. A receipt confirms storage. Email delivery is separate.

## Data handling and settings

The browser reads only the Supabase URL, publishable key and, in online mode, a Turnstile site key. The latter requires the hosted catalog. Never put private API credentials in Vite variables. The production CSP allows the Turnstile script and frame only for configured builds.

The proposed Edge Function uses server-side settings only. No credentials are included in this repository.

| Setting | Purpose |
| --- | --- |
| IE_LIVE_FORMS | Only the exact value true allows submissions and queued mail delivery. Omit or set false to disable both. |
| IE_SITE_ORIGIN | Exact HTTPS website origin without a trailing slash |
| IE_TURNSTILE_SECRET | Cloudflare verification of the visitor token, hostname and action |
| IE_FROM | Verified sender email address |
| IE_SALES and IE_HR | Company recipients for sales and recruitment |
| IE_RESEND_KEY | Resend email delivery key |
| IE_WORKER_KEY | Private random credential of at least 32 characters for the retry worker |

The handler uses the platform's secret key or legacy service role key to call restricted database functions. Visitors do not need a staff JWT. The handler checks the exact origin, payload, consent and Turnstile verification. A worker request requires a separate private key. Responses omit personal details and database errors.

A database trigger limits new submissions to three per email address and 30 overall in a rolling hour. This is a starting policy for a small team. Review it if several customers submit from a shared address. Matching retries return the existing reference before the limit check.

Cloudflare would receive browser verification information. Resend would process visitor addresses, company addresses, receipt text and staff messages including contact details and application summaries. Visitor emails use approved listing titles and references, with no visitor-supplied message text. Staff alerts use fixed recipients. Confirm the sender, recipients, privacy terms, data retention and provider authorization before any activation.

The handler starts up to two delivery attempts in the background after accepting a submission. Successive calls may process older messages first. A separate scheduled worker is required for unattended retries when traffic stops. It would call the protected drain route to process up to six due deliveries. No schedule is active. See [workflow contracts](workflows.md) for leases, retry timing and failure handling.

## Later activation

1. After the final domain and provider setup are approved, register the site hostname with Turnstile. Verify the sender domain with Resend, set the DNS records it supplies and confirm ownership of both recipient inboxes. Use a controlled staging domain with test addresses for the initial integration tests.
2. Set server values in Supabase Edge Function secrets only. Leave `IE_LIVE_FORMS=false` during setup. Deploy the reviewed function and configure the authenticated retry worker before enabling delivery. A disabled handler rejects submissions and drain requests before contacting providers or reading the queue.
3. When approved, enable `IE_LIVE_FORMS=true` on the test backend. Set `VITE_LIVE_FORMS=true`, `VITE_TEST_FORMS=false` and the public `VITE_TURNSTILE_SITE_KEY` on the corresponding host. Rebuild. Verify a fictional enquiry, quotation and job application with controlled recipients, including matching references, both messages and retry behaviour. Keep real visitor traffic out until checks and privacy review pass.
4. To suspend delivery, set `IE_LIVE_FORMS=false`, disable the retry schedule and rebuild the frontend with `VITE_LIVE_FORMS=false` and no site key. Check outstanding deliveries before reactivation. This cannot recall a message already accepted by the provider.

## Tests

Run with Node.js 24 from the repository root. These tests use fake addresses and simulated provider responses. They do not need credentials.

```sh
node --test supabase/tests/submit.test.mjs
cd frontend
npm run lint
npm test
npm run build
npm run test:browser
node tests/catalog.mjs
```

The browser suites require installed frontend dependencies and Playwright Chromium. The catalog suite builds an isolated test bundle and intercepts provider requests. The browser suite uses the ordinary bundled build. The SQL [workflow tests](tests/workflows.sql) check limits, team-only mail fields, access controls, retries and transaction rollback in an empty staging inbox.

Before launch test a real provider sandbox, the production HTTPS origin, message rendering, staff access, provider failures, retry scheduling and actual mailbox delivery with authorized test addresses.
