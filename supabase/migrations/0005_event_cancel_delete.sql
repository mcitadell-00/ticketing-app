-- Event deletion (unclaimed only) and cancellation (creator-only, blocks new
-- claims & check-ins, preserves existing tickets). Non-destructive.
-- Note: Because public.events.created_by uses ON DELETE CASCADE, a creator's
-- auth account cannot be deleted while any of their events have claimed tickets.

-- 1. Add nullable cancelled_at timestamp to public.events
alter table public.events
  add column if not exists cancelled_at timestamptz;

-- 2. Keep direct UPDATE and DELETE revoked from clients
revoke update, delete on public.events from public, anon, authenticated;

-- 3. Trigger: prevent deleting any event that has claimed tickets
-- (runs BEFORE ON DELETE CASCADE can remove ticket rows).
create or replace function public.prevent_event_delete_with_tickets()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (
    select 1
    from public.tickets
    where event_id = old.id
  ) then
    raise exception 'Cannot delete an event that has claimed tickets. Cancel it instead.'
      using errcode = 'P0001';
  end if;

  return old;
end;
$$;

revoke all on function public.prevent_event_delete_with_tickets() from public, anon, authenticated;

drop trigger if exists events_prevent_delete_with_tickets on public.events;
create trigger events_prevent_delete_with_tickets
  before delete on public.events
  for each row
  execute function public.prevent_event_delete_with_tickets();

-- 4. Trigger: prevent clearing or changing cancelled_at once an event is cancelled
create or replace function public.prevent_event_uncancel()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if old.cancelled_at is not null
     and new.cancelled_at is distinct from old.cancelled_at then
    raise exception 'Cancelled events cannot be uncancelled.'
      using errcode = 'P0001';
  end if;

  return new;
end;
$$;

revoke all on function public.prevent_event_uncancel() from public, anon, authenticated;

drop trigger if exists events_prevent_uncancel on public.events;
create trigger events_prevent_uncancel
  before update on public.events
  for each row
  execute function public.prevent_event_uncancel();

