import { Suspense } from "react";
import Link from "next/link";
import { StartInventory } from "@/components/StartInventory";
import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth";
import { getCosts, getProducts } from "@/lib/catalogue";
import { formatDateTime } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { ReceiveForm } from "./ReceiveForm";

export const metadata: Metadata = { title: "Add stock" };

const STATUS: Record<string, { label: string; className: string }> = {
  pending_check: { label: "Waiting for owner", className: "bg-warning-bg text-warning" },
  confirmed: { label: "Confirmed", className: "bg-success-bg text-brand" },
  queried: { label: "Owner has a question", className: "bg-danger/10 text-danger" },
};

export default async function ReceivePage({ searchParams }: PageProps<"/receive">) {
  const { product } = await searchParams;
  const selected = typeof product === "string" ? product : undefined;
  const supabase = await createClient();
  const profile = getCurrentUser();
  const [user, activeProducts, suppliers, costs] = await Promise.all([
    profile,
    getProducts({ activeOnly: true }),
    supabase.from("suppliers").select("id, name").eq("is_active", true).order("name"),
    profile.then((current) => current?.role === "owner" ? getCosts() : undefined),
  ]);

  if (!activeProducts.length) {
    const hidden = user?.role === "owner"
      ? await supabase.from("products").select("id").eq("is_active", false).limit(1)
      : null;
    return (
      <section className="mx-auto max-w-2xl page-stack">
        <h1 className="page-title">Receive stock</h1>
        {user?.role !== "owner" ? (
          <p>Ask the owner to add or activate a product before recording a delivery.</p>
        ) : hidden?.data?.length ? (
          <Link href="/owner/stock" className="block font-semibold text-brand">
            All products are hidden. Open Stock and select Show hidden products to reactivate one.
          </Link>
        ) : <StartInventory />}
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-2xl page-stack">
      <h1 className="page-title">Receive stock</h1>
      <p className="text-muted">Enter only the quantity that arrived. Saving adds it to the stock already on hand.</p>
      {user?.role === "owner" && (
        <div className="flex justify-between font-semibold text-brand">
          <Link href="/owner/stock">View stock</Link>
          <Link href="/owner/stock/new">+ New product</Link>
        </div>
      )}
      <ReceiveForm costs={costs} key={selected} selected={selected} products={activeProducts} suppliers={suppliers.data ?? []} userId={user?.id ?? ""} isOwner={user?.role === "owner"} />

      {user && (
        <Suspense fallback={<p role="status">Loading recent deliveries...</p>}>
          <RecentDeliveries userId={user.id} isOwner={user.role === "owner"} />
        </Suspense>
      )}
    </section>
  );
}

async function RecentDeliveries({ userId, isOwner }: { userId: string; isOwner: boolean }) {
  const supabase = await createClient();
  const recent = await supabase
    .from("deliveries")
    .select("id, created_at, status, note, suppliers(name), delivery_items(count)")
    .eq("received_by", userId)
    .order("created_at", { ascending: false })
    .limit(10);
  if (!recent.data?.length) return null;
  return (
    <div className="space-y-2 pt-4">
      <h2 className="text-lg font-bold">My recent deliveries</h2>
      <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-card">
        {recent.data.map((d) => {
          const status = STATUS[d.status] ?? STATUS.pending_check;
          return (
            <li key={d.id} className="flex items-start justify-between gap-3 px-4 py-3">
              <span className="min-w-0">
                <span className="block font-semibold">{d.suppliers?.name ?? "No supplier"}</span>
                <span className="block text-sm text-muted">
                  {formatDateTime(d.created_at)} · {d.delivery_items[0]?.count ?? 0} items
                </span>
                {d.status === "queried" && d.note && <span className="block text-sm text-danger">{d.note}</span>}
              </span>
              <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${status.className}`}>{isOwner && d.status === "pending_check" ? "Review needed" : status.label}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
