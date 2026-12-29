-- Launch polish: remove "Stage 2" wording from DB error messages and harden
-- function search_path / trigger execute privileges. Non-destructive.

-- 1. Set explicit search_path on set_updated_at() trigger function
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 2. Remove "Stage 2" wording from enforce_ticket_constraints()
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
    raise exception 'Only free tickets can be claimed right now. Payments coming soon.'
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

-- 3. Remove "Stage 2" wording from claim_free_tickets()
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

  if v_ticket_type.price_pesewas <> 0 then
    raise exception 'Only free tickets can be claimed right now. Payments coming soon.'
      using errcode = '22023';
  end if;

  if v_event.event_date <= now() then
    raise exception 'Cannot claim tickets for an event that has already started or ended.'
      using errcode = '22023';
  end if;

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

  select count(*)::integer
  into v_tier_claimed
  from public.tickets
  where ticket_type_id = p_ticket_type_id;

  if v_tier_claimed + p_quantity > v_ticket_type.quantity_limit then
    raise exception 'Not enough tickets remaining for this ticket type (% left).',
      greatest(v_ticket_type.quantity_limit - v_tier_claimed, 0)
      using errcode = 'P0001';
  end if;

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

-- 4. Lock down direct execution of trigger functions
revoke all on function public.enforce_ticket_constraints() from public, anon, authenticated;
revoke all on function public.prevent_ticket_re_checkin() from public, anon, authenticated;
revoke all on function public.set_updated_at() from public, anon, authenticated;
