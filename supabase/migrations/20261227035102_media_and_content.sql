-- Requires staff_dashboard and Supabase Storage. Use only for public marketing assets.
create table public.site_entries (
  kind text not null check (kind in ('project','equipment','client','industry','banner')),
  id text not null check (id ~ '^[a-z0-9-]{1,100}$' and id <> 'all'),
  title text not null check (length(trim(title)) between 1 and 180 and title !~ '[[:cntrl:]]'),
  display_order integer not null default 0 check (display_order >= 0),
  published boolean not null default false,
  image_path text not null default '',
  image_alt text not null default '' check (length(image_alt)<=240),
  data jsonb not null check (jsonb_typeof(data)='object' and octet_length(data::text)<=40000),
  revision integer not null default 1,
  primary key (kind,id),
  check (kind <> 'banner' or id in ('about','services','industries','equipment','projects','careers','contact')),
  check (kind not in ('equipment','industry') or image_path <> ''),
  check (image_path='' or image_path ~ '^/assets/(images|aistudio)/[a-zA-Z0-9_.-]+[.](webp|jpeg|jpg|png)$'
    or image_path ~ '^media/[a-f0-9-]{36}[.]webp$'),
  check (kind in ('client','banner') or image_path='' or trim(image_alt)<>''),
  check (case kind
    when 'project' then data ?& array['category','categoryLabel','location','capacityOrVoltage','scopeOfWork']
      and data->>'category' in ('msedcl','solar','substation','railway','sugar-cogen')
    when 'equipment' then data ?& array['number','manufacturer','category','group','shortPurpose','detailedUsage','applications','supportedTests','technicalNotes']
      and data->>'group' in ('transformer','breaker','insulation','ct','protection','grounding','withstand')
      and jsonb_typeof(data->'applications')='array' and jsonb_typeof(data->'supportedTests')='array'
    when 'industry' then data ?& array['number','tagline','description','voltageLevels','capabilities','equipmentTested']
      and jsonb_typeof(data->'capabilities')='array' and jsonb_typeof(data->'equipmentTested')='array'
    when 'client' then data ?& array['sector','sectorLabel']
      and data->>'sector' in ('power-oem','industrial','epc-infra','solar-renewable')
    when 'banner' then data ?& array['kicker','subtitle']
    else false end is true)
);
alter table public.site_entries enable row level security;
revoke all on public.site_entries from public,anon,authenticated;
grant select on public.site_entries to anon,authenticated;
grant insert, update, delete on public.site_entries to authenticated;
create policy published_entries on public.site_entries for select to anon using(published);
create policy member_entries on public.site_entries for select to authenticated
  using(published or (select private.is_site_editor()));
create policy add_entry on public.site_entries for insert to authenticated
  with check ((select private.is_site_editor()));
create policy change_entry on public.site_entries for update to authenticated
  using ((select private.is_site_editor())) with check ((select private.is_site_editor()));
create policy remove_entry on public.site_entries for delete to authenticated
  using ((select private.is_site_editor()));
create trigger bump_revision before update on public.site_entries
  for each row execute function private.bump_revision();

-- Objects are immutable. Publication applies to entries, not files in this public bucket.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
  values ('ie-public-media','ie-public-media',true,2097152,array['image/webp']);
create policy editor_media_insert on storage.objects for insert to authenticated
  with check (bucket_id='ie-public-media' and name ~ '^media/[0-9a-f-]{36}[.]webp$'
    and (select private.is_site_editor()));
create policy editor_media_list on storage.objects for select to authenticated
  using (bucket_id='ie-public-media' and (select private.is_site_editor()));
