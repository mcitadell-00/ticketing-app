import { Suspense } from "react";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { ResetPasswordForm } from "@/components/ResetPasswordForm";
import { SupabaseSetupNotice } from "@/components/SupabaseSetupNotice";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

async function ResetPasswordContent() {
  await io();

  if (!isSupabaseConfigured()) {
    return (
      <div className="mx-auto w-full max-w-md py-4 sm:py-8">
        <SupabaseSetupNotice />
      </div>
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(
      `/forgot-password?error=${encodeURIComponent(
        "Your reset link has expired or is invalid. Please request a new one."
      )}`
    );
  }

  return (
    <div className="mx-auto w-full max-w-md py-4 sm:py-8">
      <ResetPasswordForm />
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto my-8 h-80 w-full max-w-md animate-pulse rounded-2xl border border-slate-200 bg-white" />
      }
    >
      <ResetPasswordContent />
    </Suspense>
  );
}
