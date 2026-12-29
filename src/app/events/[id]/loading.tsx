export default function EventDetailLoading() {
  return (
    <div
      className="mx-auto w-full max-w-4xl space-y-5"
      aria-busy="true"
      aria-label="Loading event details"
    >
      <div className="h-6 w-32 animate-pulse rounded-lg bg-slate-200" />
      <div className="h-[460px] animate-pulse rounded-3xl border border-slate-200 bg-white" />
    </div>
  );
}
