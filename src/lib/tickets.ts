import { io } from "next/cache";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type { ClaimedTicketRecord } from "@/lib/types";

interface RawTicketRow {
  id: string;
  event_id: string;
  ticket_type_id: string;
  user_id: string;
  qr_token: string;
  claimed_at: string;
  events:
    | {
        id: string;
        name: string;
        event_date: string;
        venue: string;
        cancelled_at: string | null;
      }
    | Array<{
        id: string;
        name: string;
        event_date: string;
        venue: string;
        cancelled_at: string | null;
      }>
    | null;
  ticket_types:
    | { id: string; name: string; price_pesewas: number }
    | Array<{ id: string; name: string; price_pesewas: number }>
    | null;
}

function unwrapSingle<T>(value: T | T[] | null): T | null {
  if (Array.isArray(value)) {
    return value[0] ?? null;
  }
  return value ?? null;
}

export async function listMyTickets(): Promise<{
  tickets: ClaimedTicketRecord[];
  authenticated: boolean;
  error: string | null;
  configured: boolean;
  nowMs: number;
}> {
  await io();
  const nowMs = Date.now();

  if (!isSupabaseConfigured()) {
    return {
      tickets: [],
      authenticated: false,
      error: null,
      configured: false,
      nowMs,
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      tickets: [],
      authenticated: false,
      error: null,
      configured: true,
      nowMs,
    };
  }

  const { data, error } = await supabase
    .from("tickets")
    .select(
      "id, event_id, ticket_type_id, user_id, qr_token, claimed_at, events ( id, name, event_date, venue, cancelled_at ), ticket_types ( id, name, price_pesewas )"
    )
    .eq("user_id", user.id)
    .order("claimed_at", { ascending: false });

  if (error) {
    return {
      tickets: [],
      authenticated: true,
      error: error.message,
      configured: true,
      nowMs,
    };
  }

  const tickets: ClaimedTicketRecord[] = ((data ?? []) as RawTicketRow[]).map(
    (row) => ({
      id: row.id,
      event_id: row.event_id,
      ticket_type_id: row.ticket_type_id,
      user_id: row.user_id,
      qr_token: row.qr_token,
      claimed_at: row.claimed_at,
      event: unwrapSingle(row.events),
      ticket_type: unwrapSingle(row.ticket_types),
    })
  );

  return {
    tickets,
    authenticated: true,
    error: null,
    configured: true,
    nowMs,
  };
}

export async function getMyEventTicketStatus(eventId: string): Promise<{
  isAuthenticated: boolean;
  userId: string | null;
  claimedCount: number;
}> {
  await io();

  if (!isSupabaseConfigured()) {
    return { isAuthenticated: false, userId: null, claimedCount: 0 };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { isAuthenticated: false, userId: null, claimedCount: 0 };
  }

  const { count, error } = await supabase
    .from("tickets")
    .select("id", { count: "exact", head: true })
    .eq("event_id", eventId)
    .eq("user_id", user.id);

  if (error) {
    return { isAuthenticated: true, userId: user.id, claimedCount: 0 };
  }

  return { isAuthenticated: true, userId: user.id, claimedCount: count ?? 0 };
}
