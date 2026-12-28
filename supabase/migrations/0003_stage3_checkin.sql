-- Stage 3: Gate check-in (one-time per ticket, creator-only), live attendance
-- stats, and separate walk-in counter (+1 / undo).
-- Non-destructive: preserves all existing events, ticket_types, and tickets rows.

-- 1. Separate walk-in counter on public.events (does not alter capacity or claimed tickets)
alter table public.events
  add column if not exists walk_in_count integer not null default 0;

alter table public.events
  drop constraint if exists events_walk_in_count_check;

alter table public.events
  add constraint events_walk_in_count_check
  check (walk_in_count >= 0 and walk_in_count <= 1000000);

-- 2. Check-in audit columns on public.tickets (nullable; existing rows unaffected)
alter table public.tickets
  add column if not exists checked_in_at timestamptz,
  add column if not exists checked_in_by uuid references auth.users (id) on delete set null;

create index if not exists tickets_event_id_checked_in_idx
  on public.tickets (event_id, checked_in_at);

-- 3. Keep direct UPDATE/INSERT/DELETE revoked on public.tickets
revoke insert, update, delete on public.tickets from public, anon, authenticated;

-- 4. Defense-in-depth trigger: enforce one-time check-in & immutable ticket fields
create or replace function public.prevent_ticket_re_checkin()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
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

drop trigger if exists tickets_prevent_re_checkin on public.tickets;
create trigger tickets_prevent_re_checkin
  before update on public.tickets
  for each row
  execute function public.prevent_ticket_re_checkin();

-- 5. Internal helper to build gate stats JSONB (not exposed directly)
create or replace function public._build_event_gate_stats(p_event_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with ev as (
    select id, name, event_date, venue, capacity, walk_in_count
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

-- 6. Creator-only live dashboard RPC
create or replace function public.get_event_gate_stats(p_event_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_created_by uuid;
begin
  if v_user_id is null then
    raise exception 'Please log in to view gate check-in stats.'
      using errcode = '42501';
  end if;

  select created_by
  into v_created_by
  from public.events
  where id = p_event_id;

  if not found then
    raise exception 'Event not found.'
      using errcode = 'P0002';
  end if;

  if v_created_by <> v_user_id then
    raise exception 'Only the event creator can access gate check-in.'
      using errcode = '42501';
  end if;

  return public._build_event_gate_stats(p_event_id);
end;
$$;

revoke all on function public.get_event_gate_stats(uuid) from public, anon;
grant execute on function public.get_event_gate_stats(uuid) to authenticated;

-- 7. Creator-only atomic one-time ticket check-in RPC
-- Accepts full qr_token (ap_...) OR manual short code (AP-XXXXXXXX / XXXXXXXX).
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

  -- Lock event row first to serialize gate check-ins for this event
  -- and prevent concurrent race conditions.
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

  if v_raw = '' then
    return jsonb_build_object(
      'status', 'invalid',
      'message', 'Enter or scan a ticket code.',
      'stats', public._build_event_gate_stats(p_event_id)
    );
  end if;

  -- 1) Exact match on full qr_token (case-sensitive)
  select *
  into v_ticket
  from public.tickets
  where qr_token = v_raw
  for update;

  -- 2) Fallback: manual short code match (AP-XXXXXXXX or 8 hex chars)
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

  -- Atomic conditional update (also backed by tickets_prevent_re_checkin trigger)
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

-- 8. Creator-only walk-in counter RPC (+1 or Undo -1, never below 0)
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
