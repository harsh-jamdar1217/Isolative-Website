# Release checklist

The repository defaults to a bundled preview. Staff access, managed media, online forms and mail delivery are separate integrations. The website can run on static hosting with email drafts. Enabling any cloud features requires setup and testing on the intended project.

## First launch at a glance

The approved scope is the company profile and 37 services. Keep jobs, clients, projects, industries and equipment as drafts until approved. Visitors review and send email drafts themselves. Keep live form processing off. Run these commands from `frontend` with Node 24 and the locked dependencies.

| Stage | Command | What it verifies |
| --- | --- | --- |
| Before a domain is chosen | `npm run test:launch` | Reads the public staging catalog anonymously, compares all approved service fields and the profile, checks the generated pages on a simulated host and runs Chromium. |
| After setting the production environment | `npm run check:production` | Validates the production settings and checks the public catalog without creating files or deploying. |
| Build on the host | `npm ci && npm run build:launch` | Requires managed content and staff access, keeps live forms off and checks the same catalog used to generate the sitemap. Publish only a successful build. |
| After deploying | `npm run check:deployment` | Compares responses from the chosen domain with the exact release output in `dist`. |

The first-launch commands compare content against the approved repository copy by service ID. Display order and revision numbers may differ. They report changed fields without printing their contents. Review unexpected differences with the company. A build check cannot prevent a later publication through the staff portal. Keep the current catalog permissions and run the checks again before announcing the site.

