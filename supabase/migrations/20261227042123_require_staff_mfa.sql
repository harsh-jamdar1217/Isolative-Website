-- Both membership lookups use the assurance level from the signed access token.
-- All draft, edit and media policies already call this private helper.
create or replace function private.is_site_editor() returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(auth.jwt()->>'aal' = 'aal2', false)
     and exists (select 1 from private.site_editors where user_id = auth.uid())
$$;
revoke all on function private.is_site_editor from public,anon;
grant execute on function private.is_site_editor to authenticated;

-- Inbox reads, history, transitions and staff_access() use this membership table.
create policy require_inbox_mfa on private.inbox_staff
  as restrictive for select to authenticated
  using ((select auth.jwt()->>'aal') = 'aal2');
