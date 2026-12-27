-- Run as postgres in one transaction on a staging project with the default catalog.
-- All test identities, catalog edits, messages and deliveries roll back together.
begin;
do $$
begin
  if exists(select 1 from private.submissions) then raise exception 'Requires an empty staging inbox'; end if;
  if not exists(select 1 from public.services where id = 'transformer-tan-delta')
    or not exists(select 1 from public.job_openings where id = 'sr-testing-engineer')
    then raise exception 'Import the catalog first'; end if;
  perform set_config('test.sales', gen_random_uuid()::text, true);
  perform set_config('test.hr', gen_random_uuid()::text, true);
  perform set_config('test.editor', gen_random_uuid()::text, true);
  perform set_config('test.request', gen_random_uuid()::text, true);
end $$;
insert into auth.users(id) values (current_setting('test.sales')::uuid),
  (current_setting('test.hr')::uuid),(current_setting('test.editor')::uuid);
insert into private.site_editors values(current_setting('test.editor')::uuid);
insert into private.inbox_staff values(current_setting('test.sales')::uuid,'sales'),
  (current_setting('test.hr')::uuid,'hr');
update public.services set published = false where id='transformer-tan-delta';
update public.job_openings set published = false where id='sr-testing-engineer';

set local role anon;
do $$
begin
  if has_schema_privilege('private','usage') or exists(
    select from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in
     ('record_submission','delivery_context','claim_submission_mail','finish_submission_mail','inbox_page','inbox_history','advance_submission')
     and has_function_privilege(p.oid,'execute'))
    then raise exception 'Visitor has inbox privileges'; end if;
end $$;

set local role service_role;
do $$
begin
  begin
    perform public.record_submission(gen_random_uuid(),'application','Test User','qa@example.org','Applying now',null,'sr-testing-engineer');
    raise exception 'Accepted closed role';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.record_submission(gen_random_uuid(),'quote','Test User','qa@example.org','Please quote',null,'transformer-tan-delta');
    raise exception 'Accepted draft service';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.record_submission(gen_random_uuid(),'enquiry','Test User','bad address','Please call',null,null,'General');
    raise exception 'Accepted bad address';
  exception when check_violation then null; end;
  begin
    perform public.record_submission(gen_random_uuid(),'quote','Test User','qa@example.org','Please call','123',null,'Test');
    raise exception 'Accepted bad phone';
  exception when check_violation then null; end;
  begin
    perform public.record_submission(gen_random_uuid(),'quote','Test User','qa@example.org','Please call',null,null,E'Test\nInjected');
    raise exception 'Accepted multiline subject';
  exception when check_violation then null; end;
  if exists(select from private.submissions) or exists(select from private.mail_outbox)
    then raise exception 'Invalid input left records'; end if;
end $$;
reset role;
update public.services set published = true where id='transformer-tan-delta';
update public.job_openings set published = true, position = 'Test Engineer' where id='sr-testing-engineer';
set local role service_role;
do $$
declare
  q text := public.record_submission(current_setting('test.request')::uuid,'quote','Test User','qa@example.org',
    'Please quote','+91 98765 43210','transformer-tan-delta');
  e text := public.record_submission(gen_random_uuid(),'enquiry','Test User','qa@example.org',
    'Please contact me',null,null,'General testing');
  a text := public.record_submission(gen_random_uuid(),'application','Test User','qa@example.org',
    'Applying now',null,'sr-testing-engineer');
begin
  if q !~ '^IE-Q-[A-F0-9]{12}$' or e !~ '^IE-ENQ-[A-F0-9]{12}$' or a !~ '^IE-APP-SR-TESTING-ENGINEER-[A-F0-9]{12}$'
    then raise exception 'Incorrect references'; end if;
  perform set_config('test.quote', q,true);
  perform set_config('test.application',a,true);
  begin
    perform public.record_submission(current_setting('test.request')::uuid,'quote','Another Person','qa@example.org',
      'Please quote','+91 98765 43210','transformer-tan-delta');
    raise exception 'Allowed request key reuse';
  exception when unique_violation then null; end;
end $$;
reset role;
update public.services set published = false where id='transformer-tan-delta';
update public.job_openings set position = 'Renamed',published=false where id='sr-testing-engineer';
set local role service_role;
do $$
begin
  begin
    perform public.record_submission(gen_random_uuid(),'enquiry','Test User','QA@example.org','Please call',null,null,'General');
    raise exception 'Address limit missing';
  exception when sqlstate 'PT429' then null; end;
  if public.record_submission(current_setting('test.request')::uuid,'quote','Test User','qa@example.org',
     'Please quote','+91 98765 43210','transformer-tan-delta') <> current_setting('test.quote')
     or (select count(*) from private.submissions) <> 3 or (select count(*) from private.mail_outbox) <> 6
     or (select count(*) from private.submission_events) <> 3 then raise exception 'Retry duplicated data'; end if;
end $$;

