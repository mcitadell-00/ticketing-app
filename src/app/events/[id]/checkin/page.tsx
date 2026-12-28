import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AlertCircle, ArrowLeft, ShieldAlert } from "lucide-react";
import { GateCheckInClient } from "@/components/GateCheckInClient";
import { SupabaseSetupNotice } from "@/components/SupabaseSetupNotice";
import { getInitialGateStats } from "@/lib/checkin";
import { formatEventDateTime } from "@/lib/format";

interface CheckInPageProps {
  params: Promise<{ id: string }>;
}

async function CheckInContent({ params }: CheckInPageProps) {
  const { id } = await params;
  const result = await getInitialGateStats(id);

  if (result.kind === "unconfigured") {
    return <SupabaseSetupNotice />;
  }

  if (result.kind === "unauthenticated") {
    redirect(`/login?next=${encodeURIComponent(`/events/${id}/checkin`)}`);
  }

  if (result.kind === "not_found") {
    notFound();
  }

  if (result.kind === "forbidden") {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center text-amber-950">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-xl font-bold">Access denied</h1>
        <p className="mt-2 text-sm text-amber-900">
          Only the event creator can access gate check-in and attendance stats for this event.
        </p>
        <Link
          href={`/events/${id}`}
          className="mt-5 inline-flex h-11 items-center justify-center rounded-xl bg-teal-700 px-5 text-sm font-semibold text-white transition hover:bg-teal-800"
        >
          Back to event
        </Link>
      </div>
    );
  }

  if (result.kind === "error") {
    return (
      <div
        role="alert"
        className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800"
      >
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
        <div>
          <p className="font-semibold">Could not load gate check-in</p>
          <p className="mt-1 text-red-700">
            {result.message} (Make sure you ran{" "}
            <code className="rounded bg-red-100 px-1 py-0.5 font-mono text-xs">
              supabase/migrations/0003_stage3_checkin.sql
            </code>{" "}
            in Supabase.)
          </p>
        </div>
      </div>
    );
  }

  const { stats } = result;

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
          Gate Check-in (Creator Only)
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          {stats.event_name}
        </h1>
        <p className="text-sm text-slate-600">
          {formatEventDateTime(stats.event_date)} · {stats.venue}
        </p>
      </div>

      <GateCheckInClient initialStats={stats} />
    </div>
  );
}

export default function CheckInPage({ params }: CheckInPageProps) {
  return (
    <div className="mx-auto w-full max-w-5xl space-y-5">
      <Link
        href="/"
        className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-slate-600 transition hover:text-teal-700"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to events
      </Link>

      <Suspense
        fallback={
          <div className="space-y-4" aria-hidden="true">
            <div className="h-20 animate-pulse rounded-2xl bg-white border border-slate-200" />
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[1, 2, 3, 4].map((item) => (
                <div
                  key={item}
                  className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white"
                />
              ))}
            </div>
            <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          </div>
        }
      >
        <CheckInContent params={params} />
      </Suspense>
    </div>
  );
}
