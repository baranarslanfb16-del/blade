-- BLADE.IO shared world setup
grant usage on schema public to anon, authenticated;

-- Run this file once in Supabase Dashboard -> SQL Editor -> New query -> Run.
-- The public game uses the existing Supabase publishable/anon key. All writes go
-- through SECURITY DEFINER RPC functions; direct table access remains disabled.

create table if not exists public.blade_world_state (
  room_id text primary key,
  owner_id text,
  lease_until timestamptz,
  state jsonb,
  revision bigint not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.blade_world_state enable row level security;

revoke all on table public.blade_world_state from anon, authenticated;
revoke all on table public.blade_world_state from public;

create or replace function public.blade_claim_world(
  p_room_id text,
  p_client_id text,
  p_lease_seconds integer default 8
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_row public.blade_world_state%rowtype;
  v_ttl integer;
  v_is_owner boolean := false;
begin
  if p_room_id is null or length(trim(p_room_id)) = 0
     or p_client_id is null or length(trim(p_client_id)) = 0 then
    raise exception 'room_id and client_id are required';
  end if;

  v_ttl := greatest(5, least(coalesce(p_lease_seconds, 8), 20));

  insert into public.blade_world_state(room_id, state)
  values (p_room_id, null)
  on conflict (room_id) do nothing;

  select * into v_row
  from public.blade_world_state
  where room_id = p_room_id
  for update;

  if v_row.owner_id is null
     or v_row.owner_id = p_client_id
     or v_row.lease_until is null
     or v_row.lease_until < now() then
    update public.blade_world_state
       set owner_id = p_client_id,
           lease_until = now() + make_interval(secs => v_ttl),
           updated_at = now()
     where room_id = p_room_id
     returning * into v_row;
    v_is_owner := true;
  end if;

  return jsonb_build_object(
    'owner', v_is_owner,
    'owner_id', v_row.owner_id,
    'lease_until', v_row.lease_until,
    'state', v_row.state,
    'revision', v_row.revision
  );
end;
$$;

create or replace function public.blade_read_world(p_room_id text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_row public.blade_world_state%rowtype;
begin
  select * into v_row
  from public.blade_world_state
  where room_id = p_room_id;

  if not found then
    return jsonb_build_object('state', null, 'revision', 0);
  end if;

  return jsonb_build_object(
    'state', v_row.state,
    'revision', v_row.revision,
    'updated_at', v_row.updated_at,
    'owner_id', v_row.owner_id
  );
end;
$$;

create or replace function public.blade_publish_world(
  p_room_id text,
  p_client_id text,
  p_state jsonb
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_updated integer;
begin
  if p_state is null or jsonb_typeof(p_state) <> 'object' then
    raise exception 'p_state must be a JSON object';
  end if;

  update public.blade_world_state
     set state = p_state,
         revision = revision + 1,
         lease_until = now() + interval '8 seconds',
         updated_at = now()
   where room_id = p_room_id
     and owner_id = p_client_id
     and lease_until > now();

  get diagnostics v_updated = row_count;
  return v_updated = 1;
end;
$$;

revoke all on function public.blade_claim_world(text, text, integer) from public;
revoke all on function public.blade_read_world(text) from public;
revoke all on function public.blade_publish_world(text, text, jsonb) from public;

grant execute on function public.blade_claim_world(text, text, integer) to anon, authenticated;
grant execute on function public.blade_read_world(text) to anon, authenticated;
grant execute on function public.blade_publish_world(text, text, jsonb) to anon, authenticated;

-- Optional clean reset for the shared world. This clears the current room so
-- the next player to claim it seeds a fresh population.
create or replace function public.blade_reset_world(p_room_id text, p_client_id text)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_updated integer;
begin
  update public.blade_world_state
     set state = null,
         revision = revision + 1,
         updated_at = now()
   where room_id = p_room_id
     and owner_id = p_client_id;
  get diagnostics v_updated = row_count;
  return v_updated = 1;
end;
$$;

revoke all on function public.blade_reset_world(text, text) from public;
grant execute on function public.blade_reset_world(text, text) to anon, authenticated;


-- Reliable cooperative combat events. Mirrors enqueue hits and pickups here;
-- the current world owner consumes them before publishing the next snapshot.
create table if not exists public.blade_world_events (
  id bigint generated always as identity primary key,
  room_id text not null,
  client_id text not null,
  event_type text not null check (event_type in ('mob-hit', 'mob-pickup')),
  payload jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists blade_world_events_room_id_id_idx
  on public.blade_world_events(room_id, id);

alter table public.blade_world_events enable row level security;
revoke all on table public.blade_world_events from anon, authenticated;
revoke all on table public.blade_world_events from public;

create or replace function public.blade_submit_world_event(
  p_room_id text,
  p_client_id text,
  p_event_type text,
  p_payload jsonb
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if p_room_id is null or length(trim(p_room_id)) = 0
     or p_client_id is null or length(trim(p_client_id)) = 0 then
    raise exception 'room_id and client_id are required';
  end if;
  if p_event_type not in ('mob-hit', 'mob-pickup')
     or p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    raise exception 'unsupported world event';
  end if;
  if p_event_type = 'mob-hit' then
    if coalesce(p_payload->>'mobId', '') = ''
       or coalesce((p_payload->>'damage')::numeric, 0) <= 0
       or coalesce((p_payload->>'damage')::numeric, 0) > 100000 then
      raise exception 'invalid mob-hit payload';
    end if;
  elsif coalesce(p_payload->>'dropId', '') = '' then
    raise exception 'invalid mob-pickup payload';
  end if;

  insert into public.blade_world_events(room_id, client_id, event_type, payload)
  values (p_room_id, p_client_id, p_event_type, p_payload);
  return true;
end;
$$;

create or replace function public.blade_take_world_events(
  p_room_id text,
  p_owner_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_events jsonb;
begin
  if not exists (
    select 1 from public.blade_world_state
    where room_id = p_room_id and owner_id = p_owner_id and lease_until > now()
  ) then
    raise exception 'only the active world owner can consume events';
  end if;

  with grabbed as (
    delete from public.blade_world_events
    where id in (
      select id from public.blade_world_events
      where room_id = p_room_id
      order by id
      limit 100
    )
    returning id, client_id, event_type, payload
  )
  select coalesce(
    jsonb_agg(jsonb_build_object(
      'id', id,
      'client_id', client_id,
      'event_type', event_type,
      'payload', payload
    ) order by id),
    '[]'::jsonb
  ) into v_events
  from grabbed;

  return jsonb_build_object('events', v_events);
end;
$$;

revoke all on function public.blade_submit_world_event(text, text, text, jsonb) from public;
revoke all on function public.blade_take_world_events(text, text) from public;
grant execute on function public.blade_submit_world_event(text, text, text, jsonb) to anon, authenticated;
grant execute on function public.blade_take_world_events(text, text) to anon, authenticated;


-- Let an owner whose player has died release simulation ownership promptly.
create or replace function public.blade_release_world(
  p_room_id text,
  p_client_id text
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_updated integer;
begin
  update public.blade_world_state
     set lease_until = now(),
         updated_at = now()
   where room_id = p_room_id
     and owner_id = p_client_id;
  get diagnostics v_updated = row_count;
  return v_updated = 1;
end;
$$;

revoke all on function public.blade_release_world(text, text) from public;
grant execute on function public.blade_release_world(text, text) to anon, authenticated;
