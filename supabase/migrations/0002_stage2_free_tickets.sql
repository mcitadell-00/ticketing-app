-- Stage 2: Per-tier quantity limits, free ticket claims, 4-ticket-per-user-per-event
-- cap, unique QR tokens, database-enforced oversell protection, and strict per-user RLS.
-- Non-destructive: preserves all existing events and ticket_types rows.

-- 1. Add quantity_limit to public.ticket_types safely (no data deleted)
alter table public.ticket_types
  add column if not exists quantity_limit integer;

-- Backfill existing Stage 1 ticket tiers with their parent event's capacity
update public.ticket_types tt
set quantity_limit = e.capacity
from public.events e
where e.id = tt.event_id
  and tt.quantity_limit is null;

alter table public.ticket_types
  alter column quantity_limit set not null;

alter table public.ticket_types
  drop constraint if exists ticket_types_quantity_limit_check;

alter table public.ticket_types
  add constraint ticket_types_quantity_limit_check
  check (quantity_limit > 0 and quantity_limit <= 1000000);

-- 2. Create public.tickets (one row = one claimed ticket = one unique QR code)
create table if not exists public.tickets (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  ticket_type_id uuid not null references public.ticket_types (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  qr_token text not null unique
    default ('ap_' || replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')),
  claimed_at timestamptz not null default now()
);

create index if not exists tickets_event_id_idx
  on public.tickets (event_id);

create index if not exists tickets_event_id_user_id_idx
  on public.tickets (event_id, user_id);

create index if not exists tickets_ticket_type_id_idx
  on public.tickets (ticket_type_id);

create index if not exists tickets_user_id_claimed_at_idx
  on public.tickets (user_id, claimed_at desc);

-- 3. Strict Row Level Security on public.tickets
alter table public.tickets enable row level security;

drop policy if exists "Users can view their own tickets" on public.tickets;
create policy "Users can view their own tickets"
  on public.tickets
  for select
  to authenticated
  using (auth.uid() = user_id);

-- No INSERT, UPDATE, or DELETE policies for anon or authenticated:
-- tickets may only be created via public.claim_free_tickets().
revoke all on public.tickets from public, anon, authenticated;
grant select on public.tickets to authenticated;

-- 4. Defense-in-depth trigger: enforces every invariant on EVERY insert
-- under the same events -> ticket_types FOR UPDATE lock order.
create or replace function public.enforce_ticket_constraints()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event public.events%rowtype;
  v_ticket_type public.ticket_types%rowtype;
  v_user_event_claimed integer;
  v_tier_claimed integer;
  v_event_claimed integer;
begin
  -- Lock parent event first, then ticket_type, to prevent deadlocks and serialize
  -- all concurrent claims (capacity + tier limit + per-user limit) for this event.
  select *
  into v_event
  from public.events
  where id = new.event_id
  for update;

  if not found then
    raise exception 'Event not found.'
      using errcode = '23503';
  end if;

  select *
  into v_ticket_type
  from public.ticket_types
  where id = new.ticket_type_id
  for update;

  if not found or v_ticket_type.event_id <> new.event_id then
    raise exception 'Ticket type does not belong to this event.'
      using errcode = '22023';
  end if;

  if v_ticket_type.price_pesewas <> 0 then
    raise exception 'Only free tickets can be claimed in Stage 2. Payments are coming soon.'
      using errcode = '22023';
  end if;

  if v_event.event_date <= now() then
    raise exception 'Cannot claim tickets for an event that has already started or ended.'
      using errcode = '22023';
  end if;

  select count(*)::integer
  into v_user_event_claimed
  from public.tickets
  where event_id = new.event_id
    and user_id = new.user_id;

  if v_user_event_claimed >= 4 then
    raise exception 'You can hold at most 4 tickets per event.'
      using errcode = 'P0001';
  end if;

  select count(*)::integer
  into v_tier_claimed
  from public.tickets
  where ticket_type_id = new.ticket_type_id;

  if v_tier_claimed >= v_ticket_type.quantity_limit then
    raise exception 'This ticket type is sold out.'
      using errcode = 'P0001';
  end if;

  select count(*)::integer
  into v_event_claimed
  from public.tickets
  where event_id = new.event_id;

  if v_event_claimed >= v_event.capacity then
    raise exception 'This event has reached full capacity.'
      using errcode = 'P0001';
  end if;

  return new;
end;
$$;

drop trigger if exists tickets_enforce_constraints on public.tickets;
create trigger tickets_enforce_constraints
  before insert on public.tickets
  for each row
  execute function public.enforce_ticket_constraints();

-- 5. Atomic RPC for logged-in users to claim 1-4 free tickets per call
-- (max 4 total per user per event across all tiers and repeat claims).
create or replace function public.claim_free_tickets(
  p_ticket_type_id uuid,
  p_quantity integer default 1
)
returns setof public.tickets
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_event_id uuid;
  v_event public.events%rowtype;
  v_ticket_type public.ticket_types%rowtype;
  v_user_event_claimed integer;
  v_tier_claimed integer;
  v_event_claimed integer;
  v_i integer;
  v_ticket public.tickets%rowtype;
begin
  if v_user_id is null then
    raise exception 'Please log in to claim tickets.'
      using errcode = '42501';
  end if;

  if p_quantity is null or p_quantity < 1 or p_quantity > 4 then
    raise exception 'You can claim between 1 and 4 tickets at a time.'
      using errcode = '22023';
  end if;

  -- Lookup event_id first without locking, then lock event -> ticket_type in strict order.
  select event_id
  into v_event_id
  from public.ticket_types
  where id = p_ticket_type_id;

  if v_event_id is null then
    raise exception 'Ticket type not found.'
      using errcode = 'P0002';
  end if;

  select *
  into v_event
  from public.events
  where id = v_event_id
  for update;

  if not found then
    raise exception 'Event not found.'
      using errcode = 'P0002';
  end if;

  select *
  into v_ticket_type
  from public.ticket_types
  where id = p_ticket_type_id
  for update;

  if not found then
    raise exception 'Ticket type not found.'
      using errcode = 'P0002';
  end if;

  -- Free tiers only
  if v_ticket_type.price_pesewas <> 0 then
    raise exception 'Only free tickets can be claimed in Stage 2. Payments are coming soon.'
      using errcode = '22023';
  end if;

  -- Past events blocked
  if v_event.event_date <= now() then
    raise exception 'Cannot claim tickets for an event that has already started or ended.'
      using errcode = '22023';
  end if;

  -- Per-user cap (4 tickets per event total across all tiers and repeat claims)
  -- checked inside the exact same event FOR UPDATE lock as capacity checks.
  select count(*)::integer
  into v_user_event_claimed
  from public.tickets
  where event_id = v_event_id
    and user_id = v_user_id;

  if v_user_event_claimed + p_quantity > 4 then
    raise exception 'You can hold at most 4 tickets per event (% left for your account).',
      greatest(4 - v_user_event_claimed, 0)
      using errcode = 'P0001';
  end if;

  -- Per-tier quantity limit
  select count(*)::integer
  into v_tier_claimed
  from public.tickets
  where ticket_type_id = p_ticket_type_id;

  if v_tier_claimed + p_quantity > v_ticket_type.quantity_limit then
    raise exception 'Not enough tickets remaining for this ticket type (% left).',
      greatest(v_ticket_type.quantity_limit - v_tier_claimed, 0)
      using errcode = 'P0001';
  end if;

  -- Overall event capacity
  select count(*)::integer
  into v_event_claimed
  from public.tickets
  where event_id = v_event_id;

  if v_event_claimed + p_quantity > v_event.capacity then
    raise exception 'Not enough event capacity remaining (% left).',
      greatest(v_event.capacity - v_event_claimed, 0)
      using errcode = 'P0001';
  end if;

  for v_i in 1..p_quantity loop
    insert into public.tickets (
      event_id,
      ticket_type_id,
      user_id
    )
    values (
      v_event_id,
      p_ticket_type_id,
      v_user_id
    )
    returning * into v_ticket;

    return next v_ticket;
  end loop;

  return;
end;
$$;

revoke all on function public.claim_free_tickets(uuid, integer) from public, anon;
grant execute on function public.claim_free_tickets(uuid, integer) to authenticated;

-- 6. Privacy-safe aggregate availability counts (no PII or QR tokens exposed)
create or replace function public.get_ticket_availability(
  p_event_ids uuid[]
)
returns table (
  ticket_type_id uuid,
  event_id uuid,
  quantity_limit integer,
  tier_claimed integer,
  tier_remaining integer,
  event_capacity integer,
  event_claimed integer,
  event_remaining integer
)
language sql
stable
security definer
set search_path = public
as $$
  with event_counts as (
    select
      e.id as event_id,
      e.capacity as event_capacity,
      count(t.id)::integer as event_claimed
    from public.events e
    left join public.tickets t on t.event_id = e.id
    where e.id = any(p_event_ids)
    group by e.id, e.capacity
  ),
  tier_counts as (
    select
      tt.id as ticket_type_id,
      tt.event_id,
      tt.quantity_limit,
      count(t.id)::integer as tier_claimed
    from public.ticket_types tt
    left join public.tickets t on t.ticket_type_id = tt.id
    where tt.event_id = any(p_event_ids)
    group by tt.id, tt.event_id, tt.quantity_limit
  )
  select
    tc.ticket_type_id,
    tc.event_id,
    tc.quantity_limit,
    tc.tier_claimed,
    greatest(tc.quantity_limit - tc.tier_claimed, 0) as tier_remaining,
    ec.event_capacity,
    ec.event_claimed,
    greatest(ec.event_capacity - ec.event_claimed, 0) as event_remaining
  from tier_counts tc
  join event_counts ec on ec.event_id = tc.event_id;
$$;

revoke all on function public.get_ticket_availability(uuid[]) from public;
grant execute on function public.get_ticket_availability(uuid[]) to anon, authenticated;

-- 7. Update create_event_with_tickets to store and validate quantity_limit per tier
create or replace function public.create_event_with_tickets(
  p_name text,
  p_description text,
  p_event_date timestamptz,
  p_venue text,
  p_capacity integer,
  p_ticket_types jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_event_id uuid;
  v_clean_description text := nullif(trim(coalesce(p_description, '')), '');
  v_invalid_limit boolean;
begin
  if v_user_id is null then
    raise exception 'Authentication required to create an event'
      using errcode = '42501';
  end if;

  if p_event_date is null or p_event_date <= now() then
    raise exception 'Event date and time must be in the future.'
      using errcode = '22023';
  end if;

  if p_ticket_types is null
     or jsonb_typeof(p_ticket_types) <> 'array'
     or jsonb_array_length(p_ticket_types) < 1
     or jsonb_array_length(p_ticket_types) > 20 then
    raise exception 'Provide between 1 and 20 ticket types'
      using errcode = '22023';
  end if;

  select exists (
    select 1
    from jsonb_array_elements(p_ticket_types) as t(elem)
    where (elem->>'quantity_limit') is null
       or (elem->>'quantity_limit') !~ '^\d+$'
       or (elem->>'quantity_limit')::integer < 1
       or (elem->>'quantity_limit')::integer > p_capacity
  )
  into v_invalid_limit;

  if v_invalid_limit then
    raise exception 'Each ticket type quantity limit must be between 1 and the event capacity.'
      using errcode = '22023';
  end if;

  insert into public.events (
    created_by,
    name,
    description,
    event_date,
    venue,
    capacity
  )
  values (
    v_user_id,
    trim(coalesce(p_name, '')),
    v_clean_description,
    p_event_date,
    trim(coalesce(p_venue, '')),
    p_capacity
  )
  returning id into v_event_id;

  insert into public.ticket_types (
    event_id,
    name,
    price_pesewas,
    quantity_limit,
    sort_order
  )
  select
    v_event_id,
    trim(coalesce(elem->>'name', '')),
    (elem->>'price_pesewas')::integer,
    (elem->>'quantity_limit')::integer,
    (ord - 1)::integer
  from jsonb_array_elements(p_ticket_types) with ordinality as t(elem, ord);

  return v_event_id;
end;
$$;

revoke all on function public.create_event_with_tickets(text, text, timestamptz, text, integer, jsonb) from public;
grant execute on function public.create_event_with_tickets(text, text, timestamptz, text, integer, jsonb) to authenticated;
