-- Read-only. Run in the hosted SQL Editor after all eight migrations.
-- No visitor records, account identifiers, credentials or draft text are returned.
with expected(schema_name, table_name) as (
  values ('public','services'), ('public','job_openings'), ('public','site_entries'),
         ('public','company_profile'), ('private','site_editors'), ('private','inbox_staff'),
         ('private','submissions'), ('private','submission_events'), ('private','mail_outbox')
), relations as (
  select e.*, c.oid, c.relrowsecurity
  from expected e
  left join pg_namespace n on n.nspname = e.schema_name
  left join pg_class c on c.relnamespace = n.oid and c.relname = e.table_name and c.relkind = 'r'
), checks as (
  select 'Anonymous table grants and RLS' as check_name,
    bool_and(oid is not null and relrowsecurity
      and has_table_privilege('anon', oid, 'SELECT') = (schema_name = 'public')
      and not has_table_privilege('anon', oid, 'INSERT, UPDATE, DELETE, TRUNCATE')
      and not has_any_column_privilege('anon', oid, 'INSERT, UPDATE')
      and (schema_name = 'public' or not has_any_column_privilege('anon', oid, 'SELECT'))
    ) as passed from relations
  union all
  select 'Only published listings visible to anonymous readers',
    count(*) = 3 and count(distinct tablename) = 3
    and bool_and(cmd = 'SELECT' and qual = 'published' and permissive = 'PERMISSIVE')
  from pg_policies where schemaname = 'public' and tablename in ('services','job_openings','site_entries')
    and roles && array['anon','public']::name[]
  union all
  select 'Staff MFA policy markers',
    pg_get_functiondef('private.is_site_editor()'::regprocedure) like '%aal2%'
    and exists (select from pg_policies where schemaname = 'private' and tablename = 'inbox_staff'
      and policyname = 'require_inbox_mfa' and permissive = 'RESTRICTIVE' and qual like '%aal2%')
  union all
  select 'At least one editor with a verified authenticator',
    exists (select from private.site_editors e join auth.mfa_factors f using (user_id)
      where f.status = 'verified' and f.factor_type = 'totp')
  union all
  select 'Revision triggers on all four editable tables',
    count(distinct r.oid) = 4 from relations r join pg_trigger t on t.tgrelid = r.oid
    where r.schema_name = 'public' and t.tgfoid = 'private.bump_revision()'::regprocedure
      and t.tgenabled in ('O','A') and t.tgtype = 19 -- BEFORE UPDATE, FOR EACH ROW
  union all
  select 'Marketing bucket allows WebP up to 2 MiB',
    exists (select from storage.buckets where id = 'ie-public-media' and public
      and file_size_limit = 2097152 and allowed_mime_types = array['image/webp'])
  union all
  select 'Public company profile saved', exists(select from public.company_profile where id = 'main')
  union all
  select 'At least one published service', exists(select from public.services where published)
)
select check_name, case when passed then 'PASS' else 'REVIEW' end as result from checks
order by passed nulls first, check_name;
