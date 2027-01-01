begin;
-- Bind the snapshot to the SDK session even when a user switches accounts mid-request.
create function public.platform_snapshot() returns jsonb language sql stable security invoker set search_path = '' as $$
  select public.read_platform() || jsonb_build_object('owner', auth.uid())
$$;
revoke all on function public.platform_snapshot() from public, anon;
grant execute on function public.platform_snapshot() to authenticated;
commit;