Once additional listings or revised copy have been approved, use `npm run test:hosted` and `npm run build:hosted` for a managed release with the new scope. The general managed build still checks the public records for incomplete copy. Follow the [separate email activation procedure](../supabase/intake.md#later-activation) before enabling online forms.

## Before a release

1. Confirm company details, metrics, contact addresses, client permissions, public images, projects, vacancies and privacy wording. Review the bundled records even if only part of the catalog will be hosted.
2. For managed content, review [database setup](../supabase/README.md), [staff access](../supabase/dashboard.md) and [media](../supabase/media.md). Apply pending migrations in order to an approved staging project. Enable authenticator enrollment and verification, disable public signup, and verify a real staff account. Test that a password alone cannot read inbox records or change content through the API.
3. Keep the Turnstile site key empty until the [submission integration](../supabase/intake.md) has an approved deployment, sender domain, server credentials, rate limits and working retries. Check receipt references, delivery to controlled mailboxes and staff notifications before advertising automated replies.
4. Use Node.js 24 and the committed lockfile. Run the following from `frontend` with the optional integrations disabled and Chromium installed. The suites use local builds and simulated providers.

```sh
npm ci
npm run lint
npm test
npm audit --audit-level=high
node --test ../supabase/tests/submit.test.mjs
npm run build
npm run test:browser
npm run test:catalog
npm run test:staff
```

## Hosted catalog checks

Compare the target database migration history with the repository and run the [read-only readiness checks](../supabase/tests/readiness.sql) in the hosted SQL Editor. Check the [expected results](../supabase/README.md#read-only-database-review) before enabling public traffic. Run the checks again on the production project if it differs from staging.

Use `npm run check:launch` with the staging settings before a managed release. See the [catalog review](catalog-review.md) for the review queue. This uses anonymous public reads only. An empty jobs list is allowed. Inspect the publication status on the staff overview and confirm company details with the business.

Configure the production build environment separately. Set `VITE_STAFF_PORTAL=true`, `VITE_MANAGED_CONTENT=true`, `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` for the managed site. The production build does not load `.env.staging.local`. Use `npm run build:hosted` to stop before compilation if the production integration settings are missing. Without hosted configuration, the separate static build uses the bundled examples and warns during release. Never deploy that output as the managed site.

For a configured hosted release, `npm run build:release` checks the production catalog before generating share metadata. A failed read, an empty public service catalog, a missing staff-managed company profile or a recognized placeholder in a public record stops the release. This scan only checks public records. Check the site in an anonymous browser again after edits.

## Rehearse without a domain

Run `npm run test:launch` in `frontend` with the [staging settings](../supabase/README.md#connect-a-frontend-preview) and Chromium installed. It uses the staging project's public URL and key, reads the published catalog, builds under `node_modules/.hosted-preview` with `https://release.example`, and checks the generated files and browser flows. It forces email drafts, makes no staff login or form posts and leaves `dist` alone. Local route handling simulates a static host. It cannot confirm live DNS, TLS, host redirects or provider delivery.

Empty managed project, industry and equipment directories are omitted from navigation and from the release sitemap. Their direct URLs remain usable for enquiries. Publishing the first record restores navigation after refresh. Rebuild for static metadata and the sitemap. Careers remains available for contact with HR when there are no vacancies.

## First deployment settings

Cloudflare Pages is an option compatible with the generated headers and static routes. The repository has no automatic deployment workflow. Set the production branch to `main`, the root to `frontend`, the first build command to `npm ci && npm run build:launch` and output to `dist`. Use the approved production project and the following public build settings. Replace every placeholder. Leave the Turnstile site key unset.

```dotenv
NODE_VERSION=24
VITE_SITE_URL=https://YOUR-DOMAIN
VITE_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR-PUBLISHABLE-KEY
VITE_MANAGED_CONTENT=true
VITE_STAFF_PORTAL=true
VITE_TEST_FORMS=false
VITE_LIVE_FORMS=false
```

For a local production check, put the public values above in the ignored `frontend/.env.production.local`. A host needs its own environment settings. Check for old Vite variables in your shell because they take precedence over files. Use the production project only after confirming its database, staff access and media policies. Do not copy the staging test flag.

After choosing the domain, add it to the host first and apply the exact DNS records it supplies. Preserve existing MX and TXT records for company email. Verify HTTPS for the chosen domain and any alternate hostnames before switching traffic. Redirect alternate origins to the canonical origin, preserving paths and query strings. Check the Supabase Auth site URL and allow only the required sign-in or recovery redirects. The local staging password reset helper is excluded from production.

## Build for the host

Set `VITE_SITE_URL` to the final HTTPS origin without a path. Use the settings in [frontend/.env.example](../frontend/.env.example) for the intended mode. Browser variables are public. Never place a database password, privileged key or email token in them.

Use `frontend` as the project root. For the first launch run `npm ci && npm run build:launch` and publish only `dist` after the command succeeds. Use `npm run build:release` directly only for an intentional standalone build. The release command verifies generated pages, structured data, canonical and social links, sitemap entries, security headers and a 160 KiB gzip budget for the initial JavaScript file. A normal build without a site origin marks pages noindex and skips the sitemap.

For a static host such as Cloudflare Pages, serve directory index files and the generated top-level 404.html with an actual 404 status. Keep the generated _headers rules, or configure equivalents on the host. Redirect HTTP to HTTPS and other domains to the chosen origin. The release headers specify one year of HSTS on this host. Verify certificate renewal before enabling that policy. Avoid caching HTML across releases. Long-lived caching is for fingerprinted scripts, styles and fonts. Rebuild after changing service URLs, service metadata or publication status.

## Verify the actual deployment

Use the same `VITE_SITE_URL` and the exact `dist` from the successful build. If a hosting provider built the site, run the check with its artifact or reproduce that commit with the same settings and Node version. Run `npm run check:deployment` only after the domain points to the host. The command uses anonymous GET requests, sends no forms or credentials, and stops on unexpected redirects. It compares the sitemap, application filename, route metadata, security headers and assets. It checks HTTP to HTTPS redirection with a quotation query, the admin cache and indexing rules, and a real HTTP 404. It does not sign in or test email delivery.

If a route returns the homepage, enable directory indexes and remove catch-all rewrites. For a header mismatch compare the delivered response with `dist/_headers`. A stale script or sitemap can indicate a cached page or another build. Check the deployed commit before clearing any caches. The local rehearsal also demonstrates that redirects to another host, missing admin cache protection and a 200 fallback for unknown routes fail the check.

## Acceptance and rollback

- Check HTTPS redirects, the actual response headers, sitemap and robots file, a direct service URL, a refreshed page, an unknown URL, and the staff route. Confirm no real visitor information is used in tests.
- On a phone and desktop, check navigation, keyboard focus, quotations, enquiries and applications. Verify that offline failures offer a recovery path. Check real device performance and measure field Core Web Vitals after launch.
- Rehearse authenticator recovery and role revocation, restore a backup on staging and review storage and email quotas. Configure separate monitoring for delivery errors and the mail queue.
- Keep the previous approved static build available. If traffic must be rolled back, restore that build and leave database permissions in place. If staff login fails, disable the portal while investigating. Do not relax MFA or revert live data to the draft catalog.
