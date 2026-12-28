import { Suspense } from "react";
import { io } from "next/cache";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { CreateEventForm } from "@/components/CreateEventForm";
import { SupabaseSetupNotice } from "@/components/SupabaseSetupNotice";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

async function CreateEventGate() {
  await io();
  const configured = isSupabaseConfigured();

  if (!configured) {
    return (
      <div className="space-y-5">
        <SupabaseSetupNotice />
        <CreateEventForm />
      </div>
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/events/new");
  }

  return <CreateEventForm />;
}

export default function NewEventPage() {
  return (
    <div className="mx-auto w-full max-w-2xl space-y-6">
      <div className="space-y-2">
        <Link
          href="/"
          className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-slate-600 transition hover:text-teal-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to events
        </Link>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Create an Event
        </h1>
        <p className="text-sm text-slate-600">
          Add your event details and one or more ticket tiers priced in Ghana cedis (GH₵).
        </p>
      </div>

      <Suspense
        fallback={
          <div className="h-[540px] animate-pulse rounded-2xl border border-slate-200 bg-white" />
        }
      >
        <CreateEventGate />
      </Suspense>
    </div>
  );
}
