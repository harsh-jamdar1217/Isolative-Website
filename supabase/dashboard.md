# Staff portal

The dashboard lives at `/admin`. The default build shows a disabled sign-in form. The dashboard migration, UI and tests are in GitHub only. The screenshots use synthetic staff and visitor records.

[Sign in](../docs/design/staff-login.jpg) · [Sales inbox](../docs/design/staff-inbox.jpg) · [Mobile record](../docs/design/staff-mobile.jpg) · [Service editor](../docs/design/staff-service.jpg)

## Who can do what

| Membership | Dashboard sections | Operations |
| --- | --- | --- |
| Sales | Enquiries, Quotations | Search by contact, reference or subject, filter by status, inspect history, reply by email or phone and advance a request |
| HR | Applications | Review applicants, contact them and record recruitment decisions |
| Site editor | Services, Job openings, Company details, optional Website library | Create, edit, publish, withdraw or delete listings and change contact details and the homepage introduction, manage [website content and images](media.md) |

A person can have multiple memberships. An authenticated account without a membership cannot enter the dashboard. Catalog editing grants no inbox privileges. The staff access and search functions use the caller’s rights and existing row-level security. Authorization remains in Postgres even if a client changes the interface.

The portal tracks quotations through the sales workflow. Staff still prepare and send prices themselves. No pricing engine, invoice generation or visitor file upload is included. Visitor forms continue to use [email drafts](intake.md), so those drafts do not populate the inbox.

## Editing content

- Choose a permanent URL ID in lowercase letters, numbers and hyphens. New listings start as drafts. Select **Published on the website** and save to make one visible in the connected catalog. Clear the checkbox to withdraw it.
- Pick a shipped WebP image or use the category default. Provide an accessible description for a selected image. Enter activities or responsibilities one per line.
- When an item changes during editing, refresh before trying again. Revision checks protect against overwriting a concurrent edit. Delete requires confirmation and keeps earlier request snapshots.
- Company details are public immediately after saving to a connected catalog. Browser tabs refresh on reload, regaining visibility or reconnecting. Email routing for the future delivery worker is separate from the displayed contact addresses.
- Rebuild after service publication changes to update direct links and social previews. The optional [website library](media.md) adds project, equipment, client, industry and banner editing. Other page copy remains in the bundled site file.

## Integration requirements for a future staging rollout

Use an approved staging project with the four previous migrations and the [dashboard migration](migrations/20261227033529_staff_dashboard.sql). Keep the private schema outside the exposed API schemas. Run the [dashboard rollback test](tests/dashboard.sql) as one transaction on a staging catalog with an empty inbox. It simulates separate Auth identities, verifies membership restrictions, reads and writes, and rolls back.

A staff member needs a verified Supabase Auth password account and explicit [editor](README.md) or [team membership](workflows.md). There is no default password, public signup, invite handling or password recovery in this UI. Use the project administrator for account provisioning. The dashboard uses password authentication only. Before handling real personal data, complete staff MFA with server-side enforcement and verify real sessions, revocation and device policies.

For an authorized test build, the frontend requires the hosted catalog variables and `VITE_STAFF_PORTAL=true`. This flag controls the interface and public company profile refresh. It does not grant database permissions. Keep the flag off until the migration is present. The public build must never contain a service role key or database password. Enabling the dashboard does not enable email delivery.

Sessions are kept in memory and end on page reload, sign-out, token expiry or 20 minutes of inactivity. The portal rechecks permissions when the tab becomes visible. The route is excluded from the sitemap and has a noindex directive. These metadata settings do not protect data.

## Browser checks

From the frontend directory, after installing dependencies and Chromium, run the isolated suite with Node.js 24.

```sh
node tests/admin.mjs
```

The suite uses an isolated Vite build, simulated Auth and database responses and a local browser. No project credentials are needed. It exercises denied access, multi-role and HR-only sessions, expiry, search, status changes, revision conflicts, publication, job creation and deletion, company edits, page widths and automated accessibility checks. It does not establish that hosted Auth or a deployed site works.
