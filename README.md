# Isolative Electricals

The public site on `main` runs as a static React application. Node.js is needed for the build. A static file host serves the result. The default preview uses the bundled catalog and requires no credentials. The optional cloud catalog reads published services and jobs directly from Supabase.

## Client demo with admin login

[Run a temporary website and staff portal from VS Code](docs/client-demo.md). Use a separate working copy and forward only port 4177. All edits disappear when the demo stops.

## Design preview

[Desktop](docs/design/desktop.jpg) · [Mobile](docs/design/mobile.jpg) · [Full homepage](docs/design/homepage.jpg) · [Service page](docs/design/service.jpg) · [Service page on mobile](docs/design/service-mobile.jpg)

[Service categories](docs/design/services.jpg) · [Switchgear tests](docs/design/services-switchgear.jpg) · [Projects](docs/design/projects.jpg) · [Equipment](docs/design/equipment.jpg) · [Services on mobile](docs/design/services-mobile.jpg)

![Isolative Electricals homepage with a field engineer, transformer and links to services and projects](docs/design/desktop.jpg)

These screenshots use the bundled catalog. The main field engineer image is an AI-generated illustration. Homepage counts reflect the entries in the selected catalog. Confirm equipment ratings, project details and permission to display client names and logos before launch.

### Preview using the published catalog

[Contact on desktop](docs/design/hosted-contact.jpg) · [Contact on mobile](docs/design/hosted-contact-mobile.jpg) · [Careers on desktop](docs/design/hosted-careers.jpg) · [Careers on mobile](docs/design/hosted-careers-mobile.jpg)

These views use the published company profile and 37 services. The contact form prepares a draft for the visitor to send. Careers shows the HR contact while there are no published openings.

## Run locally

Use Node.js 24 and npm. From the repository root run

```sh
cd frontend
npm ci
npm run dev
```

Open http://127.0.0.1:3000/. The frontend folder works independently.

### Review the category layout on localhost

From an updated checkout of `main`, run `npm run review` inside `frontend` after installing dependencies. Use the Services tab that opens. The server starts at port 3002 and tries the next available port when occupied. An old tab on 3000 or 3001 may still point to another checkout.

The **Sample catalog** uses the local files, ignores hosted credentials and previews forms in the browser. Staff sign-in is disabled in this mode. Check for eight categories on Services, five on Projects and seven on Equipment. For a browser check, run `node tests/review.mjs` from a second terminal in `frontend` with Playwright Chromium installed. Set `REVIEW_PORT` if the preview selected another port.

## Private test session

From `frontend` run `npm run staging`. Open http://127.0.0.1:3000/ and use **Fill sample details** on Contact or Careers. Submit fictional details to preview the visitor and staff emails. Each reference starts with IE-TEST. The test adapter runs in the browser, with no Turnstile, Resend, inbox writes or actual delivery. Reloading discards the previews. The production build excludes the test adapter.