set local role authenticated;
select set_config('request.jwt.claims','{"aal":"aal2"}',true);
select set_config('request.jwt.claim.sub',current_setting('test.editor'),true);
do $$
begin
  if not private.is_site_editor() or exists(select from public.inbox_page('sales'))
    or exists(select from public.inbox_page('hr')) or exists(select from private.submission_events)
    or has_table_privilege('private.inbox_staff','insert,update,delete')
    or has_table_privilege('private.mail_outbox','select,insert,update,delete')
    or has_column_privilege('private.submissions','email','update')
    or exists(select from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in
       ('record_submission','delivery_context','claim_submission_mail','finish_submission_mail') and has_function_privilege(p.oid,'execute'))
    then raise exception 'Editor has inbox or worker access'; end if;
end $$;
select set_config('request.jwt.claim.sub',current_setting('test.sales'),true);
do $$
declare q text := current_setting('test.quote');
begin
  if (select count(*) from public.inbox_page('sales','new')) <> 2 or exists(select from public.inbox_page('hr'))
    or exists(select from public.inbox_history(current_setting('test.application')))
    then raise exception 'Sales access incorrect'; end if;
  begin
    perform public.advance_submission(current_setting('test.application'),'new','reviewing');
    raise exception 'Sales updated HR';
  exception when no_data_found then null; end;
  begin
    perform public.advance_submission(q,'new','won');
    raise exception 'Skipped required steps';
  exception when invalid_parameter_value then null; end;
  perform public.advance_submission(q,'new','contacted');
  begin
    perform public.advance_submission(q,'new','closed');
    raise exception 'Stale update succeeded';
  exception when no_data_found then null; end;
  perform public.advance_submission(q,'contacted','quoted');
  perform public.advance_submission(q,'quoted','won');
  if (select count(*) from public.inbox_history(q) where actor=auth.uid()) <> 3 then raise exception 'Missing audit'; end if;
end $$;
select set_config('request.jwt.claim.sub',current_setting('test.hr'),true);
do $$
declare a text := current_setting('test.application');
begin
  if exists(select from public.inbox_page('sales')) or (select count(*) from public.inbox_page('hr')) <> 1
    or not exists(select from public.inbox_page('hr') where subject='Test Engineer')
    then raise exception 'HR scope or job snapshot incorrect'; end if;
  perform public.advance_submission(a,'new','reviewing');
  perform public.advance_submission(a,'reviewing','shortlisted');
  perform public.advance_submission(a,'shortlisted','interview');
  perform public.advance_submission(a,'interview','hired');
  if (select count(*) from public.inbox_history(a)) <> 5 then raise exception 'Missing HR history'; end if;
end $$;

reset role;
delete from private.inbox_staff where user_id=current_setting('test.hr')::uuid;
set local role authenticated;
do $$
begin
  if exists(select from public.inbox_page('hr')) then raise exception 'Revocation ineffective'; end if;
end $$;
reset role;
update private.mail_outbox set available_at = now() - interval '1 minute';
set local role service_role;
do $$
declare m record; n int:=0;
begin
  loop
    select * into m from public.claim_submission_mail();
    exit when not found;
    n := n + 1;
    if n > 6 or (m.audience='visitor') <> (m.visitor_email is not null) or m.attempt <> 1
       or public.finish_submission_mail(m.delivery_id,gen_random_uuid(),true)
       then raise exception 'Bad claim or lease'; end if;
    if exists(select from public.delivery_context(m.delivery_id,gen_random_uuid()))
       or not exists(select from public.delivery_context(m.delivery_id,m.lease) d
          where (d.email is not null) = (m.audience='team') and (d.message is not null) = (m.audience='team'))
       then raise exception 'Bad delivery context'; end if;
    if not public.finish_submission_mail(m.delivery_id,m.lease,n>1)
      then raise exception 'Completion failed'; end if;
    if public.finish_submission_mail(m.delivery_id,m.lease,true) then raise exception 'Lease reused'; end if;
  end loop;
  if n <> 6 or (select count(*) from private.mail_outbox where sent_at is not null) <> 5
    then raise exception 'Incorrect delivery count'; end if;
  update private.mail_outbox set available_at=now()-interval '1 minute',attempts=4 where sent_at is null;
  select * into m from public.claim_submission_mail();
  if m.attempt is distinct from 5 or not public.finish_submission_mail(m.delivery_id,m.lease,false)
    then raise exception 'Retry missing'; end if;
  if (select count(*) from private.mail_outbox where failed_at is not null) <> 1
    then raise exception 'Retry limit missing'; end if;
end $$;
reset role;
set local role service_role;
do $$
begin
  for i in 4..30 loop
    perform public.record_submission(gen_random_uuid(),'enquiry','Test User','qa'||i||'@example.org','Please call',null,null,'General');
  end loop;
  begin
    perform public.record_submission(gen_random_uuid(),'enquiry','Test User','other@example.org','Please call',null,null,'General');
    raise exception 'Site limit missing';
  exception when sqlstate 'PT429' then null; end;
end $$;
reset role;
select 'workflow checks passed' as result;
rollback;
