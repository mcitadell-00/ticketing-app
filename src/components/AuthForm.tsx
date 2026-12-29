"use client";

import { useActionState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { PasswordInput } from "@/components/PasswordInput";
import type { AuthActionState } from "@/lib/actions";

interface AuthFormProps {
  mode: "login" | "signup";
  action: (
    prevState: AuthActionState,
    formData: FormData
  ) => Promise<AuthActionState>;
  nextPath: string;
  initialError?: string;
}

const initialState: AuthActionState = {};

export function AuthForm({
  mode,
  action,
  nextPath,
  initialError,
}: AuthFormProps) {
  const [state, formAction, isPending] = useActionState(action, initialState);
  const isSignup = mode === "signup";
  const displayError = state.error ?? initialError;

  return (
    <div className="mx-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
      <div className="space-y-1.5 text-center">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          {isSignup ? "Create your account" : "Welcome back"}
        </h1>
        <p className="text-sm text-slate-600">
          {isSignup
            ? "Sign up to create events and claim free tickets."
            : "Log in to manage your events and tickets."}
        </p>
      </div>

      <form action={formAction} className="mt-6 space-y-4">
        <input type="hidden" name="next" value={nextPath} />

        {displayError && (
          <div
            role="alert"
            aria-live="polite"
            className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>{displayError}</span>
          </div>
        )}

        {state.message && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-start gap-2.5 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-3 text-sm text-teal-900"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
            <span>{state.message}</span>
          </div>
        )}

        <div className="space-y-1.5">
          <label
            htmlFor="email"
            className="block text-sm font-medium text-slate-800"
          >
            Email address
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="you@example.com"
            className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="password"
              className="block text-sm font-medium text-slate-800"
            >
              Password
            </label>
            {!isSignup && (
              <Link
                href="/forgot-password"
                className="text-xs font-semibold text-teal-700 hover:text-teal-800 hover:underline"
              >
                Forgot password?
              </Link>
            )}
          </div>
          <PasswordInput
            id="password"
            name="password"
            autoComplete={isSignup ? "new-password" : "current-password"}
            minLength={isSignup ? 6 : 1}
            required
            placeholder={isSignup ? "At least 6 characters" : "Enter your password"}
          />
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white transition hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-60"
        >
          {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          {isSignup
            ? isPending
              ? "Creating account..."
              : "Sign up"
            : isPending
              ? "Logging in..."
              : "Log in"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-600">
        {isSignup ? (
          <>
            Already have an account?{" "}
            <Link
              href={
                nextPath !== "/"
                  ? `/login?next=${encodeURIComponent(nextPath)}`
                  : "/login"
              }
              className="font-semibold text-teal-700 hover:text-teal-800 hover:underline"
            >
              Log in
            </Link>
          </>
        ) : (
          <>
            New here?{" "}
            <Link
              href={
                nextPath !== "/"
                  ? `/signup?next=${encodeURIComponent(nextPath)}`
                  : "/signup"
              }
              className="font-semibold text-teal-700 hover:text-teal-800 hover:underline"
            >
              Create an account
            </Link>
          </>
        )}
      </p>

      {isSignup && (
        <p className="mt-3 text-center text-xs text-slate-500">
          By signing up, you agree to our{" "}
          <Link
            href="/privacy"
            className="font-medium text-teal-700 hover:underline"
          >
            Privacy Policy
          </Link>
          .
        </p>
      )}
    </div>
  );
}
