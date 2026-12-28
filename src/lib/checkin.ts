import { io } from "next/cache";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type { GateStats } from "@/lib/types";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type InitialGateStatsResult =
  | { kind: "unconfigured" }
  | { kind: "unauthenticated" }
  | { kind: "not_found" }
  | { kind: "forbidden"; message: string }
  | { kind: "error"; message: string }
  | { kind: "ok"; stats: GateStats };

export async function getInitialGateStats(
  eventId: string
): Promise<InitialGateStatsResult> {
  await io();

  if (!isSupabaseConfigured()) {
    return { kind: "unconfigured" };
  }

  if (!UUID_PATTERN.test(eventId)) {
    return { kind: "not_found" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { kind: "unauthenticated" };
  }

  const { data, error } = await supabase.rpc("get_event_gate_stats", {
    p_event_id: eventId,
  });

  if (error) {
    if (error.code === "42501") {
      return { kind: "forbidden", message: error.message };
    }
    if (error.code === "P0002") {
      return { kind: "not_found" };
    }
    return { kind: "error", message: error.message };
  }

  if (!data) {
    return { kind: "not_found" };
  }

  return { kind: "ok", stats: data as GateStats };
}
