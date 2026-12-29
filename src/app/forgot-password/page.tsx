import { Suspense } from "react";
import { ForgotPasswordForm } from "@/components/ForgotPasswordForm";
import { SupabaseSetupNotice } from "@/components/SupabaseSetupNotice";
import { isSupabaseConfigured } from "@/lib/supabase/env";

interface ForgotPasswordPageProps {
  searchParams: Promise<{ error?: string | string[] }>;
}

function getParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

async function ForgotPasswordContent({
  searchParams,
}: ForgotPasswordPageProps) {
  const params = await searchParams;
  const initialError = getParam(params.error) || undefined;
  const configured = isSupabaseConfigured();

  return (
    <div className="mx-auto w-full max-w-md space-y-5 py-4 sm:py-8">
      {!configured && <SupabaseSetupNotice />}
      <ForgotPasswordForm initialError={initialError} />
    </div>
  );
}

export default function ForgotPasswordPage({
  searchParams,
}: ForgotPasswordPageProps) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto my-8 h-80 w-full max-w-md animate-pulse rounded-2xl border border-slate-200 bg-white" />
      }
    >
      <ForgotPasswordContent searchParams={searchParams} />
    </Suspense>
  );
}
