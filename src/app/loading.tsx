export default function HomeLoading() {
  return (
    <div className="space-y-6 sm:space-y-8" aria-busy="true" aria-label="Loading events">
      <div className="h-44 animate-pulse rounded-3xl bg-slate-200/80" />
      <div className="h-[68px] animate-pulse rounded-2xl border border-slate-200 bg-white" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((item) => (
          <div
            key={item}
            className="h-52 animate-pulse rounded-2xl border border-slate-200 bg-white"
          />
        ))}
      </div>
    </div>
  );
}
