"use client";

import Link from "next/link";
import { Camera, CheckCircle2, ImageIcon, LoaderCircle, Minus, Plus, Trash2 } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { ProductPicker } from "@/components/ProductPicker";
import { FormAlert } from "@/components/ui/form";
import type { Product } from "@/lib/catalogue";
import { compressImage, extensionFor } from "@/lib/image";
import { deliveryTotals, formatStock } from "@/lib/stock";
import { optionsFor, type SellOptionView } from "@/lib/sell-options";
import { createClient } from "@/lib/supabase/client";
import { addSupplier, recordDelivery } from "./actions";

type Supplier = { id: string; name: string };
type Line = { option: SellOptionView; qty: number; cost: string };

type Props = {
  costs?: Map<string, number>;
  selected?: string;
  products: Product[];
  suppliers: Supplier[];
  userId: string;
  isOwner: boolean;
};

const input = "h-12 w-full rounded-control border border-input bg-card px-3 text-base";

export function ReceiveForm({ costs, selected, products, suppliers: initialSuppliers, userId, isOwner }: Props) {
  const [suppliers, setSuppliers] = useState(initialSuppliers);
  const [supplierId, setSupplierId] = useState("");
  const [newSupplier, setNewSupplier] = useState<{ name: string; phone: string } | null>(null);
  const [photoPath, setPhotoPath] = useState<string | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  useEffect(() => {
    if (photoPreview) return () => URL.revokeObjectURL(photoPreview);
  }, [photoPreview]);
  const [uploading, setUploading] = useState(false);
  const [lines, setLines] = useState<Line[]>(() => {
    const product = products.find((p) => p.id === selected);
    return product ? [{ option: optionsFor(product)[0], qty: 1, cost: "" }] : [];
  });
  const [note, setNote] = useState("");
  const [error, setError] = useState<string>();
  const [done, setDone] = useState<{ status: string; deliveryId: string }>();
  const missingCost = lines.some((line) => !line.cost.trim());
  const [saving, startSaving] = useTransition();
  const [clientRef, setClientRef] = useState(() => crypto.randomUUID());

  const add = (option: SellOptionView) =>
    setLines((ls) =>
      ls.some((l) => l.option.key === option.key)
        ? ls.map((l) => (l.option.key === option.key ? { ...l, qty: l.qty + 1 } : l))
        : [...ls, { option, qty: 1, cost: "" }],
    );
  const update = (key: string, patch: Partial<Line>) =>
    setLines((ls) => ls.map((l) => (l.option.key === key ? { ...l, ...patch } : l)));

  async function onPhoto(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setError(undefined);
    try {
      const blob = await compressImage(file, 1400);
      const path = `${userId}/${crypto.randomUUID()}.${extensionFor(blob)}`;
      const { error: uploadError } = await createClient().storage.from("invoices").upload(path, blob, { contentType: blob.type });
      if (uploadError) throw uploadError;
      setPhotoPath(path);
      setPhotoPreview(URL.createObjectURL(blob));
    } catch {
      setError("Could not upload the photo. Check your internet and try again.");
    } finally {
      setUploading(false);
    }
  }

  function save() {
    setError(undefined);
    if (lines.length === 0) return setError("Add the items that were delivered.");
    if (lines.some(({ qty, option }) => !Number.isSafeInteger(qty) || qty < 1 || qty * option.unitsPerPack > 2147483647)) {
      return setError("Enter a positive whole quantity for each item.");
    }
    if (deliveryTotals(lines).some(({ product, added }) => product.stock_units + added > 2147483647)) {
      return setError("The resulting stock is too large. Check the quantities and packs.");
    }
    if (lines.some(({ cost }) => !Number.isFinite(Number(cost)) || Number(cost) < 0)) {
      return setError("Enter a valid cost or leave it blank.");
    }
    startSaving(async () => {
      let sid: string | null = supplierId || null;
      if (newSupplier) {
        const s = await addSupplier(newSupplier.name, newSupplier.phone).catch(() => null);
        if (!s) return setError("Could not confirm the supplier. Check your connection and try again.");
        if (!s.ok) return setError(s.error);
        setSuppliers((list) => [...list, { id: s.id, name: s.name }]);
        setSupplierId(s.id);
        setNewSupplier(null);
        sid = s.id;
      }
      const result = await recordDelivery({
        supplierId: sid,
        items: lines.map((l) => ({
          product_id: l.option.product.id,
          pack_id: l.option.packId,
          qty: l.qty,
          // Owner types cost per pack/unit as delivered; store per base unit.
          cost_per_unit: isOwner && l.cost.trim() !== "" ? Number(l.cost) / l.option.unitsPerPack : null,
        })),
        photoPath,
        note,
        clientRef,
      }).catch(() => null);
      if (!result) return setError("Could not confirm the delivery. Check your connection and save again without changing the items.");
      if (!result.ok) return setError(result.error);
      setDone(result);
      setSupplierId("");
      setLines([]);
      setNote("");
      setPhotoPath(null);
      setPhotoPreview(null);
      setClientRef(crypto.randomUUID());
    });
  }

  if (done) {
    return (
      <div className="space-y-4 rounded-card bg-success-bg p-6 text-center">
        <CheckCircle2 aria-hidden="true" className="mx-auto size-12 text-brand" />
        <p role="status" className="text-lg font-bold text-brand">Stock added</p>
        {done.status === "pending_check" && (isOwner ? (
          <Link className="block py-2 font-semibold text-brand underline" href={`/owner/approvals/deliveries/${done.deliveryId}`}>
            Review the delivery and finish entering costs
          </Link>
        ) : <p>The owner will review the delivery.</p>)}
        <button type="button" onClick={() => setDone(undefined)} className="h-12 rounded-control bg-brand px-5 font-semibold text-white">
          Add more stock
        </button>
      </div>
    );
  }

  return (
    <fieldset disabled={saving} className="min-w-0 space-y-4">
      <div className="space-y-3 rounded-card border border-line bg-card p-4 sm:p-6">
        <h2 className="font-bold">Products to add</h2>
        <ProductPicker key={lines.length ? "editing" : "browse"} browse={!lines.length} products={products} onPick={add} />
        {lines.length > 0 && (
          <ul className="divide-y divide-line">
            {lines.map((l) => {
              const previous = costs?.get(l.option.product.id);
              const packCost = previous == null ? null : Number((previous * l.option.unitsPerPack).toFixed(4));
              return (
                <li key={l.option.key} className="space-y-2 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <strong className="min-w-0 break-words">{l.option.product.name}</strong>
                    <button type="button" aria-label={`Remove ${l.option.product.name}`} onClick={() => setLines(lines.filter((row) => row !== l))} className="flex size-11 shrink-0 items-center justify-center text-danger">
                      <Trash2 aria-hidden="true" className="size-5" />
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <select
                      aria-label={`Unit for ${l.option.product.name}`}
                      className="h-11 max-w-full rounded-control border border-input px-2"
                      value={l.option.key}
                      onChange={(e) => {
                        const option = optionsFor(l.option.product).find((o) => o.key === e.target.value);
                        if (option) update(l.option.key, { option, cost: "" });
                      }}
                    >
                      {optionsFor(l.option.product).map((o) => (
                        <option key={o.key} value={o.key} disabled={lines.some((row) => row !== l && row.option.key === o.key)}>
                          {o.label}{o.unitsPerPack > 1 ? ` (${o.unitsPerPack})` : ""}
                        </option>
                      ))}
                    </select>
                    <div className="flex items-center gap-2">
                      <button type="button" aria-label="One less" disabled={l.qty <= 1} onClick={() => update(l.option.key, { qty: l.qty - 1 })} className="grid size-11 place-items-center rounded-full border border-input disabled:opacity-40">
                        <Minus aria-hidden="true" className="size-4" />
                      </button>
                      <input
                        aria-label={`Quantity of ${l.option.product.name}`}
                        inputMode="numeric"
                        placeholder="Qty"
                        value={l.qty || ""}
                        onFocus={(e) => e.target.select()}
                        onChange={(e) => {
                          if (/^\d{0,10}$/.test(e.target.value)) update(l.option.key, { qty: Number(e.target.value) });
                        }}
                        className="h-11 w-24 rounded-control border border-input text-center text-base font-bold"
                      />
                      <button type="button" aria-label="One more" onClick={() => update(l.option.key, { qty: l.qty + 1 })} className="grid size-11 place-items-center rounded-full border border-input">
                        <Plus aria-hidden="true" className="size-4" />
                      </button>
                    </div>
                  </div>
                  {isOwner && (
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <label className="flex flex-wrap items-center gap-2">
                        <span className="shrink-0 text-muted">Buying cost per {l.option.label} (GH₵)</span>
                        <input className="h-11 w-28 rounded-control border border-input px-2 text-base" type="number" inputMode="decimal" step="0.0001" min="0" value={l.cost} onChange={(e) => update(l.option.key, { cost: e.target.value })} />
                      </label>
                      {packCost != null && packCost > 0 && (
                        <button type="button" onClick={() => update(l.option.key, { cost: String(packCost) })} className="min-h-11 font-semibold text-brand underline">
                          Use saved cost (GH₵ {packCost.toFixed(4).replace(/(\.\d{2})0{2}$/, "$1")})
                        </button>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {lines.length > 0 && (
        <div aria-live="polite" className="space-y-3 rounded-card bg-success-bg p-4">
          <h2 className="font-bold">Expected stock after saving</h2>
          {deliveryTotals(lines).map(({ product: p, added }) => {
            return (
              <div key={p.id}>
                <p className="font-semibold">{p.name}</p>
                <p>{formatStock(p.stock_units, p.base_unit_name, p.packs)} + {formatStock(added, p.base_unit_name, p.packs)} = <strong>{formatStock(p.stock_units + added, p.base_unit_name, p.packs)}</strong></p>
              </div>
            );
          })}
        </div>
      )}
      <details className="space-y-3">
        <summary className="cursor-pointer py-3 font-semibold text-brand">Supplier, invoice and note (optional)</summary>
        <div className="space-y-3 rounded-card border border-line bg-card p-4 sm:p-6">
          <h2 className="font-bold">Supplier</h2>
          {newSupplier ? (
            <div className="grid gap-2 sm:grid-cols-2">
              <input className={input} placeholder="Supplier name" value={newSupplier.name} onChange={(e) => setNewSupplier({ ...newSupplier, name: e.target.value })} aria-label="Supplier name" />
              <input className={input} placeholder="Phone (optional)" type="tel" value={newSupplier.phone} onChange={(e) => setNewSupplier({ ...newSupplier, phone: e.target.value })} aria-label="Supplier phone" />
              <button type="button" onClick={() => setNewSupplier(null)} className="min-h-11 text-left text-sm font-semibold text-brand">
                Pick an existing supplier instead
              </button>
            </div>
          ) : (
            <>
              <select className={input} value={supplierId} onChange={(e) => setSupplierId(e.target.value)} aria-label="Supplier">
                <option value="">Not sure / no supplier</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <button type="button" onClick={() => setNewSupplier({ name: "", phone: "" })} className="min-h-11 text-sm font-semibold text-brand">
                + New supplier
              </button>
            </>
          )}
        </div>

        <div className="space-y-3 rounded-card border border-line bg-card p-4 sm:p-6">
          <h2 className="font-bold">Invoice photo</h2>
          {photoPreview && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photoPreview} alt="Invoice" className="max-h-64 rounded-control object-contain" />
          )}
          {uploading ? (
            <p role="status" className="flex h-12 items-center justify-center gap-2">
              <LoaderCircle aria-hidden="true" className="size-5 animate-spin" /> Uploading invoice…
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {(["Photos", "Camera"] as const).map((source) => {
                const Icon = source === "Camera" ? Camera : ImageIcon;
                return (
                  <label key={source} className="flex h-12 cursor-pointer items-center justify-center gap-2 rounded-control border border-input font-semibold focus-within:ring-2 focus-within:ring-brand">
                    <Icon aria-hidden="true" className="size-5" />
                    {source}
                    <input type="file" accept="image/*" capture={source === "Camera" ? "environment" : undefined}
                      className="sr-only" onChange={(e) => onPhoto(e.target.files?.[0])} />
                  </label>
                );
              })}
            </div>
          )}
        </div>

        <label className="block space-y-1">
          <span className="font-semibold">Note (optional)</span>
          <input className={input} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. 2 cartons damaged" />
        </label>
      </details>

      {isOwner && lines.length > 0 && (
        <p className="rounded-control bg-info-bg p-3 text-info">
          {missingCost
            ? "Stock will be added now. Leave a cost blank to finish this delivery later in Approvals."
            : "Saving will confirm this delivery and update the buying costs."}
        </p>
      )}
      {!isOwner && <p className="rounded-control bg-info-bg p-3 text-info">Stock goes up as soon as you save. The owner will review this delivery.</p>}

      <FormAlert error={error} />
      <button type="button" onClick={save} disabled={saving || uploading || !lines.length} className="flex h-[58px] w-full items-center justify-center gap-2 rounded-control bg-accent text-lg font-bold text-ink disabled:opacity-60">
        {saving && <LoaderCircle aria-hidden="true" className="size-5 animate-spin" />}
        {saving ? "Adding stock..." : "Add stock"}
      </button>
    </fieldset>
  );
}
