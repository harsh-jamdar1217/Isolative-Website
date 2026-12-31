# Release checklist

The repository defaults to a bundled preview. Staff access, managed media, online forms and mail delivery are separate integrations. The website can run on static hosting with email drafts. Enabling any cloud features requires setup and testing on the intended project.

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

## Build for the host

Set `VITE_SITE_URL` to the final HTTPS origin without a path. Use the settings in [frontend/.env.example](../frontend/.env.example) for the intended mode. Browser variables are public. Never place a database password, privileged key or email token in them.

Use `frontend` as the project root. For the managed site run `npm ci && npm run build:hosted` and publish only `dist` after the command succeeds. Use `npm run build:release` directly only for an intentional standalone build. The release command verifies generated pages, structured data, canonical and social links, sitemap entries, security headers and a 160 KiB gzip budget for the initial JavaScript file. A normal build without a site origin marks pages noindex and skips the sitemap.

For a static host such as Cloudflare Pages, serve directory index files and the generated top-level 404.html with an actual 404 status. Keep the generated _headers rules, or configure equivalents on the host. Redirect HTTP to HTTPS and other domains to the chosen origin. The release headers specify one year of HSTS on this host. Verify certificate renewal before enabling that policy. Avoid caching HTML across releases. Long-lived caching is for fingerprinted scripts, styles and fonts. Rebuild after changing service URLs, service metadata or publication status.

## Acceptance and rollback

- Check HTTPS redirects, the actual response headers, sitemap and robots file, a direct service URL, a refreshed page, an unknown URL, and the staff route. Confirm no real visitor information is used in tests.
- On a phone and desktop, check navigation, keyboard focus, quotations, enquiries and applications. Verify that offline failures offer a recovery path. Check real device performance and measure field Core Web Vitals after launch.
- Rehearse authenticator recovery and role revocation, restore a backup on staging and review storage and email quotas. Configure separate monitoring for delivery errors and the mail queue.
- Keep the previous approved static build available. If traffic must be rolled back, restore that build and leave database permissions in place. If staff login fails, disable the portal while investigating. Do not relax MFA or revert live data to the draft catalog.
