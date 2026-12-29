export default function CheckInLoading() {
  return (
    <div
      className="mx-auto w-full max-w-5xl space-y-5"
      aria-busy="true"
      aria-label="Loading gate check-in"
    >
      <div className="h-6 w-32 animate-pulse rounded-lg bg-slate-200" />
      <div className="h-20 animate-pulse rounded-2xl border border-slate-200 bg-white" />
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
  );
}
