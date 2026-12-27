# Submission workflows

The hosted database can record submissions, manage two staff inboxes and queue acknowledgement and staff emails. The website still opens email drafts. No public intake endpoint, mail worker or dashboard is enabled yet. The [integration notes](intake.md) describe the code and its configuration. Do not collect real personal data until privacy terms, retention, access and delivery have been approved.

## Intake contract

A trusted server calls `public.record_submission` with its own server credentials after validating the request and enforcing rate limits and anti-spam checks. Never put the server key in Vite or forward a visitor JWT to this call. Do not log contact details, messages or request bodies.

| Parameter | Expected value |
| --- | --- |
| p_request_id | Random UUID for one submission, reused on transport retries |
| p_kind | enquiry, quote or application |
| p_full_name | 2–120 characters |
| p_email | One address, at most 254 characters |
| p_phone | Optional number with 7–15 digits |
| p_message | 5–4,000 characters of plain text |
| p_catalog_id | Published job ID for applications or published service ID for service requests |
| p_subject | Only for non-catalogue sales requests, 2–200 characters, single line |

Pass either the catalog ID or a general sales subject. The database takes the title from the published listing and snapshots it. Later listing changes do not alter past submissions. No uploaded file, attachment or CV is stored.

The result is an opaque reference. Quotes start with IE-Q, enquiries with IE-ENQ and applications with IE-APP followed by the job ID. A reference grants no access. Return it to the visitor only after the call succeeds. A matching retry returns the same reference even if a job has since closed. Different input with the same request ID fails with SQLSTATE 23505. Map validation errors and unavailable listings to safe user messages. Never expose database errors to the browser.

## Staff inbox

Invite a staff member via Supabase Auth, verify their identity and assign only the required team. Sales can read enquiries and quotes. HR can read applications. Catalog editing is independent. Only a database administrator should edit membership. Keep the private schema outside the Data API.

```sql
-- Replace the UUID with the verified account ID and choose sales or hr.
insert into private.inbox_staff(user_id,team)
values ('STAFF_UUID'::uuid,'sales') on conflict do nothing;
```

Use the staff member's authenticated session for the following functions. Row-level security checks membership on each call. Removing a membership immediately removes that team's visibility on subsequent queries.

- `inbox_page(p_team, p_status, p_before, p_before_reference)` returns up to 50 rows, newest first. Only the team is required. For another page, pass the last row's creation timestamp and reference together.
- `inbox_history(p_reference)` shows status changes, staff IDs and timestamps.
- `advance_submission(p_reference, p_expected, p_next)` verifies the current status under a row lock. Refresh the inbox on P0002. Invalid transitions return 22023.

| Inbox | Normal path | Early exit |
| --- | --- | --- |
| Sales | new → contacted → quoted → won | closed from any active step |
| HR | new → reviewing → shortlisted → interview → hired | rejected or withdrawn from any active step |

## Pending delivery

Each successful intake creates one visitor and one team delivery in the same transaction. For a valid lease, `delivery_context(p_delivery_id, p_lease)` returns listing text and, for team alerts only, visitor contact details and the message. A server worker calls `claim_submission_mail()` for one five-minute lease. An empty result means no item is ready. Route team notifications using server-controlled addresses for sales or HR. Use separate receipt templates for quotes, enquiries and job applications. Include the position and reference in application receipts. Escape all text before HTML rendering and keep free-form visitor content out of email headers.

Call `finish_submission_mail(p_delivery_id, p_lease, p_sent)` with the provider result. False as a return value means the lease is stale or already completed. Failed attempts wait 1, 2, 4 and 8 minutes. After five attempts, inspect failed_at in private.mail_outbox. A later claim also retires expired final attempts. Use delivery_id as the provider idempotency key because a crash after sending can cause a retry. Provider acceptance does not guarantee inbox delivery.

No worker runs automatically. Configure a verified sender, team recipients, retry monitoring and retention before enabling submissions. Deleting a submission as an authorized database operator cascades to the related history and deliveries. There is no automatic retention schedule.

## Verification

Run the [rollback checks](tests/workflows.sql) as one script against an empty staging inbox with the initial catalog. They use synthetic identities, switch database roles and roll back all changes. They exercise validation, retries, team boundaries, revocation, workflow history and mail leases without contacting an email provider. Separately test real signed-in sessions and provider delivery when those integrations are configured.
