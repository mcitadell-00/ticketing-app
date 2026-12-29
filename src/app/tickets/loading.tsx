export default function TicketsLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading tickets">
      <div className="space-y-2">
        <div className="h-8 w-44 animate-pulse rounded-lg bg-slate-200" />
        <div className="h-4 w-72 max-w-full animate-pulse rounded-lg bg-slate-200" />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {[1, 2].map((item) => (
          <div
            key={item}
            className="h-56 animate-pulse rounded-3xl border border-slate-200 bg-white"
          />
        ))}
      </div>
    </div>
  );
}
