# Isolative Electricals

The public site on `main` runs as a static React application. Node.js is needed for the build. A static file host serves the result. There is no database, server process, SMTP account or API key to configure.

## Run locally

Use Node.js 24 and npm. From the repository root run

```sh
cd frontend
npm ci
npm run dev
```

Open http://127.0.0.1:3000/. The frontend folder works independently.

## Visitor journeys

- Browse services, equipment, projects and industries. The quotation link carries the chosen item to Contact. Select **Open email draft**, complete the message and send it in your email app.
- On Careers, choose a job, review its responsibilities, then select **Apply by email**. Attach the CV and send it in your email app.
- The recipient is visible for visitors without a configured email client. Phone and WhatsApp links are also available on Contact.

Opening a draft sends nothing. The site issues no reference numbers or automatic replies and has no admin login. Edit the catalog, company details, vacancies, page text and metadata in `frontend/src/data/site.json`. Store public images in `frontend/public/assets`. Rebuild to publish updates.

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

Use `frontend` as the build directory, `npm ci && npm run build` as the build command and `dist` as output. Serve at the domain root over HTTPS. Enable directory index files for deep links and return `404.html` with status 404 on unknown paths. Apply the security headers in `public/_headers` through your host if it does not read that file automatically.

Before launch confirm the contact addresses, claims, project and client permissions, and active vacancies with the company. Check the correct drafts open in a real mail client and verify inbox delivery. Review privacy wording against the selected host.

## Development history

The separate `full-stack-reference` branch preserves the previous React, Spring Boot and MySQL implementation from source snapshot `e2c8a38`. It is reference material for later design decisions. Deploy only `main`. No database contents, private environment files or upstream Git history were imported.

## Planned cloud backend

We selected hosted Supabase for PostgreSQL, Auth, Storage and Edge Functions. [Cloud setup and access checks](supabase/README.md) covers the first catalog migration. The frontend still runs independently and uses the checked-in content and email drafts. Importing drafts into Supabase does not change which jobs or services the current site displays.
