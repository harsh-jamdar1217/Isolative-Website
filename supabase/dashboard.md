# Staff portal

The dashboard lives at `/admin`. The default build shows a disabled sign-in form. The dashboard and MFA migrations are applied to the hosted project. Sign-in still requires a provisioned staff account. The screenshots use synthetic staff and visitor records.

[Overview](../docs/design/staff-overview.jpg) · [Mobile overview](../docs/design/staff-overview-mobile.jpg) · [Sign in](../docs/design/staff-login.jpg) · [Sales inbox](../docs/design/staff-inbox.jpg) · [Mobile record](../docs/design/staff-mobile.jpg) · [Service editor](../docs/design/staff-service.jpg)

## Start on Overview

After verification, Overview shows the inboxes and content collections assigned to your account. On smaller screens, open the menu at the top left to switch sections.

- Each inbox count includes records with status **New**. A count of **25+** means the inbox has another page. Select a count to open the filtered inbox, or select a recent subject to open that record. **Clear filters** restores the full list.
- **Website content** shows draft and published counts. Open Services or Job openings to filter by publication status. Website library counts include every section. Inside the library the publication filter applies to the current section.
- **Refresh** checks the current data again. Unavailable counts mean a request failed. Staff can still open each section separately.

In local staging on 127.0.0.1, **Forgot password?** opens the recovery page. Add the exact local URL (for example `http://127.0.0.1:3001/staff-reset.html`) to the Supabase Auth redirect allowlist and open the email in the same browser profile. The production build excludes this page.

## Who can do what

| Membership | Dashboard sections | Operations |
| --- | --- | --- |
| Sales | Enquiries, Quotations | Search by contact, reference or subject, filter by status, inspect history, reply by email or phone and advance a request |
| HR | Applications | Review applicants, contact them and record recruitment decisions |
| Site editor | Services, Job openings, Company details, optional Website library | Create, edit, publish, withdraw or delete listings and change contact details and the homepage introduction, manage [website content and images](media.md) |

A person can have multiple memberships. An authenticated account without a membership cannot enter the dashboard. Catalog editing grants no inbox privileges. The staff access and search functions use the caller’s rights and existing row-level security. Authorization remains in Postgres even if a client changes the interface.

The portal tracks quotations through the sales workflow. Staff still prepare and send prices themselves. No pricing engine, invoice generation or visitor file upload is included. Visitor forms continue to use [email drafts](intake.md), so those drafts do not populate the inbox.

## Reviewing categories

[Service search](../docs/design/staff-service-filter.jpg) · [Phone layout](../docs/design/staff-service-filter-mobile.jpg) · [Switchgear editor](../docs/design/staff-switchgear-editor.jpg)

In **Services** or **Website library → Projects / Equipment**, choose a category and a publication status. Search first to narrow the category counts. The publication counts reflect both the search and the selected category. Creating a record starts it in the selected category. Returning without saving keeps the filters.

- Search services by test, subgroup, name or ID. Project search also checks locations. Equipment search includes manufacturers and supported tests.
- For switchgear, choose an existing subgroup or enter a new name. Matching names group services together. Keep **Voltage Ratio Test** under potential transformers and **Current Ratio Test** under current transformers.
- Choose **Needs review** to find known editing notes and unsupported guarantees. A message beside each flagged listing identifies the wording. This check cannot confirm technical accuracy or permission to publish.
- The staff list reads the connected database even in test mode. Sample entries on the public site do not create staff records. The [service category upgrade](README.md#service-category-upgrade) is required before saving motor, generator, cable or transformer oil services in an older database.

## Editing content

- Choose a permanent URL ID in lowercase letters, numbers and hyphens. New listings start as drafts. Select **Published on the website** and save to make one visible in the connected catalog. Clear the checkbox to withdraw it.
- Pick a shipped WebP image or use the category default. Provide an accessible description for a selected image. Enter activities or responsibilities one per line.
- When an item changes during editing, refresh before trying again. Revision checks protect against overwriting a concurrent edit. Delete requires confirmation and keeps earlier request snapshots.
- Company details are public immediately after saving to a connected catalog. Browser tabs refresh on reload, regaining visibility or reconnecting. Email routing for the future delivery worker is separate from the displayed contact addresses.
- Rebuild after service publication changes to update direct links and social previews. The optional [website library](media.md) adds project, equipment, client, industry and banner editing. Other page copy remains in the bundled site file.

## Integration requirements for a future staging rollout

Use an approved staging project with the four previous migrations and the [dashboard migration](migrations/20261227042110_staff_dashboard.sql). Keep the private schema outside the exposed API schemas. Run the [dashboard rollback test](tests/dashboard.sql) as one transaction on a staging catalog with an empty inbox. It simulates separate Auth identities, verifies membership restrictions, reads and writes, and rolls back.

### Authenticator setup

Apply the [MFA migration](migrations/20261227042123_require_staff_mfa.sql) after the earlier migrations, including [media](media.md) if using the full library. It requires the signed token’s `aal2` assurance level for editor and inbox membership. Published data remains public. Run the [MFA test](tests/mfa.sql) and repeat the catalog, workflow, dashboard and media tests on isolated staging. The tests simulate claims in transactions. Confirm actual token behavior on staging as well.

Disable public signup and enable TOTP enrollment and verification in Supabase Auth. The checked-in config does not change hosted settings. Use an administrator-provisioned account with a verified address and a unique password. There is no public invitation or production password recovery flow.

1. Provision the account without staff membership. Have the staff member sign in at `/admin`, scan the QR code with an authenticator app and enter a six-digit code. Use the manual key only on the staff member’s device. Never share the QR code or key. The setup screen expires in five minutes.
2. After successful enrollment a user without permissions sees “This account has no staff access.” Confirm the identity and verified factor with the administrator before granting [editor](README.md) or [team membership](workflows.md).
3. Sign in again with password and authenticator code. Check assigned sections, incorrect codes, sign-out, role changes and session expiry. Use a device with automatic time synchronization.
4. For a lost device, remove memberships and revoke sessions first. Verify identity outside the application, remove the lost factor through an authorized administrator and repeat enrollment before restoring access. Review active sessions and token expiry. Never disable the database check for recovery.

For an authorized test build, the frontend requires the hosted catalog variables and `VITE_STAFF_PORTAL=true`. This flag controls the interface and public company profile refresh. It does not grant database permissions. Keep the flag off until the migration is present. The public build must never contain a service role key or database password. Enabling the dashboard does not enable email delivery.

Sessions are kept in memory and end on page reload, sign-out, token expiry or 20 minutes of inactivity. The portal rechecks permissions when the tab becomes visible. The route is excluded from the sitemap and has a noindex directive. These metadata settings do not protect data.

## Browser checks

From the frontend directory, after installing dependencies and Chromium, run the isolated suite with Node.js 24.

```sh
node tests/admin.mjs
```

The suite uses an isolated Vite build, simulated Auth and database responses and a local browser. No project credentials are needed. It exercises TOTP enrollment, cancellation, invalid and valid challenge responses, denied access, multi-role and HR-only sessions, expiry, search, status changes, revision conflicts, publication, job creation and deletion, company edits, page widths and automated accessibility checks. It does not establish that hosted Auth or a deployed site works.
