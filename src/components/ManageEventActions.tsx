"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Ban, Loader2, Trash2 } from "lucide-react";
import { cancelEventAction, deleteEventAction } from "@/lib/actions";

interface ManageEventActionsProps {
  eventId: string;
  eventName: string;
  claimedCount: number;
  isCancelled: boolean;
}

export function ManageEventActions({
  eventId,
  eventName,
  claimedCount,
  isCancelled,
}: ManageEventActionsProps) {
  const router = useRouter();
  const [confirmMode, setConfirmMode] = useState<"delete" | "cancel" | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const canDelete = claimedCount === 0;
  const canCancel = claimedCount > 0 && !isCancelled;

  if (!canDelete && !canCancel) {
    return null;
  }

  function handleConfirmDelete() {
    setError(null);
    startTransition(async () => {
      const response = await deleteEventAction(eventId);
      if (response?.error) {
        setError(response.error);
        setConfirmMode(null);
        router.refresh();
      }
    });
  }

  function handleConfirmCancel() {
    setError(null);
    startTransition(async () => {
      const response = await cancelEventAction(eventId);
      if (response?.error) {
        setError(response.error);
        setConfirmMode(null);
      } else {
        setConfirmMode(null);
        router.refresh();
      }
    });
  }

  return (
    <section
      aria-label="Manage event"
      className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-0.5">
          <h2 className="text-sm font-semibold text-slate-900">
            Manage event
          </h2>
          <p className="text-xs leading-relaxed text-slate-600">
            {canDelete
              ? "No tickets have been claimed yet, so you can permanently delete this event."
              : `${claimedCount} ${claimedCount === 1 ? "ticket has" : "tickets have"} already been claimed, so this event can't be deleted. You can cancel it instead.`}
          </p>
        </div>

        {confirmMode === null && (
          <div className="shrink-0">
            {canDelete ? (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setConfirmMode("delete");
                }}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 text-sm font-semibold text-red-700 transition hover:bg-red-100 sm:w-auto"
              >
                <Trash2 className="h-4 w-4" />
                Delete event
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setConfirmMode("cancel");
                }}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 text-sm font-semibold text-amber-900 transition hover:bg-amber-100 sm:w-auto"
              >
                <Ban className="h-4 w-4" />
                Cancel event
              </button>
            )}
          </div>
        )}
      </div>

      {error && (
        <div
          role="alert"
          aria-live="polite"
          className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <span>{error}</span>
        </div>
      )}

      {confirmMode === "delete" && (
        <div
          role="region"
          aria-label="Confirm event deletion"
          className="space-y-3 rounded-xl border border-red-200 bg-red-50 p-4"
        >
          <p className="text-sm font-semibold text-red-900">
            Delete &ldquo;{eventName}&rdquo; permanently?
          </p>
          <p className="text-xs leading-relaxed text-red-800">
            This will remove the event and all its ticket tiers. This action cannot be undone.
          </p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setConfirmMode(null)}
              disabled={isPending}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
            >
              Go back
            </button>
            <button
              type="button"
              onClick={handleConfirmDelete}
              disabled={isPending}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
            >
              {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {isPending ? "Deleting..." : "Yes, delete event"}
            </button>
          </div>
        </div>
      )}

      {confirmMode === "cancel" && (
        <div
          role="region"
          aria-label="Confirm event cancellation"
          className="space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-4"
        >
          <p className="text-sm font-semibold text-amber-950">
            Cancel &ldquo;{eventName}&rdquo;?
          </p>
          <p className="text-xs leading-relaxed text-amber-900">
            Cancelling will stop all new ticket claims and close gate check-in. Existing tickets will remain visible to holders as <strong>Cancelled</strong>. This action cannot be undone.
          </p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setConfirmMode(null)}
              disabled={isPending}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
            >
              Go back
            </button>
            <button
              type="button"
              onClick={handleConfirmCancel}
              disabled={isPending}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-amber-700 px-4 text-sm font-semibold text-white transition hover:bg-amber-800 disabled:opacity-60"
            >
              {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {isPending ? "Cancelling..." : "Yes, cancel event"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
