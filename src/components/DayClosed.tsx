import Link from "next/link";

export function DayClosed() {
  return (
    <section className="mx-auto max-w-xl space-y-3 rounded-card border border-line bg-card p-6">
      <h1 className="page-title">Your day is closed</h1>
      <p>You have already submitted your cash-up. Sales and repayments will reopen tomorrow at midnight, Ghana time.</p>
      <Link href="/my-day" className="inline-flex min-h-12 items-center rounded-control bg-brand px-4 font-semibold text-white">
        View my day
      </Link>
    </section>
  );
}
