begin;
create table public.profiles (
  user_id uuid primary key references auth.users on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,32}$')
);
create table public.user_progress (
  user_id uuid primary key references auth.users on delete cascade,
  revision bigint not null default 0 check (revision >= 0),
  progress jsonb not null default '{}' check (jsonb_typeof(progress)='object')
);
create table public.user_settings (
  user_id uuid primary key references auth.users on delete cascade,
  preferences jsonb not null check (jsonb_typeof(preferences)='object')
);
create table public.active_games (
  user_id uuid primary key references auth.users on delete cascade,
  version bigint not null check (version > 0),
  state jsonb check (jsonb_typeof(state)='object') -- NULL is a completion tombstone
);
create table public.game_records (
  user_id uuid references auth.users on delete cascade,
  record_id text check (octet_length(record_id) between 1 and 1024),
  record jsonb not null check (jsonb_typeof(record)='object'),
  primary key(user_id, record_id)
);
create table public.history_events (
  user_id uuid references auth.users on delete cascade,
  event_id text check (octet_length(event_id) between 1 and 1024),
  event jsonb not null check (jsonb_typeof(event)='object'),
  primary key(user_id, event_id)
);
do $$
declare t text;
begin
  foreach t in array array['profiles','user_progress','user_settings','active_games','game_records','history_events'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public, anon, authenticated',t);
    execute format('grant select on public.%I to authenticated',t);
    execute format('create policy own_read on public.%I for select to authenticated using (user_id = (select auth.uid()))',t);
  end loop;
end $$;
grant insert(user_id,username), update(username) on public.profiles to authenticated;
create policy own_create on public.profiles for insert to authenticated with check (user_id = (select auth.uid()));
create policy own_rename on public.profiles for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- A single statement sees one consistent snapshot under RLS.
create function public.read_platform() returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'revision',coalesce((select revision from public.user_progress where user_id=auth.uid()),0),
    'progress',coalesce((select progress from public.user_progress where user_id=auth.uid()),'{}'),
    'preferences',coalesce((select preferences from public.user_settings where user_id=auth.uid()),'{}'),
    'active',(select jsonb_build_object('version',version,'state',state) from public.active_games where user_id=auth.uid()),
    'records',coalesce((select jsonb_agg(record) from public.game_records where user_id=auth.uid()),'[]'),
    'events',coalesce((select jsonb_agg(event) from public.history_events where user_id=auth.uid()),'[]'))
$$;

-- Only this RPC may mutate private tables. No caller-provided owner or dynamic SQL.
create function public.write_platform(expected_user uuid, expected_revision bigint, changes jsonb)
returns bigint language plpgsql security definer set search_path = '' as $$
declare owner_id uuid := auth.uid(); rev bigint;
begin
  if owner_id is null or owner_id is distinct from expected_user then raise exception 'Account mismatch'; end if;
  insert into public.user_progress(user_id) values(owner_id) on conflict do nothing;
  select revision into rev from public.user_progress where user_id=owner_id for update;
  if rev is distinct from expected_revision then raise exception 'Revision conflict' using errcode='40001'; end if;
  update public.user_progress set progress=progress || coalesce(changes->'progress','{}'),revision=rev+1 where user_id=owner_id;
  insert into public.user_settings values(owner_id,coalesce(changes->'preferences','{}'))
    on conflict(user_id) do update set preferences=user_settings.preferences || excluded.preferences;
  if changes ? 'active' then
    insert into public.active_games values(owner_id,rev+1,nullif(changes->'active','null'::jsonb))
      on conflict(user_id) do update set version=excluded.version,state=excluded.state;
  end if;
  insert into public.game_records select owner_id,item->>'key',item->'value' from jsonb_array_elements(changes->'records') item
    on conflict do nothing;
  insert into public.history_events select owner_id,item->>'key',item->'value' from jsonb_array_elements(changes->'events') item
    on conflict do nothing;
  return rev+1;
end $$;
revoke all on function public.read_platform(), public.write_platform(uuid,bigint,jsonb) from public, anon, authenticated;
grant execute on function public.read_platform(), public.write_platform(uuid,bigint,jsonb) to authenticated;
commit;
