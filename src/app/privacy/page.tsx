import Link from "next/link";
import { ArrowLeft, Shield } from "lucide-react";

export const metadata = {
  title: "Privacy Policy — AkwaabaPass",
  description:
    "How AkwaabaPass handles your account, event, ticket, and camera data.",
};

export default function PrivacyPage() {
  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <Link
        href="/"
        className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-slate-600 transition hover:text-teal-700"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to events
      </Link>

      <article className="space-y-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Privacy Policy
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Plain-English overview of how AkwaabaPass handles your information.
            </p>
          </div>
        </div>

        <section className="space-y-2 border-t border-slate-100 pt-5 text-sm leading-relaxed text-slate-700">
          <h2 className="text-base font-semibold text-slate-900">
            1. What we collect
          </h2>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              <strong>Account details:</strong> Your email address and encrypted password (managed by Supabase Auth) when you sign up, log in, or reset your password.
            </li>
            <li>
              <strong>Events you publish:</strong> Event name, description, date and time, venue, capacity, ticket tiers, and prices in Ghana cedis (GH₵).
            </li>
            <li>
              <strong>Tickets &amp; check-ins:</strong> Free tickets you claim, their unique QR token, claim time, check-in time, and separate walk-in counts recorded by event creators.
            </li>
          </ul>
        </section>

        <section className="space-y-2 border-t border-slate-100 pt-5 text-sm leading-relaxed text-slate-700">
          <h2 className="text-base font-semibold text-slate-900">
            2. No payment information collected
          </h2>
          <p>
            AkwaabaPass currently supports <strong>free tickets only</strong>. Paid ticket types are labeled &ldquo;Payments coming soon&rdquo;. We do not collect card details, bank information, or Mobile Money PINs/numbers.
          </p>
        </section>

        <section className="space-y-2 border-t border-slate-100 pt-5 text-sm leading-relaxed text-slate-700">
          <h2 className="text-base font-semibold text-slate-900">
            3. How we protect your data
          </h2>
          <p>
            Your session is stored in secure cookies. Database access uses strict Row Level Security: only you can view your claimed tickets, and only an event&apos;s creator can scan tickets and view attendance totals for that event. Public visitors can only see published event details and aggregate remaining ticket counts.
          </p>
        </section>

        <section className="space-y-2 border-t border-slate-100 pt-5 text-sm leading-relaxed text-slate-700">
          <h2 className="text-base font-semibold text-slate-900">
            4. Camera access for QR scanning
          </h2>
          <p>
            When an event creator taps <strong>Start Camera</strong> on the gate check-in screen, the camera feed runs locally inside their browser solely to decode ticket QR codes. No photos or video are uploaded, recorded, or stored on our servers.
          </p>
        </section>

        <section className="space-y-2 border-t border-slate-100 pt-5 text-sm leading-relaxed text-slate-700">
          <h2 className="text-base font-semibold text-slate-900">
            5. Hosting &amp; international data storage
          </h2>
          <p>
            Your data is processed by <strong>Supabase</strong> (database and authentication) and <strong>Vercel</strong> (web hosting) and may be stored outside Ghana.
          </p>
        </section>

        <section className="space-y-2 border-t border-slate-100 pt-5 text-sm leading-relaxed text-slate-700">
          <h2 className="text-base font-semibold text-slate-900">
            6. Your choices &amp; contact
          </h2>
          <p>
            For questions, data access requests, or account deletion requests, email{" "}
            <a
              href="mailto:mcitadell.00@gmail.com"
              className="font-semibold text-teal-700 hover:underline"
            >
              mcitadell.00@gmail.com
            </a>
            .
          </p>
        </section>
      </article>
    </div>
  );
}
