"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  Keyboard,
  Loader2,
  Minus,
  Plus,
  RefreshCw,
  TicketCheck,
  Users,
  XCircle,
} from "lucide-react";
import { QrScanner } from "@/components/QrScanner";
import {
  adjustWalkInAction,
  checkInTicketAction,
  refreshGateStatsAction,
} from "@/lib/actions";
import { formatCapacity, formatEventDateTime } from "@/lib/format";
import type { CheckInResult, GateStats } from "@/lib/types";

interface GateCheckInClientProps {
  initialStats: GateStats;
}

const POLL_INTERVAL_MS = 5000;

export function GateCheckInClient({ initialStats }: GateCheckInClientProps) {
  const [stats, setStats] = useState<GateStats>(initialStats);
  const [manualCode, setManualCode] = useState("");
  const [isCheckingIn, setIsCheckingIn] = useState(false);
  const [isAdjustingWalkIn, setIsAdjustingWalkIn] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [banner, setBanner] = useState<CheckInResult | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const pollingRef = useRef(false);

  const handleRefresh = useCallback(async (silent = false) => {
    if (pollingRef.current) return;
    pollingRef.current = true;
    if (!silent) setIsRefreshing(true);
    try {
      const response = await refreshGateStatsAction(stats.event_id);
      if (response.stats) {
        setStats(response.stats);
      } else if (response.error && !silent) {
        setActionError(response.error);
      }
    } finally {
      pollingRef.current = false;
      if (!silent) setIsRefreshing(false);
    }
  }, [stats.event_id]);

  // Live poll every 5 seconds while tab is visible.
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") {
        void handleRefresh(true);
      }
    }, POLL_INTERVAL_MS);

    return () => clearInterval(id);
  }, [handleRefresh]);

  const isCancelled = Boolean(stats.cancelled_at);

  const handleCheckIn = useCallback(
    async (rawCode: string, clearManual = false) => {
      const code = rawCode.trim();
      if (!code || isCheckingIn || isCancelled) return;

      setActionError(null);
      setIsCheckingIn(true);

      try {
        const response = await checkInTicketAction(stats.event_id, code);
        if (response.error) {
          setActionError(response.error);
          setBanner(null);
          return;
        }
        if (response.result) {
          setBanner(response.result);
          setStats(response.result.stats);
          if (clearManual && response.result.status === "checked_in") {
            setManualCode("");
          }
          if (typeof navigator !== "undefined" && "vibrate" in navigator) {
            if (response.result.status === "checked_in") {
              navigator.vibrate([80]);
            } else {
              navigator.vibrate([80, 60, 80]);
            }
          }
        }
      } finally {
        setIsCheckingIn(false);
      }
    },
    [isCancelled, isCheckingIn, stats.event_id]
  );

  async function handleManualSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await handleCheckIn(manualCode, true);
  }

  async function handleWalkIn(delta: 1 | -1) {
    if (isAdjustingWalkIn || isCancelled) return;
    if (delta === -1 && stats.walk_in_count <= 0) return;

    setActionError(null);
    setIsAdjustingWalkIn(true);
    try {
      const response = await adjustWalkInAction(stats.event_id, delta);
      if (response.error) {
        setActionError(response.error);
        return;
      }
      if (response.stats) {
        setStats(response.stats);
      }
    } finally {
      setIsAdjustingWalkIn(false);
    }
  }

  const bannerStyles = (() => {
    if (!banner) return null;
    if (banner.status === "checked_in") {
      return {
        box: "border-emerald-300 bg-emerald-50 text-emerald-950",
        icon: <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-700" />,
      };
    }
    if (banner.status === "already_checked_in" || banner.status === "ambiguous") {
      return {
        box: "border-amber-300 bg-amber-50 text-amber-950",
        icon: <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-amber-600" />,
      };
    }
    return {
      box: "border-red-300 bg-red-50 text-red-950",
      icon: <XCircle className="mt-0.5 h-6 w-6 shrink-0 text-red-600" />,
    };
  })();

  return (
    <div className="space-y-6">
      {isCancelled && stats.cancelled_at && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-900"
        >
          <Ban className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          <span>
            This event was cancelled on {formatEventDateTime(stats.cancelled_at)}. Gate check-in and walk-in tracking are closed, and historical counts remain visible below.
          </span>
        </div>
      )}

      {/* Live Attendance Stats */}
      <section aria-label="Live attendance dashboard" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
            Live dashboard · auto-refreshes every 5s
          </div>
          <button
            type="button"
            onClick={() => void handleRefresh(false)}
            disabled={isRefreshing}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`}
            />
            Refresh
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-medium text-slate-500">Tickets claimed</p>
            <p className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">
              {formatCapacity(stats.tickets_claimed)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              of {formatCapacity(stats.capacity)} capacity
            </p>
          </div>

          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 shadow-xs">
            <p className="text-xs font-medium text-emerald-800">Checked in</p>
            <p className="mt-1 text-2xl font-bold text-emerald-900 sm:text-3xl">
              {formatCapacity(stats.tickets_checked_in)}
            </p>
            <p className="mt-1 text-xs text-emerald-700">Tickets scanned</p>
          </div>

          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 shadow-xs">
            <p className="text-xs font-medium text-amber-800">Not yet arrived</p>
            <p className="mt-1 text-2xl font-bold text-amber-950 sm:text-3xl">
              {formatCapacity(stats.not_yet_arrived)}
            </p>
            <p className="mt-1 text-xs text-amber-700">Claimed, awaiting scan</p>
          </div>

          <div className="rounded-2xl border border-teal-200 bg-teal-50/70 p-4 shadow-xs">
            <p className="text-xs font-medium text-teal-800">
              Walk-ins (separate)
            </p>
            <p className="mt-1 text-2xl font-bold text-teal-950 sm:text-3xl">
              {formatCapacity(stats.walk_in_count)}
            </p>
            <p className="mt-1 text-xs text-teal-700">
              Total inside: {formatCapacity(stats.total_entered)}
            </p>
          </div>
        </div>
      </section>

      {/* Walk-in Counter */}
      <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Walk-in Counter
            </h2>
            <p className="text-xs text-slate-500">
              Counted separately from claimed tickets ({formatCapacity(stats.walk_in_count)} recorded).
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleWalkIn(-1)}
            disabled={isCancelled || isAdjustingWalkIn || stats.walk_in_count <= 0}
            className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 sm:flex-none"
          >
            <Minus className="h-4 w-4" />
            Undo (-1)
          </button>

          <button
            type="button"
            onClick={() => void handleWalkIn(1)}
            disabled={isCancelled || isAdjustingWalkIn}
            className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60 sm:flex-none"
          >
            {isAdjustingWalkIn ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            +1 Walk-in
          </button>
        </div>
      </section>

      {/* Scan Result / Error Feedback */}
      {actionError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-800"
        >
          <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          <span>{actionError}</span>
        </div>
      )}

      {banner && bannerStyles && (
        <div
          role="status"
          aria-live="polite"
          className={`flex items-start gap-3 rounded-2xl border-2 px-4 py-4 ${bannerStyles.box}`}
        >
          {bannerStyles.icon}
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-base font-bold">{banner.message}</p>
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
              {banner.short_code && (
                <span className="rounded-md bg-white/80 px-2 py-0.5 font-mono">
                  {banner.short_code}
                </span>
              )}
              {banner.tier_name && (
                <span className="rounded-md bg-white/80 px-2 py-0.5">
                  {banner.tier_name}
                </span>
              )}
              {banner.checked_in_at && (
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  {formatEventDateTime(banner.checked_in_at)}
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Camera Scanner + Manual Code Fallback */}
      <div className="grid gap-6 lg:grid-cols-[1.15fr_1fr]">
        <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          {isCancelled ? (
            <div className="rounded-2xl border border-dashed border-red-200 bg-red-50/60 px-5 py-8 text-center">
              <Ban className="mx-auto h-8 w-8 text-red-500" />
              <p className="mt-2 text-sm font-semibold text-red-900">
                Check-in closed
              </p>
              <p className="mt-1 text-xs text-red-800">
                This event has been cancelled. Tickets can no longer be scanned or checked in.
              </p>
            </div>
          ) : (
            <>
              <QrScanner
                onScan={(code) => handleCheckIn(code, false)}
                isBusy={isCheckingIn}
              />

              <form
                onSubmit={handleManualSubmit}
                className="space-y-2.5 border-t border-slate-200 pt-5"
              >
                <label
                  htmlFor="manual-ticket-code"
                  className="flex items-center gap-2 text-sm font-semibold text-slate-900"
                >
                  <Keyboard className="h-4 w-4 text-teal-700" />
                  Manual code entry
                </label>
                <p className="text-xs text-slate-500">
                  Use this if the camera fails. Enter the short code (e.g.{" "}
                  <span className="font-mono font-medium">AP-1A2B3C4D</span>) or full QR token.
                </p>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    id="manual-ticket-code"
                    type="text"
                    value={manualCode}
                    onChange={(e) => setManualCode(e.target.value)}
                    placeholder="AP-XXXXXXXX or full token"
                    autoCapitalize="characters"
                    autoComplete="off"
                    className="h-11 flex-1 rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-base text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                  />
                  <button
                    type="submit"
                    disabled={isCheckingIn || !manualCode.trim()}
                    className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isCheckingIn ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Checking...
                      </>
                    ) : (
                      <>
                        <TicketCheck className="h-4 w-4" />
                        Check in
                      </>
                    )}
                  </button>
                </div>
              </form>
            </>
          )}
        </section>

        {/* Tier Breakdown & Recent Check-ins */}
        <div className="space-y-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-base font-semibold text-slate-900">
              By ticket tier
            </h2>
            <ul className="mt-3 divide-y divide-slate-100">
              {stats.tier_breakdown.map((tier) => (
                <li
                  key={tier.ticket_type_id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-1 last:pb-1 text-sm"
                >
                  <div>
                    <p className="font-semibold text-slate-900">{tier.name}</p>
                    <p className="text-xs text-slate-500">
                      {formatCapacity(tier.claimed)} claimed /{" "}
                      {formatCapacity(tier.quantity_limit)} limit
                    </p>
                  </div>
                  <div className="text-right text-xs">
                    <p className="font-semibold text-emerald-700">
                      {formatCapacity(tier.checked_in)} checked in
                    </p>
                    <p className="text-amber-700">
                      {formatCapacity(tier.not_yet_arrived)} waiting
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-base font-semibold text-slate-900">
              Recent check-ins
            </h2>
            {stats.recent_check_ins.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                No tickets checked in yet.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100">
                {stats.recent_check_ins.map((entry, index) => (
                  <li
                    key={`${entry.short_code}-${entry.checked_in_at}-${index}`}
                    className="flex items-center justify-between gap-3 py-2.5 first:pt-1 last:pb-1 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-mono font-semibold text-slate-800">
                        {entry.short_code}
                      </span>
                      <span className="text-slate-600">{entry.tier_name}</span>
                    </div>
                    <span className="shrink-0 text-slate-400">
                      {formatEventDateTime(entry.checked_in_at)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
