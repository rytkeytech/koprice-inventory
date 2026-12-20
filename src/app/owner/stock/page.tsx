import type { Metadata } from "next";
import Link from "@/components/shell/ActionLink";
import { StartInventory } from "@/components/StartInventory";
import { ClipboardList, FileSpreadsheet, PackageMinus, Ellipsis, PackagePlus, Plus, SearchX } from "lucide-react";
import { getCategories, getCosts, getProducts, getShopSettings } from "@/lib/catalogue";
import { formatMoney } from "@/lib/money";
import { StockList } from "./StockList";

export const metadata: Metadata = { title: "Stock" };

export default async function StockPage({ searchParams }: PageProps<"/owner/stock">) {
  const [products, categories, costs, settings, filters] = await Promise.all([
    getProducts(),
    getCategories(),
    getCosts(),
    getShopSettings(),
    searchParams,
  ]);

  if (!products.length) {
    return (
      <section className="page-stack">
        <h1 className="page-title">Inventory</h1>
        <StartInventory />
      </section>
    );
  }

  const level = filters.out === "1" ? "out" : filters.low === "1" ? "low" : "all";
  const stockValue = products
    .filter((p) => p.is_active)
    .reduce((sum, p) => sum + p.stock_units * (costs.get(p.id) ?? 0), 0);

  return (
    <section className="rounded-xl border border-zinc-200 bg-white text-zinc-900 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 p-4 sm:px-6">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Inventory</h1>
          <p className="text-sm text-zinc-500">Value at cost <strong className="ml-1 font-medium text-zinc-800">{formatMoney(stockValue)}</strong></p>
        </div>
        <div className="flex items-center gap-2 text-sm font-medium">
          <Link href="/receive" className="flex min-h-10 items-center gap-1.5 rounded-lg border border-zinc-200 px-2.5 max-[360px]:px-2 shadow-xs hover:bg-zinc-50">
            <PackagePlus className="max-[360px]:hidden" size={16} aria-hidden /> Add stock
          </Link>
          <Link href="/owner/stock/new" className="flex min-h-10 items-center gap-1 rounded-lg bg-zinc-900 px-2.5 max-[360px]:px-2 text-white shadow-xs hover:bg-zinc-700">
            <Plus className="max-[360px]:hidden" size={16} aria-hidden /> New product
          </Link>
          <details className="relative">
            <summary aria-label="Stock counts, losses and Excel import" title="More stock tools" className="flex size-10 cursor-pointer list-none items-center justify-center rounded-lg border border-zinc-200 hover:bg-zinc-50">
              <Ellipsis size={18} />
            </summary>
            <div className="absolute top-12 right-0 z-10 grid w-52 gap-1 rounded-xl border border-zinc-200 bg-white p-1 shadow-lg">
                <QuickLink href="/owner/stock/import" icon={<FileSpreadsheet className="size-5" aria-hidden="true" />}>
                  Import from Excel
                </QuickLink>
                <QuickLink href="/owner/stock/counts" icon={<ClipboardList className="size-5" aria-hidden="true" />}>
                  Stock counts
                </QuickLink>
                <QuickLink href="/owner/stock/missing" icon={<SearchX className="size-5" aria-hidden="true" />}>
                  Missing stock
                </QuickLink>
                <QuickLink href="/owner/stock/adjust" icon={<PackageMinus className="size-5" aria-hidden="true" />}>
                  Damaged / expired
                </QuickLink>
              </div>
          </details>
        </div>
      </div>

      <StockList key={level} initialLevel={level} products={products} categories={categories} lowStockDefault={settings.low_stock_default} />
    </section>
  );
}

function QuickLink({ href, icon, children }: { href: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="flex min-h-12 items-center gap-2 rounded-lg hover:bg-zinc-50 px-3 py-2 text-sm font-semibold text-ink hover:border-brand hover:text-brand"
    >
      <span className="text-brand">{icon}</span>
      {children}
    </Link>
  );
}
