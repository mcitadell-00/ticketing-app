import { AlertTriangle } from "lucide-react";

export function SupabaseSetupNotice() {
  return (
    <div
      role="status"
      className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-950"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <div className="space-y-2 text-sm leading-relaxed">
          <p className="font-semibold">Connect Supabase to finish setup</p>
          <p>
            Run{" "}
            <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">
              supabase/migrations/0001_stage1_init.sql
            </code>{" "}
            in your Supabase SQL Editor, copy{" "}
            <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">
              .env.example
            </code>{" "}
            to{" "}
            <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">
              .env.local
            </code>
            , add your Project URL and Publishable/Anon key, then restart the dev server.
          </p>
        </div>
      </div>
    </div>
  );
}
