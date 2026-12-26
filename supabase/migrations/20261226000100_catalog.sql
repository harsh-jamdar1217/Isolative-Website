-- Run on an empty hosted Supabase project. No data or credentials are seeded here.
begin;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

create table private.site_editors (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table private.site_editors enable row level security;
revoke all on private.site_editors from public, anon, authenticated;

-- Resolve membership as the table owner. Never accept an ID from the caller.
create function private.is_site_editor() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from private.site_editors where user_id = auth.uid())
$$;
revoke all on function private.is_site_editor() from public, anon, authenticated;
grant execute on function private.is_site_editor() to authenticated;

create table public.services (
  id text primary key check (id ~ '^[a-z0-9-]{1,100}$'),
  display_order integer not null check (display_order >= 0),
  number text not null,
  title text not null check (length(trim(title)) between 2 and 200),
  category text not null check (category in ('transformer','protection','switchgear','advanced','solar')),
  category_label text not null,
  icon_name text not null,
  short_description text not null,
  importance text not null,
  detailed_overview text not null,
  key_activities text[] not null,
  image_url text not null default '',
  image_alt text not null default '',
  published boolean not null default false
);

create table public.job_openings (
  id text primary key check (id ~ '^[a-z0-9-]{1,100}$'),
  display_order integer not null check (display_order >= 0),
  position text not null check (length(trim(position)) between 2 and 150),
  experience text not null,
  location text not null,
  employment_type text not null,
  short_description text not null,
  key_responsibilities text[] not null,
  published boolean not null default false
);

alter table public.services enable row level security;
alter table public.job_openings enable row level security;
revoke all on public.services, public.job_openings from public, anon, authenticated;
grant select on public.services, public.job_openings to anon, authenticated;
grant insert, update, delete on public.services, public.job_openings to authenticated;

create policy read_published on public.services
  for select to anon, authenticated using (published);
create policy read_published on public.job_openings
  for select to anon, authenticated using (published);
create policy manage_catalog on public.services
  for all to authenticated using ((select private.is_site_editor()))
  with check ((select private.is_site_editor()));
create policy manage_catalog on public.job_openings
  for all to authenticated using ((select private.is_site_editor()))
  with check ((select private.is_site_editor()));

commit;
