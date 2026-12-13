export default function PageLoading() {
  return (
    <div className="space-y-4" role="status">
      <span className="sr-only">Loading page</span>
      <div className="h-8 w-40 animate-pulse rounded-control bg-line" />
      <div className="h-32 animate-pulse rounded-card bg-line/70" />
    </div>
  );
}