-- 5. Creator-only RPC: delete an event (only allowed when 0 tickets are claimed)
create or replace function public.delete_event(p_event_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_event public.events%rowtype;
  v_ticket_count integer;
begin
  if v_user_id is null then
    raise exception 'Please log in to delete an event.'
      using errcode = '42501';
  end if;

  -- Lock event row to serialize against concurrent ticket claims.
  select *
  into v_event
  from public.events
  where id = p_event_id
  for update;

  if not found then
    raise exception 'Event not found.'
      using errcode = 'P0002';
  end if;

  if v_event.created_by <> v_user_id then
    raise exception 'Only the event creator can delete this event.'
      using errcode = '42501';
  end if;

  select count(*)::integer
  into v_ticket_count
  from public.tickets
  where event_id = p_event_id;

  if v_ticket_count > 0 then
    raise exception 'Cannot delete an event that has claimed tickets. Cancel it instead.'
      using errcode = 'P0001';
  end if;

  delete from public.events
  where id = p_event_id;

  return true;
end;
$$;

revoke all on function public.delete_event(uuid) from public, anon;
grant execute on function public.delete_event(uuid) to authenticated;

-- 6. Creator-only RPC: cancel an event (idempotent, preserves all tickets)
create or replace function public.cancel_event(p_event_id uuid)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_event public.events%rowtype;
  v_cancelled_at timestamptz;
begin
  if v_user_id is null then
    raise exception 'Please log in to cancel an event.'
      using errcode = '42501';
  end if;

  select *
  into v_event
  from public.events
  where id = p_event_id
  for update;

  if not found then
    raise exception 'Event not found.'
      using errcode = 'P0002';
  end if;

  if v_event.created_by <> v_user_id then
    raise exception 'Only the event creator can cancel this event.'
      using errcode = '42501';
  end if;

  if v_event.cancelled_at is not null then
    return v_event.cancelled_at;
  end if;

  update public.events
  set cancelled_at = now()
  where id = p_event_id
    and cancelled_at is null
  returning cancelled_at into v_cancelled_at;

  return v_cancelled_at;
end;
$$;

revoke all on function public.cancel_event(uuid) from public, anon;
grant execute on function public.cancel_event(uuid) to authenticated;

-- 7. Block new ticket claims on cancelled events (trigger)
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

  if v_event.cancelled_at is not null then
    raise exception 'This event has been cancelled and tickets can no longer be claimed.'
      using errcode = '22023';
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

revoke all on function public.enforce_ticket_constraints() from public, anon, authenticated;

-- 8. Block new ticket claims on cancelled events (RPC)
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

  if v_event.cancelled_at is not null then
    raise exception 'This event has been cancelled and tickets can no longer be claimed.'
      using errcode = '22023';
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

-- 9. Block check-ins on cancelled events (trigger — still allows checked_in_by -> NULL)
create or replace function public.prevent_ticket_re_checkin()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cancelled_at timestamptz;
begin
  if new.id <> old.id
     or new.event_id <> old.event_id
     or new.ticket_type_id <> old.ticket_type_id
     or new.user_id <> old.user_id
     or new.qr_token <> old.qr_token
     or new.claimed_at <> old.claimed_at then
    raise exception 'Ticket identity fields cannot be modified.'
      using errcode = '22023';
  end if;

  if old.checked_in_at is not null
     and new.checked_in_at is distinct from old.checked_in_at then
    raise exception 'This ticket has already been checked in.'
      using errcode = 'P0001';
  end if;

  if old.checked_in_at is null
     and new.checked_in_at is not null then
    select cancelled_at
    into v_cancelled_at
    from public.events
    where id = new.event_id;

    if v_cancelled_at is not null then
      raise exception 'This event has been cancelled. Check-in is closed.'
        using errcode = '22023';
    end if;
  end if;

  -- Allow checked_in_by -> NULL so the ON DELETE SET NULL foreign key never
  -- blocks account deletion; still block reassigning it to a different user.
  if old.checked_in_at is not null
     and new.checked_in_by is distinct from old.checked_in_by
     and new.checked_in_by is not null then
    raise exception 'Ticket check-in record cannot be modified.'
      using errcode = 'P0001';
  end if;

  return new;
end;
$$;

revoke all on function public.prevent_ticket_re_checkin() from public, anon, authenticated;

-- 10. Include cancelled_at in gate stats JSONB
create or replace function public._build_event_gate_stats(p_event_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with ev as (
    select id, name, event_date, venue, capacity, walk_in_count, cancelled_at
    from public.events
    where id = p_event_id
  ),
  totals as (
    select
      count(*)::integer as tickets_claimed,
      count(*) filter (where checked_in_at is not null)::integer as tickets_checked_in
    from public.tickets
    where event_id = p_event_id
  ),
  tiers as (
    select
      tt.id as ticket_type_id,
      tt.name,
      tt.price_pesewas,
      tt.quantity_limit,
      tt.sort_order,
      count(t.id)::integer as claimed,
      count(t.id) filter (where t.checked_in_at is not null)::integer as checked_in
    from public.ticket_types tt
    left join public.tickets t on t.ticket_type_id = tt.id
    where tt.event_id = p_event_id
    group by tt.id, tt.name, tt.price_pesewas, tt.quantity_limit, tt.sort_order
    order by tt.sort_order asc
  ),
  recent as (
    select
      'AP-' || upper(substring(regexp_replace(t.qr_token, '^ap_', '', 'i') from 1 for 8)) as short_code,
      tt.name as tier_name,
      t.checked_in_at
    from public.tickets t
    join public.ticket_types tt on tt.id = t.ticket_type_id
    where t.event_id = p_event_id
      and t.checked_in_at is not null
    order by t.checked_in_at desc
    limit 10
  )
  select jsonb_build_object(
    'event_id', ev.id,
    'event_name', ev.name,
    'event_date', ev.event_date,
    'venue', ev.venue,
    'capacity', ev.capacity,
    'cancelled_at', ev.cancelled_at,
    'tickets_claimed', totals.tickets_claimed,
    'tickets_checked_in', totals.tickets_checked_in,
    'not_yet_arrived', greatest(totals.tickets_claimed - totals.tickets_checked_in, 0),
    'walk_in_count', ev.walk_in_count,
    'total_entered', totals.tickets_checked_in + ev.walk_in_count,
    'tier_breakdown', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'ticket_type_id', tr.ticket_type_id,
            'name', tr.name,
            'price_pesewas', tr.price_pesewas,
            'quantity_limit', tr.quantity_limit,
            'claimed', tr.claimed,
            'checked_in', tr.checked_in,
            'not_yet_arrived', greatest(tr.claimed - tr.checked_in, 0)
          )
          order by tr.sort_order asc
        )
        from tiers tr
      ),
      '[]'::jsonb
    ),
    'recent_check_ins', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'short_code', r.short_code,
            'tier_name', r.tier_name,
            'checked_in_at', r.checked_in_at
          )
          order by r.checked_in_at desc
        )
        from recent r
      ),
      '[]'::jsonb
    )
  )
  from ev, totals;
$$;

revoke all on function public._build_event_gate_stats(uuid) from public, anon, authenticated;

