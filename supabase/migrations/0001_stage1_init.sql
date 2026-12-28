-- Stage 1: Events & Ticket Types (GHS / pesewas) + RLS + atomic creation RPC
create extension if not exists pgcrypto;

-- 1. Tables
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  description text check (description is null or char_length(description) <= 2000),
  event_date timestamptz not null,
  venue text not null check (char_length(trim(venue)) between 1 and 200),
  capacity integer not null check (capacity > 0 and capacity <= 1000000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ticket_types (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  price_pesewas integer not null check (price_pesewas >= 0 and price_pesewas <= 1000000000),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- 2. Indexes
create index if not exists events_event_date_idx
  on public.events (event_date asc);

create index if not exists events_created_by_idx
  on public.events (created_by);

create index if not exists ticket_types_event_id_idx
  on public.ticket_types (event_id, sort_order asc);

-- 3. Auto-update updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists events_set_updated_at on public.events;
create trigger events_set_updated_at
  before update on public.events
  for each row
  execute function public.set_updated_at();

-- 4. Row Level Security (RLS)
alter table public.events enable row level security;
alter table public.ticket_types enable row level security;

-- Public read access for browsing events
drop policy if exists "Events are publicly viewable" on public.events;
create policy "Events are publicly viewable"
  on public.events
  for select
  to anon, authenticated
  using (true);

-- Authenticated users can create their own events
drop policy if exists "Authenticated users can create events" on public.events;
create policy "Authenticated users can create events"
  on public.events
  for insert
  to authenticated
  with check (auth.uid() = created_by);

-- Public read access for ticket types
drop policy if exists "Ticket types are publicly viewable" on public.ticket_types;
create policy "Ticket types are publicly viewable"
  on public.ticket_types
  for select
  to anon, authenticated
  using (true);

-- Authenticated users can add ticket types only to their own events
drop policy if exists "Event owners can insert ticket types" on public.ticket_types;
create policy "Event owners can insert ticket types"
  on public.ticket_types
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.events e
      where e.id = ticket_types.event_id
        and e.created_by = auth.uid()
    )
  );

-- Explicit table privileges
grant usage on schema public to anon, authenticated;
grant select on public.events, public.ticket_types to anon, authenticated;
grant insert on public.events, public.ticket_types to authenticated;

-- 5. Atomic event + ticket types creation RPC (runs as caller so RLS applies)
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
    sort_order
  )
  select
    v_event_id,
    trim(coalesce(elem->>'name', '')),
    (elem->>'price_pesewas')::integer,
    (ord - 1)::integer
  from jsonb_array_elements(p_ticket_types) with ordinality as t(elem, ord);

  return v_event_id;
end;
$$;

revoke all on function public.create_event_with_tickets(text, text, timestamptz, text, integer, jsonb) from public;
grant execute on function public.create_event_with_tickets(text, text, timestamptz, text, integer, jsonb) to authenticated;
