-- Keep this check on insertion so an idempotent retry consumes no extra allowance.
create index submissions_recent on private.submissions(created_at desc);
create function private.check_intake_limits() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  total integer;
  per_address integer;
begin
  -- Small site, serialize only new submissions across all edge regions.
  perform pg_advisory_xact_lock(62312, 1);
  select count(*), count(*) filter (where lower(email) = lower(new.email))
    into total, per_address from private.submissions
    where created_at >= statement_timestamp() - interval '1 hour';
  if total >= 30 or per_address >= 3 then
    raise exception 'Submission limit reached' using errcode = 'PT429';
  end if;
  return new;
end $$;
revoke all on function private.check_intake_limits from public,anon,authenticated;
create trigger check_intake_limits before insert on private.submissions
  for each row execute function private.check_intake_limits();

-- Return contact details only to a worker holding the live lease for a team alert.
-- Visitor receipts may quote approved listing titles, never text supplied by the sender.
create function public.delivery_context(p_delivery_id uuid, p_lease uuid)
returns table (listing text, full_name text, email text, phone text, message text)
language sql stable security invoker set search_path = '' as $$
  select case when s.catalog_id is not null then s.subject end,
    case when m.audience='team' then s.full_name end,
    case when m.audience='team' then s.email end,
    case when m.audience='team' then s.phone end,
    case when m.audience='team' then s.message end
  from private.mail_outbox m join private.submissions s on s.reference=m.reference
  where m.delivery_id=p_delivery_id and m.lease=p_lease and m.available_at>statement_timestamp()
    and m.sent_at is null and m.failed_at is null
$$;
revoke all on function public.delivery_context from public, anon, authenticated;
grant execute on function public.delivery_context to service_role;
