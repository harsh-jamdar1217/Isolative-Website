-- Staging only. Requires the imported service catalog and an empty test inbox.
begin;
select set_config('test.sales_id',gen_random_uuid()::text,true);
select set_config('test.hr_id',gen_random_uuid()::text,true);
select set_config('test.editor_id',gen_random_uuid()::text,true);
insert into auth.users(id) values(current_setting('test.sales_id')::uuid),
  (current_setting('test.hr_id')::uuid),(current_setting('test.editor_id')::uuid);
insert into private.inbox_staff values(current_setting('test.sales_id')::uuid,'sales'),
  (current_setting('test.hr_id')::uuid,'hr');
insert into private.site_editors values(current_setting('test.editor_id')::uuid);
update public.job_openings set published=true where id='sr-testing-engineer';
set local role service_role;
select public.record_submission(gen_random_uuid(),'quote','Sample buyer','buyer@example.org','Test quote',null,null,'High voltage');
select public.record_submission(gen_random_uuid(),'application','Sample applicant','test@example.org','QA application',null,'sr-testing-engineer');
set local role anon;
do $$
begin
  if has_function_privilege('public.staff_access()','EXECUTE') or
     has_function_privilege('public.staff_inbox(text,text,text,timestamptz,text)','EXECUTE') or
     has_table_privilege('public.company_profile','INSERT,UPDATE,DELETE') then raise exception 'Visitor privileges'; end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claims','{"aal":"aal2"}',true);
select set_config('request.jwt.claim.sub',current_setting('test.editor_id'),true);
do $$
declare version integer;
begin
  if public.staff_access() <> '{"editor":true,"sales":false,"hr":false}'::jsonb
    or exists(select from public.staff_inbox('application')) then raise exception 'Editor scope'; end if;
  insert into public.company_profile(id,company,tagline,address,phone,whatsapp,email,hr_email,maps,linkedin,introduction)
  values('main','Test','Sample','Test office','9876543210','9876543210','qa@example.org','hr@example.org',
    'https://maps.app.goo.gl/test','https://www.linkedin.com/company/example/','Testing company')
  on conflict(id) do update set company='Test';
  select revision into strict version from public.services where id='transformer-tan-delta';
  update public.services set number='11' where id='transformer-tan-delta' and revision=version;
  if not found then raise exception 'Editor write'; end if;
  delete from public.services where id='transformer-tan-delta' and revision=version;
  if found then raise exception 'Stale delete'; end if;
end $$;
select set_config('request.jwt.claim.sub',current_setting('test.sales_id'),true);
do $$
begin
  if public.staff_access() <> '{"editor":false,"sales":true,"hr":false}'::jsonb
    or exists(select from public.staff_inbox('application'))
    or not exists(select from public.staff_inbox('quote','new','BUYER@'))
    or exists(select from public.staff_inbox('quote','won','buyer')) then raise exception 'Sales scope'; end if;
  update public.company_profile set company='Forbidden';
  if found then raise exception 'Sales changed profile'; end if;
end $$;
select set_config('request.jwt.claim.sub',current_setting('test.hr_id'),true);
do $$
begin
  if public.staff_access() <> '{"editor":false,"sales":false,"hr":true}'::jsonb
    or exists(select from public.staff_inbox('quote'))
    or not exists(select from public.staff_inbox('application','new','sample')) then raise exception 'HR scope'; end if;
end $$;
set local role anon;
do $$
begin
  if not exists(select from public.company_profile where company='Test') then raise exception 'Profile not visible'; end if;
end $$;
rollback;
