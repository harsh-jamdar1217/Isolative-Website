-- Replace the overlapping authenticated SELECT and ALL policies in one transaction.
-- Anonymous reads never require access to the editor lookup.
alter policy read_published on public.services to anon;
alter policy read_published on public.job_openings to anon;

create policy member_read on public.services for select to authenticated
  using (published or (select private.is_site_editor()));
create policy editor_insert on public.services for insert to authenticated
  with check ((select private.is_site_editor()));
create policy editor_update on public.services for update to authenticated
  using ((select private.is_site_editor())) with check ((select private.is_site_editor()));
create policy editor_delete on public.services for delete to authenticated
  using ((select private.is_site_editor()));
drop policy manage_catalog on public.services;

create policy member_read on public.job_openings for select to authenticated
  using (published or (select private.is_site_editor()));
create policy editor_insert on public.job_openings for insert to authenticated
  with check ((select private.is_site_editor()));
create policy editor_update on public.job_openings for update to authenticated
  using ((select private.is_site_editor())) with check ((select private.is_site_editor()));
create policy editor_delete on public.job_openings for delete to authenticated
  using ((select private.is_site_editor()));
drop policy manage_catalog on public.job_openings;
