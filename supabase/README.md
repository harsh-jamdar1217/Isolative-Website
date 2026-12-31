# Hosted Supabase setup

The isolative-electricals project started with seven migrations, including the [staff dashboard](dashboard.md), [media](media.md) and MFA. The eighth migration, `20261230171123_service_categories`, and the draft import below are already applied to this staging project. Skip the upgrade there. If you ran the earlier file named `20261230170000_service_categories.sql` on another project, it contains the same SQL. If you applied earlier filenames elsewhere, compare migration histories before syncing. Do not replay equivalent migrations. See [Submission workflows](workflows.md) for references, staff roles, the email queue and rollback checks. Skip the fresh-project steps for that project. All initial records were loaded as drafts. The public site defaults to the bundled sample catalog, including sample openings. Do not use that mode for a public launch without reviewing the content.

## Service category upgrade

For another project that still uses the older service categories, follow these steps. The local sample catalog has eight service groups. Existing advanced listings remain supported. The project and equipment directories use their existing categories.

1. Apply the [service category migration](migrations/20261230171123_service_categories.sql) once after the previous migrations and before importing or editing motor, generator, cable and oil listings. This changes the allowed category keys only.
2. For an existing staging catalog with the revision trigger, run `node supabase/catalog-import.mjs --service-drafts` from the repository root. Review the generated `supabase/catalog-import.sql` before applying it. The script inserts missing services as drafts. It aligns only the category and label on unpublished revision-one rows with the original ID, number and group. It skips published and edited records, preserves existing copy, and leaves vacancies alone.
3. Review the records in the staff portal. For switchgear, select or enter the **Switchgear subgroup**. A potential transformer uses the **Voltage Ratio Test** and a current transformer uses the **Current Ratio Test**. Review existing service text separately before publishing. Run the catalog check from the release guide.

## Connect a frontend preview

Create frontend/.env.staging.local with these settings, replacing the placeholder with the public key from Supabase Dashboard → Project Settings → API Keys. Never use the service role, a secret key or a database password here.

```dotenv
VITE_SUPABASE_URL=https://pkbbacqmwngaswpcbsjm.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_REPLACE_ME
VITE_STAFF_PORTAL=true
VITE_MANAGED_CONTENT=true
VITE_TEST_FORMS=true
```

From frontend run `npm run staging`. Use **View published data** for the hosted catalog. Test forms stay in the tab in either view. Staff sign-in, editing and image uploads use Supabase. For a cloud preview without the test harness, explicitly set `VITE_TEST_FORMS=false`. The ordinary `npm run dev` still uses bundled data unless both variables are present in the active environment. The build rejects partial credentials. Production builds generate a connect-src directive for the configured project in dist/_headers. Apply that policy on hosts without _headers support.

Cloud mode reads only published rows. It loads services for footer links and quotations and loads vacancies on Careers. It refreshes on tab return, reconnection or page reload. An empty response stays empty. Failures offer a retry. Approve individual records by setting published to true in the Table Editor after company review. Set it to false to withdraw a listing. Cloud and bundled catalogs do not synchronize. The footer links to the first five nonempty service groups and the entire directory. Service photos use shipped assets by default. The optional [website library](media.md) also supports uploaded images.


## Architecture

- Keep static assets and pages on a static host such as Cloudflare Pages. Use the hosted Supabase Data API for published services and vacancies once connected. Order by display_order and then id. Preserve the existing slug when editing. Treat an empty result as intentional, especially when recruitment closes.
- Use Supabase Auth for staff invitations. An authenticated user needs a separate entry in private.site_editors to manage the catalog. Keep that schema outside the exposed Data API schemas. Only public catalog data belongs in the two catalog tables. Every field in a published row is readable.
- The [submit function](intake.md) is included for testing only. Verify input, role availability and anti-spam checks server-side. Save the submission and its email queue entry together. Keep visitor data out of public catalog rows. The visitor should receive a reference only after the transaction commits.
- The optional [media migration](media.md) adds a public bucket for marketing images. The catalog migration alone grants no upload access. Keep CVs and private documents out of public storage.

## Prepare a fresh staging project

1. Use a company-controlled hosted Supabase project. Review available regions, backup options, data retention and costs before adding personal data. No local MySQL, Postgres server or Docker installation is required.
2. Disable public Auth signup. Invite the initial editor through Auth. Require staff MFA before production. Keep server credentials and database passwords outside Git and Vite. When the frontend integration is enabled, only the project URL and publishable key belong in browser settings. Update the static host's connect-src policy for that exact project origin then.
3. Apply **all eight** files in [migrations](migrations/) once, in ascending filename order. The sequence is catalog, submission workflows, catalog read policies, intake limits, staff dashboard, media and content, staff MFA, then service categories. Use one migration workflow throughout. If a database already exists, compare its migration history before applying missing files. The original catalog migration was renamed from 20261226000100 to match the hosted version.
4. For a fresh staging catalog, generate both private draft imports with Node.js 24 from the repository root. These commands only write local files. Review the SQL and run it in the intended hosted SQL Editor. Skip sample data on a production project unless specifically approved.

```sh
node supabase/catalog-import.mjs
node supabase/content-import.mjs
```

The ignored files `supabase/catalog-import.sql` and `supabase/content-import.sql` insert unpublished rows and skip existing IDs. Repeating them will not update existing drafts. Review the six sample openings with HR before publishing any. The company profile is separate. Its first save makes the contact information publicly readable.

5. Complete the [MFA setup](dashboard.md#authenticator-setup) before granting privileges. Grant access using the editor's verified UUID from Auth. Replace the placeholder before executing. Remove the row to revoke editing rights without deleting the account.

```sql
insert into private.site_editors (user_id)
values ('EDITOR_UUID'::uuid) on conflict do nothing;
```

## Read-only database review

Run [readiness.sql](tests/readiness.sql) in the SQL Editor of the intended project after migrations. It reports access grants, row security, anonymous listing policies, MFA configuration markers, editor enrollment, revision triggers, media settings and two publication prerequisites. Investigate any REVIEW result. A new private project should fail the two publication checks until approval. Missing tables or functions may cause a SQL error, in which case compare the migration history first.

This checks configuration only. Verify sign-in, MFA, staff permissions and public responses separately. Never use the rollback tests below against production.

## Verify before integration

Run the [catalog checks](tests/catalog.sql) and [workflow checks](tests/workflows.sql) separately as postgres, each as one script in a staging project with the default catalog and an empty inbox. They create temporary test identities inside a transaction, exercise permissions and roll back. Expect a success result from each script and no remaining test records. Verify catalog counts after testing.

```sql
select 'services' as catalog, count(*) as total, count(*) filter (where published) as live from public.services
union all
select 'jobs', count(*), count(*) filter (where published) from public.job_openings;
```

An unedited import has 37 services and six jobs, both with zero live rows. The separate library import adds 43 projects, 16 equipment listings, eight industries and 29 clients. Together these make 139 private drafts. Test again through the hosted Data API with real Auth sessions before switching the website over. SQL role checks alone do not verify network or authentication configuration.
