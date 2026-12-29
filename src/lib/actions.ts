"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSiteUrl, isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type { CheckInResult, GateStats } from "@/lib/types";
import {
  checkInCodeSchema,
  claimFreeTicketsSchema,
  createEventInputSchema,
  forgotPasswordSchema,
  loginSchema,
  parseGhsToPesewas,
  resetPasswordSchema,
  sanitizeNextPath,
  signupSchema,
  walkInDeltaSchema,
} from "@/lib/validation";

export interface AuthActionState {
  error?: string;
  message?: string;
  success?: boolean;
}

export interface CreateEventActionState {
  error?: string;
  fieldErrors?: Record<string, string>;
}

export interface ClaimTicketActionState {
  error?: string;
}

export async function signInAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  if (!isSupabaseConfigured()) {
    return {
      error:
        "Supabase is not configured yet. Copy .env.example to .env.local and add your Supabase URL and key.",
    };
  }

  const parsed = loginSchema.safeParse({
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid login details." };
  }

  const nextPath = sanitizeNextPath(String(formData.get("next") ?? "/"));
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/", "layout");
  redirect(nextPath);
}

export async function signUpAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  if (!isSupabaseConfigured()) {
    return {
      error: "Sign-up is temporarily unavailable. Please try again later.",
    };
  }

  const siteUrl = getSiteUrl();
  if (!siteUrl) {
    return {
      error:
        "Email verification is temporarily unavailable. Please contact support.",
    };
  }

  const parsed = signupSchema.safeParse({
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid sign-up details." };
  }

  const nextPath = sanitizeNextPath(String(formData.get("next") ?? "/"));
  const emailRedirectTo = `${siteUrl}/auth/callback?next=${encodeURIComponent(nextPath)}`;

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo,
    },
  });

  if (error) {
    return { error: error.message };
  }

  if (data.session) {
    revalidatePath("/", "layout");
    redirect(nextPath);
  }

  return {
    message:
      "Account created! Check your email inbox for a confirmation link before logging in.",
  };
}

export async function signOutAction(): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  revalidatePath("/", "layout");
  redirect("/");
}

export async function requestPasswordResetAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  if (!isSupabaseConfigured()) {
    return {
      error: "Password reset is temporarily unavailable. Please try again later.",
    };
  }

  const siteUrl = getSiteUrl();
  if (!siteUrl) {
    console.error("NEXT_PUBLIC_SITE_URL is missing or invalid.");
    return {
      error:
        "Password reset is temporarily unavailable. Please contact support.",
    };
  }

  const parsed = forgotPasswordSchema.safeParse({
    email: String(formData.get("email") ?? ""),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Enter a valid email address." };
  }

  const supabase = await createClient();
  const redirectTo = `${siteUrl}/auth/callback?next=/reset-password`;
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo,
  });

  if (error) {
    console.error("Password reset request failed:", error.message);
  }

  // Always return the same message to prevent email enumeration.
  return {
    message:
      "If an account exists for that email, we've sent a password reset link. Check your inbox and spam folder.",
  };
}

export async function updatePasswordAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  if (!isSupabaseConfigured()) {
    return {
      error: "Password reset is temporarily unavailable. Please try again later.",
    };
  }

  const parsed = resetPasswordSchema.safeParse({
    password: String(formData.get("password") ?? ""),
    confirmPassword: String(formData.get("confirmPassword") ?? ""),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Check your new password and try again.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      error:
        "Your reset link has expired or is invalid. Please request a new password reset email.",
    };
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/", "layout");
  return {
    success: true,
    message: "Your password has been updated. You're now signed in.",
  };
}

export async function createEventAction(
  _prevState: CreateEventActionState,
  formData: FormData
): Promise<CreateEventActionState> {
  if (!isSupabaseConfigured()) {
    return {
      error:
        "Supabase is not configured yet. Copy .env.example to .env.local and add your Supabase URL and key.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/events/new");
  }

  const rawTicketTypes = String(formData.get("ticketTypesJson") ?? "[]");
  let parsedTicketsInput: unknown = [];
  try {
    parsedTicketsInput = JSON.parse(rawTicketTypes);
  } catch {
    return { error: "Could not read ticket types. Please check your entries and try again." };
  }

  const rawInput = {
    name: String(formData.get("name") ?? ""),
    description: String(formData.get("description") ?? ""),
    eventDateIso: String(formData.get("eventDateIso") ?? ""),
    venue: String(formData.get("venue") ?? ""),
    capacity: String(formData.get("capacity") ?? ""),
    ticketTypes: parsedTicketsInput,
  };

  const parsed = createEventInputSchema.safeParse(rawInput);

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".");
      if (key && !fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return {
      error: parsed.error.issues[0]?.message ?? "Please fix the highlighted fields.",
      fieldErrors,
    };
  }

  const eventDate = new Date(parsed.data.eventDateIso);
  if (eventDate.getTime() <= Date.now()) {
    const message = "Event date and time must be in the future.";
    return {
      error: message,
      fieldErrors: { eventDateIso: message },
    };
  }

  const ticketPayload = parsed.data.ticketTypes.map((tier) => {
    const pesewas = parseGhsToPesewas(tier.price);
    return {
      name: tier.name,
      price_pesewas: pesewas ?? 0,
      quantity_limit: tier.quantityLimit,
    };
  });

  const { data: eventId, error } = await supabase.rpc("create_event_with_tickets", {
    p_name: parsed.data.name,
    p_description: parsed.data.description || null,
    p_event_date: eventDate.toISOString(),
    p_venue: parsed.data.venue,
    p_capacity: parsed.data.capacity,
    p_ticket_types: ticketPayload,
  });

  if (error || !eventId) {
    return {
      error:
        error?.message ??
        "Could not create your event. Confirm you ran the SQL migrations in Supabase.",
    };
  }

  revalidatePath("/");
  redirect(`/events/${eventId}?created=1`);
}

