import Link from "@/components/shell/ActionLink";
import { ProductThumbnail } from "@/components/ProductThumbnail";
import { getProducts, getShopSettings } from "@/lib/catalogue";
import { isLowStock, formatStock } from "@/lib/stock";
import { Plus } from "lucide-react";

export async function Restock() {
  const [products, settings] = await Promise.all([
    getProducts({ activeOnly: true }), getShopSettings(),
  ]);
  const alerts = products.filter(p => isLowStock(p.stock_units, p.reorder_level, settings.low_stock_default))
    .sort((a, b) => a.stock_units - b.stock_units);
  const sold = alerts.filter(p => p.stock_units <= 0).length;
  return <section className="space-y-4">
    <div className="stock-stats">
      <Link href="/owner/stock">Products<b>{products.length}</b></Link>
      <Link href="/owner/stock?low=1">Low stock<b>{alerts.length - sold}</b></Link>
      <Link href="/owner/stock?out=1">Sold out<b>{sold}</b></Link>
    </div>
    <div className="flex items-center justify-between">
      <h2 className="text-xl font-semibold">Restock first</h2>
      <Link href="/owner/stock" className="py-2 font-semibold text-brand">All stock →</Link>
    </div>
    <div className="divide-y divide-line overflow-hidden rounded-card border border-line bg-card">
      {alerts.slice(0, 6).map(p => (
        <Link key={p.id} prefetch={false} href={`/receive?product=${p.id}`} className="flex items-center gap-3 p-3 hover:bg-bg">
          <ProductThumbnail product={p}/>
          <span className="min-w-0 flex-1 font-semibold">{p.name}</span>
          <span className={p.stock_units <= 0 ? "text-sm text-danger" : "max-w-28 text-right text-sm text-warning"}>
            {p.stock_units <= 0 ? "Sold out" : formatStock(p.stock_units,p.base_unit_name,p.packs)+" left"}
          </span>
          <span className="grid size-10 shrink-0 place-items-center rounded-control bg-success-bg text-brand"><Plus size={20}/></span>
        </Link>
      ))}
      {!alerts.length && <p className="p-4 text-muted">{products.length ? "All products are above their reorder levels." : "Add your first product to start tracking stock."}</p>}
    </div>
  </section>;
}
