# Hosted Supabase setup

This directory prepares the catalog for a cloud deployment. The public site currently reads frontend/src/data/site.json. The migration does not connect the browser to Supabase, provision resources or change the static site.

## Architecture

- Keep static assets and pages on a static host such as Cloudflare Pages. Use the hosted Supabase Data API for published services and vacancies once connected. Order by display_order and then id. Preserve the existing slug when editing. Treat an empty result as intentional, especially when recruitment closes.
- Use Supabase Auth for staff invitations. An authenticated user needs a separate entry in private.site_editors to manage the catalog. Keep that schema outside the exposed Data API schemas. Only public catalog data belongs in the two catalog tables. Every field in a published row is readable.
- In later phases use Edge Functions for enquiry, quotation and application intake. Verify input, role availability and anti-spam checks server-side. Save the submission and its email queue entry together. Keep visitor data out of public catalog rows. The visitor should receive a reference only after the transaction commits.
- Use Supabase Storage for future uploads. Public marketing photos and private CVs require separate policies and buckets. No upload access is granted by this migration.

## Prepare staging

1. Use a company-controlled hosted Supabase project. Review available regions, backup options, data retention and costs before adding personal data. No local MySQL, Postgres server or Docker installation is required.
2. Disable public Auth signup. Invite the initial editor through Auth. Require staff MFA before production. Keep server credentials and database passwords outside Git and Vite. When the frontend integration is enabled, only the project URL and publishable key belong in browser settings. Update the static host's connect-src policy for that exact project origin then.
3. On a fresh project run [the catalog migration](migrations/20261226000100_catalog.sql) once in the SQL Editor as the project owner. If using CLI-managed migrations instead, apply the file through that workflow only.
4. Run the following from the repository root with Node.js 24. It only generates SQL. Review the generated file and run its contents in the hosted SQL Editor.

```sh
node supabase/catalog-import.mjs
```

The generated supabase/catalog-import.sql is ignored by Git. New records default to unpublished. Repeating the import skips existing IDs and preserves edits. Review the six starting vacancies with HR before enabling them. The current static site continues to show the original listings until changed separately.

5. Grant access using the editor's verified UUID from Auth. Replace the placeholder before executing. Remove the row to revoke editing rights without deleting the account.

```sql
insert into private.site_editors (user_id)
values ('EDITOR_UUID'::uuid) on conflict do nothing;
```

## Verify before integration

Use a separate ordinary Auth test account on staging. In one SQL Editor execution prepend these two lines to [the rollback test](tests/catalog.sql) after replacing the UUIDs. Use an isolated staging project with the original import. The test changes visibility within a transaction and rolls it back.

```sql
set test.editor_id = 'EDITOR_UUID';
set test.member_id = 'NON_EDITOR_UUID';
```

Expect no exceptions. The test checks editor access, draft visibility, visitor privileges, member writes and editor enrollment. Confirm draft counts afterwards on a fresh import.

```sql
select 'services' as catalog, count(*) as total, count(*) filter (where published) as live from public.services
union all
select 'jobs', count(*), count(*) filter (where published) from public.job_openings;
```

Expected totals are 26 services and 6 jobs, both with zero live rows. Test again through the hosted Data API with real Auth sessions before switching the website over. SQL role checks alone do not verify network or authentication configuration.