export async function claimFreeTicketsAction(
  _prevState: ClaimTicketActionState,
  formData: FormData
): Promise<ClaimTicketActionState> {
  if (!isSupabaseConfigured()) {
    return {
      error:
        "Supabase is not configured yet. Copy .env.example to .env.local and add your Supabase URL and key.",
    };
  }

  const parsed = claimFreeTicketsSchema.safeParse({
    eventId: String(formData.get("eventId") ?? ""),
    ticketTypeId: String(formData.get("ticketTypeId") ?? ""),
    quantity: String(formData.get("quantity") ?? "1"),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Please check your ticket selection.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/events/${parsed.data.eventId}`)}`);
  }

  const { data, error } = await supabase.rpc("claim_free_tickets", {
    p_ticket_type_id: parsed.data.ticketTypeId,
    p_quantity: parsed.data.quantity,
  });

  if (error) {
    return { error: error.message };
  }

  const claimedCount = Array.isArray(data) ? data.length : parsed.data.quantity;

  revalidatePath("/");
  revalidatePath(`/events/${parsed.data.eventId}`);
  revalidatePath("/tickets");
  redirect(`/tickets?claimed=${claimedCount}`);
}

export async function checkInTicketAction(
  eventId: string,
  code: string
): Promise<{ result?: CheckInResult; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { error: "Supabase is not configured yet." };
  }

  const parsed = checkInCodeSchema.safeParse({ eventId, code });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Enter a valid ticket code." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Please log in to check tickets in." };
  }

  const { data, error } = await supabase.rpc("check_in_ticket", {
    p_event_id: parsed.data.eventId,
    p_code: parsed.data.code,
  });

  if (error) {
    return { error: error.message };
  }

  return { result: data as CheckInResult };
}

export async function adjustWalkInAction(
  eventId: string,
  delta: 1 | -1
): Promise<{ stats?: GateStats; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { error: "Supabase is not configured yet." };
  }

  const parsed = walkInDeltaSchema.safeParse({ eventId, delta });
  if (!parsed.success) {
    return { error: "Invalid walk-in adjustment." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Please log in to update walk-ins." };
  }

  const { data, error } = await supabase.rpc("adjust_walk_in_count", {
    p_event_id: parsed.data.eventId,
    p_delta: parsed.data.delta,
  });

  if (error) {
    return { error: error.message };
  }

  return { stats: data as GateStats };
}

export async function refreshGateStatsAction(
  eventId: string
): Promise<{ stats?: GateStats; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { error: "Supabase is not configured yet." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Please log in to view gate stats." };
  }

  const { data, error } = await supabase.rpc("get_event_gate_stats", {
    p_event_id: eventId,
  });

  if (error) {
    return { error: error.message };
  }

  return { stats: data as GateStats };
}

export async function deleteEventAction(
  eventId: string
): Promise<{ error?: string }> {
  if (!isSupabaseConfigured()) {
    return { error: "Service is temporarily unavailable." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/events/${eventId}`)}`);
  }

  const { error } = await supabase.rpc("delete_event", {
    p_event_id: eventId,
  });

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/");
  revalidatePath("/tickets");
  redirect("/?deleted=1");
}

export async function cancelEventAction(
  eventId: string
): Promise<{ error?: string; cancelledAt?: string }> {
  if (!isSupabaseConfigured()) {
    return { error: "Service is temporarily unavailable." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/events/${eventId}`)}`);
  }

  const { data, error } = await supabase.rpc("cancel_event", {
    p_event_id: eventId,
  });

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/");
  revalidatePath(`/events/${eventId}`);
  revalidatePath(`/events/${eventId}/checkin`);
  revalidatePath("/tickets");
  return { cancelledAt: String(data) };
}
