import { AlertTriangle } from "lucide-react";

export function SupabaseSetupNotice() {
  return (
    <div
      role="status"
      className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-950"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <div className="space-y-1 text-sm leading-relaxed">
          <p className="font-semibold">Service temporarily unavailable</p>
          <p>
            Event data and sign-in are not configured in this environment yet. Please check back shortly.
          </p>
        </div>
      </div>
    </div>
  );
}