-- 11. Block check-ins on cancelled events (RPC)
create or replace function public.check_in_ticket(
  p_event_id uuid,
  p_code text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_event public.events%rowtype;
  v_raw text := trim(coalesce(p_code, ''));
  v_short_hex text;
  v_match_count integer;
  v_ticket public.tickets%rowtype;
  v_tier_name text;
  v_short_code text;
begin
  if v_user_id is null then
    raise exception 'Please log in to check tickets in.'
      using errcode = '42501';
  end if;

  select *
  into v_event
  from public.events
  where id = p_event_id
  for update;

  if not found then
    raise exception 'Event not found.'
      using errcode = 'P0002';
  end if;

  if v_event.created_by <> v_user_id then
    raise exception 'Only the event creator can check tickets in.'
      using errcode = '42501';
  end if;

  if v_event.cancelled_at is not null then
    return jsonb_build_object(
      'status', 'cancelled',
      'message', 'This event has been cancelled. Check-in is closed.',
      'stats', public._build_event_gate_stats(p_event_id)
    );
  end if;

  if v_raw = '' then
    return jsonb_build_object(
      'status', 'invalid',
      'message', 'Enter or scan a ticket code.',
      'stats', public._build_event_gate_stats(p_event_id)
    );
  end if;

  select *
  into v_ticket
  from public.tickets
  where qr_token = v_raw
  for update;

  if not found then
    v_short_hex := lower(regexp_replace(v_raw, '^ap[-_]?', '', 'i'));

    if v_short_hex ~ '^[0-9a-f]{8}$' then
      select count(*)::integer
      into v_match_count
      from public.tickets
      where event_id = p_event_id
        and lower(substring(regexp_replace(qr_token, '^ap_', '', 'i') from 1 for 8)) = v_short_hex;

      if v_match_count > 1 then
        return jsonb_build_object(
          'status', 'ambiguous',
          'message', 'Multiple tickets share that short code. Scan the QR code or enter the full token.',
          'stats', public._build_event_gate_stats(p_event_id)
        );
      end if;

      if v_match_count = 1 then
        select *
        into v_ticket
        from public.tickets
        where event_id = p_event_id
          and lower(substring(regexp_replace(qr_token, '^ap_', '', 'i') from 1 for 8)) = v_short_hex
        for update;
      end if;
    end if;
  end if;

  if v_ticket.id is null then
    return jsonb_build_object(
      'status', 'invalid',
      'message', 'Ticket not found for this event.',
      'stats', public._build_event_gate_stats(p_event_id)
    );
  end if;

  v_short_code := 'AP-' || upper(substring(regexp_replace(v_ticket.qr_token, '^ap_', '', 'i') from 1 for 8));

  select name
  into v_tier_name
  from public.ticket_types
  where id = v_ticket.ticket_type_id;

  if v_ticket.event_id <> p_event_id then
    return jsonb_build_object(
      'status', 'wrong_event',
      'message', 'This ticket belongs to a different event.',
      'short_code', v_short_code,
      'stats', public._build_event_gate_stats(p_event_id)
    );
  end if;

  if v_ticket.checked_in_at is not null then
    return jsonb_build_object(
      'status', 'already_checked_in',
      'message', 'Already checked in! Do not admit again.',
      'short_code', v_short_code,
      'tier_name', v_tier_name,
      'checked_in_at', v_ticket.checked_in_at,
      'stats', public._build_event_gate_stats(p_event_id)
    );
  end if;

  update public.tickets
  set
    checked_in_at = now(),
    checked_in_by = v_user_id
  where id = v_ticket.id
    and checked_in_at is null
  returning * into v_ticket;

  if not found then
    return jsonb_build_object(
      'status', 'already_checked_in',
      'message', 'Already checked in!',
      'short_code', v_short_code,
      'tier_name', v_tier_name,
      'stats', public._build_event_gate_stats(p_event_id)
    );
  end if;

  return jsonb_build_object(
    'status', 'checked_in',
    'message', 'Checked in! Welcome.',
    'short_code', v_short_code,
    'tier_name', v_tier_name,
    'checked_in_at', v_ticket.checked_in_at,
    'stats', public._build_event_gate_stats(p_event_id)
  );
end;
$$;

revoke all on function public.check_in_ticket(uuid, text) from public, anon;
grant execute on function public.check_in_ticket(uuid, text) to authenticated;

-- 12. Block walk-in changes on cancelled events
create or replace function public.adjust_walk_in_count(
  p_event_id uuid,
  p_delta integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_event public.events%rowtype;
begin
  if v_user_id is null then
    raise exception 'Please log in to update walk-ins.'
      using errcode = '42501';
  end if;

  if p_delta is null or p_delta not in (1, -1) then
    raise exception 'Walk-in adjustment must be +1 or -1.'
      using errcode = '22023';
  end if;

  select *
  into v_event
  from public.events
  where id = p_event_id
  for update;

  if not found then
    raise exception 'Event not found.'
      using errcode = 'P0002';
  end if;

  if v_event.created_by <> v_user_id then
    raise exception 'Only the event creator can update walk-ins.'
      using errcode = '42501';
  end if;

  if v_event.cancelled_at is not null then
    raise exception 'This event has been cancelled. Walk-ins can no longer be updated.'
      using errcode = '22023';
  end if;

  if v_event.walk_in_count + p_delta < 0 then
    raise exception 'Walk-in count is already 0.'
      using errcode = '22023';
  end if;

  update public.events
  set walk_in_count = walk_in_count + p_delta
  where id = p_event_id;

  return public._build_event_gate_stats(p_event_id);
end;
$$;

revoke all on function public.adjust_walk_in_count(uuid, integer) from public, anon;
grant execute on function public.adjust_walk_in_count(uuid, integer) to authenticated;
