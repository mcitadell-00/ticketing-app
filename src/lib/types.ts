export interface TicketTypeRecord {
  id: string;
  event_id: string;
  name: string;
  price_pesewas: number;
  quantity_limit: number;
  sort_order: number;
  created_at: string;
}

export interface TicketAvailabilityRow {
  ticket_type_id: string;
  event_id: string;
  quantity_limit: number;
  tier_claimed: number;
  tier_remaining: number;
  event_capacity: number;
  event_claimed: number;
  event_remaining: number;
}

export interface TicketTypeWithAvailability extends TicketTypeRecord {
  tier_claimed: number;
  tier_remaining: number;
}

export interface EventRecord {
  id: string;
  created_by: string;
  name: string;
  description: string | null;
  event_date: string;
  venue: string;
  capacity: number;
  cancelled_at: string | null;
  created_at: string;
  updated_at: string;
  ticket_types: TicketTypeWithAvailability[];
  event_claimed: number;
  event_remaining: number;
}

export interface EventSummary {
  id: string;
  name: string;
  description: string | null;
  event_date: string;
  venue: string;
  capacity: number;
  cancelled_at: string | null;
  ticket_types: Pick<
    TicketTypeRecord,
    "id" | "name" | "price_pesewas" | "quantity_limit" | "sort_order"
  >[];
  event_claimed: number;
  event_remaining: number;
}

export interface ClaimedTicketRecord {
  id: string;
  event_id: string;
  ticket_type_id: string;
  user_id: string;
  qr_token: string;
  claimed_at: string;
  event: {
    id: string;
    name: string;
    event_date: string;
    venue: string;
    cancelled_at: string | null;
  } | null;
  ticket_type: {
    id: string;
    name: string;
    price_pesewas: number;
  } | null;
}

export interface GateTierStat {
  ticket_type_id: string;
  name: string;
  price_pesewas: number;
  quantity_limit: number;
  claimed: number;
  checked_in: number;
  not_yet_arrived: number;
}

export interface RecentCheckIn {
  short_code: string;
  tier_name: string;
  checked_in_at: string;
}

export interface GateStats {
  event_id: string;
  event_name: string;
  event_date: string;
  venue: string;
  capacity: number;
  cancelled_at: string | null;
  tickets_claimed: number;
  tickets_checked_in: number;
  not_yet_arrived: number;
  walk_in_count: number;
  total_entered: number;
  tier_breakdown: GateTierStat[];
  recent_check_ins: RecentCheckIn[];
}

export type CheckInStatus =
  | "checked_in"
  | "already_checked_in"
  | "cancelled"
  | "wrong_event"
  | "invalid"
  | "ambiguous";

export interface CheckInResult {
  status: CheckInStatus;
  message: string;
  short_code?: string;
  tier_name?: string;
  checked_in_at?: string;
  stats: GateStats;
}
