-- Apply atomically after the catalog migration. The private schema stays outside PostgREST.
-- Only the server receives intake and delivery privileges. Staff use their own Auth JWT.
create table private.inbox_staff (
  user_id uuid not null references auth.users(id) on delete cascade,
  team text not null check (team in ('sales','hr')),
  primary key (user_id, team)
);

create table private.submissions (
  request_id uuid primary key,
  reference text not null unique,
  kind text not null check (kind in ('enquiry','quote','application')),
  team text generated always as
    (case when kind = 'application' then 'hr' else 'sales' end) stored,
  full_name text not null check (length(full_name) between 2 and 120 and full_name !~ '[[:cntrl:]]'),
  email text not null check (length(email) <= 254 and
    email ~ '^[^@[:space:][:cntrl:],;<>]+@([a-zA-Z0-9-]+[.])+[a-zA-Z]{2,63}$'),
  phone text check (length(phone) <= 32 and phone ~ '^[+]?[0-9 ()-]+$'
    and length(regexp_replace(phone,'[^0-9]','','g')) between 7 and 15),
  message text not null check (length(message) between 5 and 4000 and message ~ '[^[:space:]]'),
  -- Snapshots survive withdrawing, renaming or deleting the original catalog record.
  catalog_id text,
  subject text not null check (length(subject) between 2 and 200 and subject !~ '[[:cntrl:]]'),
  check (kind <> 'application' or catalog_id is not null),
  status text not null default 'new',
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp(),
  check (status = 'new' or case when kind = 'application'
    then status in ('reviewing','shortlisted','interview','hired','rejected','withdrawn')
    else status in ('contacted','quoted','won','closed') end)
);
create index submissions_inbox on private.submissions(team, created_at desc, reference desc);
create index submissions_by_status on private.submissions(team, status, created_at desc, reference desc);

create table private.submission_events (
  reference text not null references private.submissions(reference) on delete cascade,
  status text not null,
  actor uuid,
  occurred_at timestamptz not null default clock_timestamp(),
  primary key (reference,status)
);

-- No duplicate contact data or rendered email bodies. One stable delivery ID per recipient.
create table private.mail_outbox (
  delivery_id uuid primary key default gen_random_uuid(),
  reference text not null references private.submissions(reference) on delete cascade,
  audience text not null check (audience in ('visitor','team')),
  unique (reference,audience),
  attempts integer not null default 0 check (attempts between 0 and 5),
  available_at timestamptz not null default clock_timestamp(),
  lease uuid,
  sent_at timestamptz,
  failed_at timestamptz,
  check (sent_at is null or failed_at is null)
);
create index mail_due on private.mail_outbox(available_at, delivery_id)
  where sent_at is null and failed_at is null;

alter table private.inbox_staff enable row level security;
alter table private.submissions enable row level security;
alter table private.submission_events enable row level security;
alter table private.mail_outbox enable row level security;
revoke all on private.inbox_staff, private.submissions, private.submission_events, private.mail_outbox
  from public, anon, authenticated, service_role;
grant usage on schema private to service_role;
grant select (id, title, published) on public.services to service_role;
grant select (id, position, published) on public.job_openings to service_role;
grant select, insert on private.submissions, private.submission_events to service_role;
grant select, insert, update on private.mail_outbox to service_role;

grant select on private.inbox_staff, private.submissions, private.submission_events to authenticated;
grant update (status,updated_at) on private.submissions to authenticated;
grant insert (reference,status,actor) on private.submission_events to authenticated;
create policy own_teams on private.inbox_staff for select to authenticated
  using (user_id = (select auth.uid()));
create policy read_inbox on private.submissions for select to authenticated
  using (team in (select team from private.inbox_staff));
create policy update_inbox on private.submissions for update to authenticated
  using (team in (select team from private.inbox_staff))
  with check (team in (select team from private.inbox_staff));
create policy read_history on private.submission_events for select to authenticated
  using (exists (select 1 from private.submissions s where s.reference = submission_events.reference));
create policy append_history on private.submission_events for insert to authenticated
  with check (actor = (select auth.uid()) and exists (
    select 1 from private.submissions s where s.reference = submission_events.reference
      and s.status = submission_events.status));

-- Require the same request UUID on retries. Reject reuse with different details.
create function public.record_submission(
  p_request_id uuid, p_kind text, p_full_name text, p_email text, p_message text,
  p_phone text default null, p_catalog_id text default null, p_subject text default null
) returns text language plpgsql security invoker set search_path = '' as $$
declare
  prior private.submissions%rowtype;
  topic text := nullif(btrim(p_subject),'');
  ref text;
