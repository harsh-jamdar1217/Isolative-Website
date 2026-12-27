-- The dashboard uses the visitor's own staff JWT. Private tables stay outside the Data API.
create function public.staff_access() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'editor', private.is_site_editor(),
    'sales', exists(select from private.inbox_staff where team='sales'),
    'hr', exists(select from private.inbox_staff where team='hr')
  )
$$;

-- RLS limits both search and pagination to assigned inboxes.
create function public.staff_inbox(p_kind text, p_status text default null, p_search text default '',
  p_before timestamptz default null, p_before_reference text default null)
returns table (reference text, kind text, subject text, full_name text, email text, phone text,
  message text, status text, created_at timestamptz, updated_at timestamptz)
language sql stable security invoker set search_path = '' as $$
  select s.reference,s.kind,s.subject,s.full_name,s.email,s.phone,s.message,s.status,s.created_at,s.updated_at
  from private.submissions s
  where s.kind = p_kind and s.team = case when p_kind='application' then 'hr' else 'sales' end
    and (p_status is null or s.status = p_status)
    and (p_search = '' or strpos(lower(concat_ws(' ',s.reference,s.subject,s.full_name,s.email)),
         lower(left(p_search,120))) > 0)
    and (p_before is null or (s.created_at,s.reference) < (p_before,p_before_reference))
  order by s.created_at desc,s.reference desc limit 26
$$;
revoke all on function public.staff_access, public.staff_inbox from public,anon,service_role;
grant execute on function public.staff_access, public.staff_inbox to authenticated;

-- One public company profile. The bundled values apply until the first save.
create table public.company_profile (
  id text primary key check(id='main'),
  company text not null check (length(trim(company)) between 2 and 140),
  tagline text not null check (length(trim(tagline)) between 2 and 140),
  address text not null check (length(trim(address)) between 5 and 500),
  phone text not null check (phone ~ '^[+]?[0-9 ()-]{7,32}$'),
  alternate text not null default '' check (alternate ~ '^[+0-9 /()-]{0,64}$'),
  whatsapp text not null check (whatsapp ~ '^[+]?[0-9 ]{7,32}$' and replace(whatsapp,' ','') ~ '^[+]?[0-9]{7,15}$'),
  email text not null,
  hr_email text not null,
  other_email text not null default '',
  maps text not null check (maps ~ '^https://(maps[.]app[.]goo[.]gl/|www[.]google[.]com/maps/|maps[.]google[.]com/)[^[:space:]]+$'),
  linkedin text not null check (linkedin ~ '^https://(www[.])?linkedin[.]com/company/[^[:space:]]+$'),
  introduction text not null check(length(trim(introduction)) between 5 and 220),
  revision integer not null default 1,
  check (email ~ '^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+[.][a-zA-Z]{2,63}$'),
  check (hr_email ~ '^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+[.][a-zA-Z]{2,63}$'),
  check (other_email='' or other_email ~ '^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+[.][a-zA-Z]{2,63}$')
);
alter table public.company_profile enable row level security;
revoke all on public.company_profile from public,anon,authenticated;
grant select on public.company_profile to anon,authenticated;
grant insert,update on public.company_profile to authenticated;
create policy public_profile on public.company_profile for select to anon,authenticated using (true);
create policy add_profile on public.company_profile for insert to authenticated
  with check ((select private.is_site_editor()));
create policy edit_profile on public.company_profile for update to authenticated
  using ((select private.is_site_editor())) with check ((select private.is_site_editor()));

-- The admin client includes revision in every update and delete predicate.
alter table public.services add column revision integer not null default 1;
alter table public.job_openings add column revision integer not null default 1;
create function private.bump_revision() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.id <> old.id then raise exception 'Listing IDs are permanent' using errcode='22023'; end if;
  new.revision := old.revision + 1;
  return new;
end $$;
revoke all on function private.bump_revision from public,anon,authenticated;
create trigger bump_revision before update on public.services for each row execute function private.bump_revision();
create trigger bump_revision before update on public.job_openings for each row execute function private.bump_revision();
create trigger bump_revision before update on public.company_profile for each row execute function private.bump_revision();
