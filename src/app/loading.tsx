export default function Loading() {
  return <div role="status" className="mx-auto max-w-6xl space-y-5 px-6 py-12">
    <span className="sr-only">Loading PL Academy…</span>
    <div className="h-9 w-2/3 animate-pulse rounded bg-white/10" />
    <div className="h-4 w-1/2 animate-pulse rounded bg-white/5" />
    <div className="h-40 animate-pulse rounded-xl bg-white/5" />
  </div>;
}