begin
  if p_request_id is null or p_kind is null or p_kind not in ('enquiry','quote','application')
      or (p_catalog_id is not null and topic is not null)
      or (p_catalog_id is null and (p_kind = 'application' or topic is null)) then
    raise exception 'Invalid submission type or subject' using errcode = '22023';
  end if;
  p_full_name := btrim(p_full_name);
  p_email := btrim(p_email);
  p_message := btrim(p_message);
  p_phone := nullif(btrim(p_phone),'');
  perform pg_advisory_xact_lock(hashtextextended(p_request_id::text,0));
  select * into prior from private.submissions where request_id = p_request_id;
  if found then
    if (prior.kind, prior.full_name, prior.email, prior.message, prior.phone, prior.catalog_id)
        is distinct from (p_kind, p_full_name, p_email, p_message, p_phone, p_catalog_id)
        or (p_catalog_id is null and topic is distinct from prior.subject) then
      raise exception 'Request ID already used' using errcode = '23505';
    end if;
    return prior.reference;
  end if;

  if p_kind = 'application' then
    select position into topic from public.job_openings where id = p_catalog_id and published;
  elsif p_catalog_id is not null then
    select title into topic from public.services where id = p_catalog_id and published;
  end if;
  if topic is null then
    raise exception 'Listing is unavailable' using errcode = '22023';
  end if;
  ref := 'IE-' || case p_kind when 'application' then 'APP-' || upper(p_catalog_id)
    when 'quote' then 'Q' else 'ENQ' end || '-' || upper(left(replace(gen_random_uuid()::text,'-',''),12));
  insert into private.submissions(request_id,reference,kind,full_name,email,phone,message,catalog_id,subject)
    values (p_request_id,ref,p_kind,p_full_name,p_email,p_phone,p_message,p_catalog_id,topic);
  insert into private.submission_events(reference,status) values (ref,'new');
  insert into private.mail_outbox(reference,audience) values (ref,'visitor'),(ref,'team');
  return ref;
end $$;
revoke all on function public.record_submission from public, anon, authenticated;
grant execute on function public.record_submission to service_role;

-- Staff access is evaluated by RLS on every call. Keyset pagination keeps page boundaries stable.
create function public.inbox_page(p_team text, p_status text default null,
  p_before timestamptz default null, p_before_reference text default null)
returns table (reference text, kind text, subject text, full_name text, email text, phone text,
  message text, status text, created_at timestamptz, updated_at timestamptz)
language sql stable security invoker set search_path = '' as $$
  select s.reference,s.kind,s.subject,s.full_name,s.email,s.phone,s.message,s.status,s.created_at,s.updated_at
  from private.submissions s
  where s.team = p_team and (p_status is null or s.status = p_status)
    and (p_before is null or (s.created_at,s.reference) < (p_before,p_before_reference))
  order by s.created_at desc,s.reference desc limit 50
$$;

create function public.inbox_history(p_reference text)
returns table (status text, actor uuid, occurred_at timestamptz)
language sql stable security invoker set search_path = '' as $$
  select e.status,e.actor,e.occurred_at from private.submission_events e
  where e.reference = p_reference order by e.occurred_at
$$;

create function public.advance_submission(p_reference text, p_expected text, p_next text)
returns void language plpgsql security invoker set search_path = '' as $$
declare current_kind text;
begin
  select kind into current_kind from private.submissions
    where reference = p_reference and status = p_expected for update;
  if not found then
    raise exception 'Record unavailable or status changed' using errcode = 'P0002';
  end if;
  if p_next is null or not (case when current_kind = 'application' then
      (p_expected in ('new','reviewing','shortlisted','interview') and p_next in ('rejected','withdrawn'))
      or (p_expected,p_next) in (('new','reviewing'),('reviewing','shortlisted'),
        ('shortlisted','interview'),('interview','hired'))
    else
      (p_expected in ('new','contacted','quoted') and p_next = 'closed')
      or (p_expected,p_next) in (('new','contacted'),('contacted','quoted'),('quoted','won'))
    end) then
    raise exception 'Invalid status transition' using errcode = '22023';
  end if;
  update private.submissions set status = p_next, updated_at = clock_timestamp() where reference = p_reference;
  insert into private.submission_events(reference,status,actor) values(p_reference,p_next,auth.uid());
end $$;
revoke all on function public.inbox_page, public.inbox_history, public.advance_submission
  from public, anon, service_role;
grant execute on function public.inbox_page, public.inbox_history, public.advance_submission to authenticated;

-- A worker leases one delivery. An expired lease can be replaced without waiting for another worker.
create function public.claim_submission_mail()
returns table (delivery_id uuid, lease uuid, audience text, reference text, kind text,
  team text, subject text, visitor_email text, attempt integer)
language plpgsql security invoker set search_path = '' as $$
begin
  update private.mail_outbox m set failed_at = clock_timestamp(), lease = null
    where m.attempts = 5 and m.sent_at is null and m.failed_at is null and m.available_at <= statement_timestamp();
  return query
    with due as (
      select m.delivery_id from private.mail_outbox m
      where m.sent_at is null and m.failed_at is null and m.attempts < 5 and m.available_at <= statement_timestamp()
      order by m.available_at,m.delivery_id limit 1 for update skip locked
    ), claimed as (
      update private.mail_outbox m set lease = gen_random_uuid(), attempts = m.attempts + 1,
        available_at = clock_timestamp() + interval '5 minutes'
      from due where m.delivery_id = due.delivery_id returning m.*
    )
    select c.delivery_id,c.lease,c.audience,c.reference,s.kind,s.team,s.subject,
      case when c.audience = 'visitor' then s.email end,c.attempts
    from claimed c join private.submissions s on s.reference = c.reference;
end $$;

create function public.finish_submission_mail(p_delivery_id uuid, p_lease uuid, p_sent boolean)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  update private.mail_outbox m set lease = null,
    sent_at = case when p_sent then clock_timestamp() end,
    failed_at = case when not p_sent and m.attempts = 5 then clock_timestamp() end,
    available_at = clock_timestamp() + interval '1 minute' * power(2,m.attempts - 1)
  where m.delivery_id = p_delivery_id and m.lease = p_lease and p_sent is not null
    and m.sent_at is null and m.failed_at is null and m.available_at > clock_timestamp();
  return found;
end $$;
revoke all on function public.claim_submission_mail, public.finish_submission_mail from public, anon, authenticated;
grant execute on function public.claim_submission_mail, public.finish_submission_mail to service_role;
