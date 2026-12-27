-- Isolated staging only. All content edits roll back. Storage access is tested with a local schema fixture.
begin;
select set_config('test.editor_id',gen_random_uuid()::text,true);
select set_config('test.sales_id',gen_random_uuid()::text,true);
insert into auth.users(id) values(current_setting('test.editor_id')::uuid),(current_setting('test.sales_id')::uuid);
insert into private.site_editors values(current_setting('test.editor_id')::uuid);
insert into private.inbox_staff values(current_setting('test.sales_id')::uuid,'sales');
set local role authenticated;
select set_config('request.jwt.claims','{"aal":"aal2"}',true);
select set_config('request.jwt.claim.sub',current_setting('test.editor_id'),true);
do $$
begin
  insert into public.site_entries(kind,id,title,data) values('client','test-logo','QA client','{"sector":"industrial","sectorLabel":"Industry"}');
  update public.site_entries set published=true where kind='client' and id='test-logo' and revision=1;
  if not found then raise exception 'Editor publish failed';end if;
  delete from public.site_entries where kind='client' and id='test-logo' and revision=1;
  if found then raise exception 'Stale delete';end if;
  begin
    update public.site_entries set image_path='https://example.org/bad.svg' where kind='client' and id='test-logo';
    raise exception 'Invalid asset accepted';
  exception when check_violation then null;end;
  begin
    update public.site_entries set data='{"sector":null,"sectorLabel":"Industry"}'
      where kind='client' and id='test-logo';
    raise exception 'Missing sector accepted';
  exception when check_violation then null;end;
  insert into public.site_entries(kind,id,title,data,published)
    values('banner','about','Test heading','{"kicker":"Test","subtitle":"Test copy"}',true)
    on conflict(kind,id) do update set published=true;
  update public.site_entries set published=false where kind='client' and id='test-logo';
end $$;
set local role anon;
do $$
begin
 if not exists(select from public.site_entries where kind='banner' and id='about')
 then raise exception 'Visitor cannot read published banner';end if;
 if exists(select from public.site_entries where not published) or has_table_privilege('public.site_entries','insert,update,delete')
 then raise exception 'Visitor privileges';end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('test.sales_id'),true);
do $$
begin
  if exists(select from public.site_entries where not published) then raise exception 'Sales sees draft';end if;
  update public.site_entries set published=false;
  if found then raise exception 'Sales can edit';end if;
  begin
    insert into public.site_entries(kind,id,title,data) values('client','sales-test','QA client','{"sector":"industrial","sectorLabel":"Industry"}');
    raise exception 'Sales can create';
  exception when insufficient_privilege then null;end;
end $$;
rollback;
