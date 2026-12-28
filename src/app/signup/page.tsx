import { Suspense } from "react";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import { SupabaseSetupNotice } from "@/components/SupabaseSetupNotice";
import { signUpAction } from "@/lib/actions";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { sanitizeNextPath } from "@/lib/validation";

interface SignupPageProps {
  searchParams: Promise<{
    next?: string | string[];
  }>;
}

function getParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

async function SignupContent({
  searchParams,
}: {
  searchParams: SignupPageProps["searchParams"];
}) {
  await io();
  const params = await searchParams;
  const nextPath = sanitizeNextPath(getParam(params.next));
  const configured = isSupabaseConfigured();

  if (configured) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      redirect(nextPath);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md space-y-5 py-4 sm:py-8">
      {!configured && <SupabaseSetupNotice />}
      <AuthForm mode="signup" action={signUpAction} nextPath={nextPath} />
    </div>
  );
}

export default function SignupPage({ searchParams }: SignupPageProps) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto my-8 h-96 w-full max-w-md animate-pulse rounded-2xl border border-slate-200 bg-white" />
      }
    >
      <SignupContent searchParams={searchParams} />
    </Suspense>
  );
}
