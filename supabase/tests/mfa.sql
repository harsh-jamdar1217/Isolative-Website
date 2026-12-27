-- Staging fixture. One identity with both memberships and a private enquiry.
begin;
select set_config('test.staff',gen_random_uuid()::text,true);
insert into auth.users(id) values(current_setting('test.staff')::uuid);
insert into private.site_editors values(current_setting('test.staff')::uuid);
insert into private.inbox_staff values(current_setting('test.staff')::uuid,'sales');
insert into public.site_entries(kind,id,title,data) values
  ('client','mfa-draft','Test','{"sector":"industrial","sectorLabel":"Test"}');
set local role service_role;
select public.record_submission(gen_random_uuid(),'quote','QA','test@example.org','Sample quote',null,null,'Test');
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('test.staff'),true);
do $$
declare claims text;
begin
  foreach claims in array array['{}','{"aal":"aal1"}'] loop
    perform set_config('request.jwt.claims',claims,true);
    if public.staff_access() <> '{"sales":false,"editor":false,"hr":false}'::jsonb
       or exists(select from private.submissions)
       or exists(select from private.submission_events)
       or exists(select from public.site_entries where id='mfa-draft')
       or exists(select from public.services where not published)
    then raise exception 'Weak session received staff data';end if;
    update public.site_entries set published=true where id='mfa-draft';
    if found then raise exception 'Weak session published content';end if;
    begin
      insert into public.site_entries(kind,id,title,data) values
        ('client','mfa-create','Test','{"sector":"industrial","sectorLabel":"Test"}');
      raise exception 'Weak session created content';
    exception when insufficient_privilege then null;end;
  end loop;
  perform set_config('request.jwt.claims','{"aal":"aal2"}',true);
  if public.staff_access() <> '{"sales":true,"editor":true,"hr":false}'::jsonb
     or not exists(select from private.submissions where subject='Test')
  then raise exception 'Verified staff denied';end if;
  update public.site_entries set published=true where id='mfa-draft';
  if not found then raise exception 'Verified editor denied';end if;
end $$;
rollback;
