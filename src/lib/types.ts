export interface TicketTypeRecord {
  id: string;
  event_id: string;
  name: string;
  price_pesewas: number;
  sort_order: number;
  created_at: string;
}

export interface EventRecord {
  id: string;
  created_by: string;
  name: string;
  description: string | null;
  event_date: string;
  venue: string;
  capacity: number;
  created_at: string;
  updated_at: string;
  ticket_types: TicketTypeRecord[];
}

export interface EventSummary {
  id: string;
  name: string;
  description: string | null;
  event_date: string;
  venue: string;
  capacity: number;
  ticket_types: Pick<TicketTypeRecord, "id" | "name" | "price_pesewas" | "sort_order">[];
}