For the hosted database and staff portal, see [staging configuration](supabase/README.md#connect-a-frontend-preview). The public view starts with the bundled examples. **View published data** switches this tab to the hosted catalog, where unpublished records remain hidden. **View published site** in the staging staff workspace opens the published catalog in a new tab. **Preview sample categories** opens the bundled Services page even after viewing published data. Open `/services?catalog=samples` directly in staging to restore the samples in a tab. Staff edits and uploads use the actual project. In a second terminal run `npm run test:staging` after installing Chromium to check all three forms and the configured sign-in page.

### Staff workspace

[Category review](supabase/dashboard.md#reviewing-categories) · [Desktop overview](docs/design/staff-overview.jpg) · [Phone overview](docs/design/staff-overview-mobile.jpg) · [Inbox](docs/design/staff-inbox.jpg) · [Setup and permissions](supabase/dashboard.md)

Keep the hosted staging settings in the ignored `frontend/.env.staging.local` file so reopening the terminal preserves the configuration. From `frontend` on Windows, run the following to keep port 3001 for the local password recovery redirect.

```powershell
.\node_modules\.bin\vite.cmd --mode staging --port 3001 --strictPort --open /admin
```

Editors can use **Publication review** to check launch blockers, filter drafts and open flagged records across all managed sections. See the [review guide](docs/catalog-review.md#review-the-catalog-in-the-staff-portal) and the [desktop](docs/design/publication-review.jpg) and [mobile](docs/design/publication-review-mobile.jpg) examples.

After sign-in, **Overview** shows new submissions and publishing counts for your assigned sections. The screenshots use synthetic data. When testing on port 3001, set `$env:STAGING_PORT='3001'` in a second PowerShell window before running `npm run test:staging`.

For a read-only check of the hosted staging catalog, run `npm run check:launch`. Review the [catalog and company details](docs/catalog-review.md) before approving publication.

For an existing Supabase catalog, follow the [service category upgrade](supabase/README.md#service-category-upgrade) before importing the new service drafts.

## Visitor journeys

- Choose a category on Services, Projects or Equipment, or search across the entire section. Category links and search terms can be shared. On Services, open **Indoor & outdoor switchgear** to browse tests by equipment type. Open a service title for its scope, related tests and a shareable link such as `/services/transformer-tan-delta`.
- Browse services, equipment, projects and industries. The quotation link carries the chosen item to Contact. Choose **General enquiry** or **Request a quote**, select a service by category if needed and add project details. Select **Open email draft** to review and send in your email app.
- On Careers, choose a job, review its responsibilities and add your experience, then select **Apply by email**. Attach the CV and send it in your email app. When there are no openings, use **Contact HR** for questions.
- For webmail, use **Copy draft** on either page. If the browser blocks copying, select the draft text and copy it manually. Phone and WhatsApp links are also available on Contact.

Opening a draft sends nothing. The default preview issues no reference numbers or automatic replies. Staff sign-in is disabled by default. Edit the catalog, company details, vacancies, page text and metadata in `frontend/src/data/site.json`. Store public images in `frontend/public/assets`. Rebuild to publish updates.

## Verify and build

Run inside `frontend`. Set `VITE_SITE_URL` to the final HTTPS origin in the build environment to generate absolute canonical links and a sitemap. A local build works without it. Only public values belong in Vite variables.

```sh
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:browser
npm run preview
```

The browser checks exercise the production build without sending mail. They cover the page layouts, accessibility, modal keyboard behavior, email draft recipients and subjects, and unexpected API calls.

## Hosting

The shared Supabase catalog has the approved company profile and 37 public services. Other listings are drafts. In staging choose **View published data** to see this catalog. The PC demo uses its own examples. Run `npm run test:launch` from `frontend` with staging settings and Chromium installed to rehearse the first launch without a domain. This compares the published profile and service fields with the approved copy, then simulates hosting and exercises the site in Chromium. See [first deployment settings](docs/release.md#first-deployment-settings) for the host configuration.

Follow the [release checklist](docs/release.md) for security settings, verification and rollback. Builds without a site origin mark all routes noindex. The staff dashboard now requires authenticator verification and the [MFA migration](supabase/migrations/20261227042123_require_staff_mfa.sql).

For the first launch, set the build directory to `frontend`, the command to `npm ci && npm run build:launch` and the output to `dist`. Run `npm run check:production` before deployment and `npm run check:deployment` against the deployed build. Use `npm run build:hosted` for later managed releases with expanded approvals. Use `npm run build:release` for an intentionally static release with approved bundled content. Serve at the domain root over HTTPS. Enable directory index files for deep links and return `404.html` with status 404 on unknown paths. Apply the security headers in `public/_headers` through your host if it does not read that file automatically.

Before launch confirm the contact addresses, claims, project and client permissions, and active vacancies with the company. Check the correct drafts open in a real mail client and verify inbox delivery. Review privacy wording against the selected host.

## Development history

The separate `full-stack-reference` branch preserves the previous React, Spring Boot and MySQL implementation from source snapshot `e2c8a38`. It is reference material for later design decisions. Deploy only `main`. No database contents, private environment files or upstream Git history were imported.

## Staff dashboard

Editors can use **Website → Publication review → Drafts → Download CSV** for a [private review sheet and approval checklist](docs/catalog-review.md#review-private-listings-with-the-company). Downloading a sheet leaves all publication settings unchanged.

[Staff dashboard guide](supabase/dashboard.md) · [Sign in](docs/design/staff-login.jpg) · [Sales inbox](docs/design/staff-inbox.jpg) · [Mobile record](docs/design/staff-mobile.jpg) · [Service editor](docs/design/staff-service.jpg)

The `/admin` route includes sales and HR inboxes, service and job editing, and company details. The screenshots use sample records. Staff access requires the dashboard and MFA migrations and authorized accounts. The integration remains disabled in the default build.

## Website library

[Editing and setup guide](supabase/media.md) · [Website library](docs/design/staff-library.jpg) · [Mobile library](docs/design/staff-library-mobile.jpg) · [Equipment editor](docs/design/staff-equipment.jpg)

Site editors can manage projects, equipment, client logos, industries and seven page banners in the optional website library. Service images can use the same uploads. The default build keeps the bundled content. The hosted Supabase project has the media migration and public bucket. Only approved marketing images belong in public storage, including files used on draft entries.

## Hosted submission workflows

[Database contracts and staff access](supabase/workflows.md) cover enquiry, quote and application references, sales and HR inboxes, history and email retries. The public pages still open mail drafts. The [form and email integration](supabase/intake.md) is kept in this repository for testing. The hosted submit function and email delivery are inactive. Staff access is available in configured staging sessions.

## Hosted catalog

[Supabase setup and access checks](supabase/README.md) describes the hosted PostgreSQL catalog, row-level security and optional cloud preview. The bundled site.json supplies remaining static content and page defaults. Enquiries and applications still use email drafts.

For a cloud preview, create an untracked frontend/.env.staging.local using the two VITE_SUPABASE settings in frontend/.env.example. From frontend run

```sh
npm run dev -- --mode staging
```

For a production build set both values in the hosting environment before running npm run build. Confirm the approved listings have been published first. The build reads the public service list to generate direct links, page descriptions and sitemap entries. Rebuild after publishing, updating or withdrawing services to keep static pages and link previews in sync. If the catalog is unreachable the cloud build stops. To run the isolated cloud browser checks after installing Chromium, use `node tests/catalog.mjs`. The original browser checks use a default build with both variables unset.
