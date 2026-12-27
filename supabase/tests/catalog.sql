-- Staging only. Run as postgres with the default catalog in a single transaction.
begin;
select set_config('test.editor_id',gen_random_uuid()::text,true);
select set_config('test.member_id',gen_random_uuid()::text,true);
insert into auth.users(id) values(current_setting('test.editor_id')::uuid),(current_setting('test.member_id')::uuid);
insert into private.site_editors values(current_setting('test.editor_id')::uuid);
select set_config('request.jwt.claim.sub', current_setting('test.editor_id'), true);
set local role authenticated;
select set_config('request.jwt.claims','{"aal":"aal2"}',true);
do $$
begin
  if not private.is_site_editor() then raise exception 'Expected editor'; end if;
  insert into public.job_openings
    select 'qa-opening-' || auth.uid(), display_order, position, experience, location, employment_type,
      short_description, key_responsibilities, false from public.job_openings limit 1;
  delete from public.job_openings where id='qa-opening-' || auth.uid();
  if not found then raise exception 'Editor cannot manage openings'; end if;
  update public.services set published = (id = 'transformer-tan-delta');
  update public.job_openings set published = (id = 'sr-testing-engineer');
  if (select count(*) from public.services) < 2 or (select count(*) from public.job_openings) < 2
    then raise exception 'Import the catalog first'; end if;
end $$;

set local role anon;
do $$
begin
  if (select count(*) from public.services) <> 1 or (select count(*) from public.job_openings) <> 1
    then raise exception 'Incorrect public visibility'; end if;
  if exists (select from public.services where not published) or
     exists (select from public.job_openings where not published)
    then raise exception 'Draft exposed'; end if;
  if has_table_privilege('public.services','INSERT,UPDATE,DELETE,TRUNCATE') or
     has_table_privilege('public.job_openings','INSERT,UPDATE,DELETE,TRUNCATE')
    then raise exception 'Visitor has write grants'; end if;
end $$;

reset role;
select set_config('request.jwt.claim.sub', current_setting('test.member_id'), true);
set local role authenticated;
do $$
begin
  if auth.uid() is null or private.is_site_editor() then raise exception 'Expected non-editor'; end if;
  if (select count(*) from public.services) <> 1 or (select count(*) from public.job_openings) <> 1
    then raise exception 'Member sees drafts'; end if;
  update public.services set published = false;
  if found then raise exception 'Member can edit services'; end if;
  delete from public.job_openings;
  if found then raise exception 'Member can remove jobs'; end if;
  begin
    insert into private.site_editors values (auth.uid());
    raise exception 'Member can grant themselves editor rights';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.job_openings
      select 'test-job', display_order, position, experience, location, employment_type,
        short_description, key_responsibilities, true from public.job_openings;
    raise exception 'Member can add jobs';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
select 'catalog checks passed' as result;
rollback;
