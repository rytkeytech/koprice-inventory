"use client";

import { BarcodeScanner } from "@/components/BarcodeScanner";
import { ScanBarcode } from "lucide-react";
import { ProductThumbnail } from "@/components/ProductThumbnail";

import { categoryScope } from "@/lib/category-tree";
import { CategoryPicker } from "@/components/CategoryPicker";

import Link from "@/components/shell/ActionLink";
import { ArrowDownUp, ChevronLeft, ChevronRight, ListFilter, Plus, Search } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import type { Category, Product } from "@/lib/catalogue";
import { formatMoney } from "@/lib/money";
import { formatStock, isLowStock } from "@/lib/stock";

const PAGE_SIZE = 20;

type Props = {
  initialLevel: "low" | "out" | "all";
  products: Product[];
  categories: Category[];
  lowStockDefault: number;
};

export function StockList({ initialLevel, products, categories, lowStockDefault }: Props) {
  const [query, setQuery] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const scope = useMemo(() => categoryScope(categories, categoryId), [categories, categoryId]);
  const [availability, setAvailability] = useState<string>(initialLevel);
  const [scan, setScan] = useState(false);
  const [showHidden, setShowHidden] = useState(false);

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sort, setSort] = useState("default");
  const [page, setPage] = useState(0);
  const toolbar = useRef<HTMLDivElement>(null);
  function changePage(next: number) {
    setPage(next);
    toolbar.current?.focus({ preventScroll: true });
    toolbar.current?.scrollIntoView({ block: "start" });
  }
  const names = useMemo(() => new Map(categories.map(c => [c.id, c.name])), [categories]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matches = products.filter((p) => {
      if (!showHidden && !p.is_active) return false;
      if (scope && !scope.has(p.category_id ?? "")) return false;
      if (availability === "out" && p.stock_units > 0) return false;
      if (availability === "low" && (p.stock_units <= 0 || !isLowStock(p.stock_units, p.reorder_level, lowStockDefault))) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.brand ?? "").toLowerCase().includes(q) ||
        p.barcode === q ||
        p.packs.some((pk) => pk.barcode === q)
      );
    });
    if (sort === "name") matches.sort((a,b) => a.name.localeCompare(b.name));
    if (sort === "units") matches.sort((a,b) => a.stock_units - b.stock_units);
    if (sort === "price") matches.sort((a,b) => b.retail_price - a.retail_price);
    return matches;
  }, [sort, products, query, scope, availability, showHidden, lowStockDefault]);

  const counts = useMemo(() => {
    const items = products.filter(p => showHidden || p.is_active);
    return [
      { id: "all", label: "Products", count: items.length },
      { id: "low", label: "Low stock", count: items.filter(p => p.stock_units > 0 && isLowStock(p.stock_units, p.reorder_level, lowStockDefault)).length },
      { id: "out", label: "Sold out", count: items.filter(p => p.stock_units <= 0).length },
    ];
  }, [products, showHidden, lowStockDefault]);

  const start = Math.min(page, Math.max(0, Math.ceil(visible.length / PAGE_SIZE) - 1)) * PAGE_SIZE;
  const controls = "flex h-11 items-center justify-center gap-2 rounded-lg border border-zinc-200 px-2 sm:px-3 font-medium shadow-xs hover:bg-zinc-50";
  const columns = "sm:grid sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_7rem] sm:items-center sm:gap-3";
  return (
    <div ref={toolbar} tabIndex={-1} className="scroll-mt-16 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-x-4 px-3 py-3 sm:px-6">
        <div role="group" aria-label="Stock level" className="stock-stats mb-1 w-full">
          {counts.map(({ id, label, count }) => (
            <button key={id} aria-pressed={availability === id}
              onClick={() => { setAvailability(id); setQuery(""); setCategoryId(""); setPage(0); }}
              className="transition-colors">
              {label}<b>{count}</b>
            </button>
          ))}
        </div>
        <div className="flex min-w-0 flex-1 items-center justify-end gap-2 max-sm:mt-2 max-sm:basis-full">
          <label className="relative min-w-0 flex-1">
            <Search aria-hidden className="absolute top-3 left-3 size-4 text-zinc-500" />
            <input type="search" aria-label="Search by name, brand or barcode" placeholder="Search"
              value={query} onChange={e => { setQuery(e.target.value); setPage(0); }}
              className="h-11 w-full rounded-lg border border-zinc-200 pr-2 pl-9 text-base shadow-xs sm:text-sm" />
          </label>
          <button className={controls+" bg-success-bg text-brand"} aria-label="Scan barcode" onClick={()=>setScan(true)}><ScanBarcode size={20}/></button>
          {scan && <BarcodeScanner onClose={()=>setScan(false)} onDetected={code=>{
            setScan(false); setQuery(code); setCategoryId(""); setAvailability("all"); setPage(0);
          }}/>}
          <button aria-expanded={filtersOpen} aria-label="Filters" onClick={() => setFiltersOpen(!filtersOpen)}
            className={controls + (categoryId || showHidden ? " bg-success-bg text-brand" : "")}>
            <ListFilter size={16} /><span className="hidden lg:inline">Filters</span>
          </button>
          <label className={controls + " relative focus-within:ring-2"}>
            <ArrowDownUp size={16} /><span className="hidden lg:inline">{sort === "default" ? "Sort" : sort === "units" ? "Stock ↑" : sort === "name" ? "A–Z" : "Price ↓"}</span>
            <select aria-label="Sort products" className="absolute inset-0 w-full cursor-pointer opacity-0"
              value={sort} onChange={e => { setSort(e.target.value); setPage(0); }}>
              <option value="default">Default order</option>
              <option value="name">Name A–Z</option>
              <option value="units">Fewest units first</option>
              <option value="price">Highest price first</option>
            </select>
          </label>
        </div>
      </div>
      <div className="flex gap-2 overflow-x-auto px-3 pb-3 sm:px-6">
        {[{id:"",name:"All"}, ...categories.filter(c=>c.is_active && !c.parent_id)].map(c=>(
          <button key={c.id} aria-pressed={categoryId===c.id} onClick={()=>{setCategoryId(c.id);setPage(0)}}
            className="min-h-10 shrink-0 rounded-full border border-line px-4 font-medium aria-pressed:bg-brand aria-pressed:text-white">{c.name}</button>
        ))}
      </div>
      {filtersOpen && (
        <div className="grid items-end gap-3 px-4 pb-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,30%)] sm:px-6">
          <CategoryPicker categories={categories} value={categoryId} onChange={id => { setCategoryId(id); setPage(0); }} filter />
          <label className="flex min-h-11 items-center gap-2">
            <input type="checkbox" checked={showHidden} onChange={e => { setShowHidden(e.target.checked); setPage(0); }} className="size-4 accent-brand" />
            Show hidden products
          </label>
        </div>
      )}
      <div className="hidden border-y border-zinc-200 bg-zinc-50 py-2.5 pr-20 pl-6 text-xs font-medium text-zinc-600 sm:block">
        <div className={columns}><span>Product</span><span>In stock</span><span>Retail price</span><span>Status</span></div>
      </div>
      <ul className="divide-y divide-zinc-100 max-sm:border-t max-sm:border-zinc-200">
        {visible.slice(start, start + PAGE_SIZE).map(p => {
          const out = p.stock_units <= 0;
          const low = isLowStock(p.stock_units, p.reorder_level, lowStockDefault);
          const category = names.get(p.category_id ?? "");
          const units = formatStock(p.stock_units, p.base_unit_name, p.packs);
          return (
            <li key={p.id} className="flex items-center gap-2 px-3 hover:bg-zinc-50 sm:gap-4 sm:px-6">
              <Link prefetch={false} href={`/owner/stock/${p.id}`}
                className={columns + " grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_minmax(0,30%)] items-center gap-2 py-3 [overflow-wrap:anywhere]"}>
                <span className="flex min-w-0 items-center gap-2 sm:gap-3">
                  <ProductThumbnail product={p} />
                  <span className="min-w-0">

                    <span className="block font-medium">{p.name}{!p.is_active && " (hidden)"}</span>
                    <span className="text-xs text-muted sm:hidden">{formatMoney(p.retail_price)} · {p.base_unit_name}</span>
                    <span className="hidden truncate text-xs text-zinc-500 sm:block">{[category, p.brand || p.barcode].filter(Boolean).join(" · ")}</span>
                  </span>
                </span>
                <span className="max-sm:text-right max-sm:font-semibold">{units}
                  <span className={"block text-xs sm:hidden "+(out?"text-danger":low?"text-warning":"text-brand")}>{out?"Sold out":low?"Low":"In stock"}</span>
                </span>
                <span className="hidden font-medium sm:block">{formatMoney(p.retail_price)}</span>
                <span className="hidden sm:block">
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2 py-0.5 text-xs font-medium">
                    <span className={"size-2 rounded-full " + (out ? "bg-rose-500" : low ? "bg-amber-500" : "bg-emerald-500")} />
                    {out ? "Out of stock" : low ? "Low stock" : "In stock"}
                  </span>
                </span>
              </Link>
              <div className="w-10 shrink-0">
                {p.is_active && <Link prefetch={false} href={`/receive?product=${p.id}`} title="Add stock" aria-label={`Add stock for ${p.name}`}
                  className="grid size-10 place-items-center rounded-xl bg-success-bg text-brand hover:border-brand hover:text-brand">
                  <Plus size={17} />
                </Link>}
              </div>
            </li>
          );
        })}
      </ul>
      {!visible.length && <p className="p-8 text-center text-zinc-500">No products match.</p>}
      <div className="flex items-center justify-between gap-2 border-t border-zinc-200 px-4 py-3 sm:px-6">
        <span aria-live="polite">{visible.length ? start + 1 : 0}–{Math.min(start + PAGE_SIZE, visible.length)} of {visible.length} products</span>
        <div className="flex gap-2">
          <button className={controls + " disabled:opacity-40"} aria-label="Previous page" disabled={!start} onClick={() => changePage(start / PAGE_SIZE - 1)}><ChevronLeft size={16} /></button>
          <button className={controls + " disabled:opacity-40"} aria-label="Next page" disabled={start + PAGE_SIZE >= visible.length} onClick={() => changePage(start / PAGE_SIZE + 1)}><ChevronRight size={16} /></button>
        </div>
      </div>
    </div>
  );
}
