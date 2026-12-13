"use client";

import { ChevronLeft, LoaderCircle } from "lucide-react";
import { useState, useTransition } from "react";
import { FormAlert } from "@/components/ui/form";
import { formatMoney } from "@/lib/money";
import { fromPesewas, settle, toPesewas, type PriceMode } from "@/lib/pricing";
import type { Receipt } from "@/lib/receipt";
import { completeSale } from "./actions";
import type { Product } from "@/lib/catalogue";
import { queueCash, type CashSale } from "@/lib/offline-sales";
import { CustomerPicker } from "./CustomerPicker";
import { priceOf, type CartLine, type SellCustomer, type SellOptionView } from "@/lib/sell-options";

type Method = "cash" | "momo" | "credit" | "split";

type Props = {
  staff: string;
  day: string;
  offline: boolean;
  syncing: boolean;
  catalogue: Product[];
  onQueued: (sale: CashSale) => void;
  lines: (CartLine & { option: SellOptionView })[];
  mode: PriceMode;
  totalPesewas: number;
  customers: SellCustomer[];
  isOwner: boolean;
  onBack: () => void;
  onDone: (receipt: Receipt) => void;
};

const input = "h-12 w-full rounded-control border border-input bg-card px-3 text-base";
const num = (v: string) => (v.trim() === "" ? 0 : Number(v));

export function PaymentPanel({ staff, day, offline, syncing, catalogue, onQueued, lines, mode, totalPesewas, customers, isOwner, onBack, onDone }: Props) {
  const [manual, setManual] = useState(false);
  const local = offline || manual;
  const [method, setMethod] = useState<Method>("cash");
  const [cashGiven, setCashGiven] = useState("");
  const [momo, setMomo] = useState("");
  const [txn, setTxn] = useState("");
  const [credit, setCredit] = useState("");
  const [customer, setCustomer] = useState<SellCustomer | null>(null);
  const [showDiscount, setShowDiscount] = useState(false);
  const [discount, setDiscount] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string>();
  const [saving, startSaving] = useTransition();
  // One reference per sale: if the internet drops and we retry, it is not sold twice.
  const [clientRef] = useState(() => crypto.randomUUID());

  const discountPesewas = Math.min(toPesewas(num(discount)), totalPesewas);
  const due = totalPesewas - discountPesewas;
  const dueCedis = fromPesewas(due);

  const payment =
    method === "cash"
      ? { cash: cashGiven.trim() === "" ? dueCedis : num(cashGiven), momo: 0, credit: 0 }
      : method === "momo"
        ? { cash: 0, momo: dueCedis, credit: 0 }
        : method === "credit"
          ? { cash: 0, momo: 0, credit: dueCedis }
          : { cash: num(cashGiven), momo: num(momo), credit: num(credit) };

  const check = settle(due, payment);
  const needsCustomer = payment.credit > 0;
  const overLimit =
    !isOwner && customer !== null && payment.credit > 0 && customer.balance + payment.credit > customer.credit_limit;
  const needsApproval = (!isOwner && discountPesewas > 0) || overLimit;

  function submit() {
    setError(undefined);
    if (!lines.length || lines.some(l => !Number.isSafeInteger(l.qty) || l.qty < 1) ||
        !Number.isSafeInteger(due) || due < 0) return setError("Check the items and prices.");
    if (!check.ok) return setError(check.reason);
    if (local || !navigator.onLine) {
      if (method !== "cash" || discountPesewas || customer) return setError("Use cash without discounts or customer credit while offline. Go back and reopen payment to reset.");
      const time = new Date().toISOString();
      if (!time.startsWith(day)) return setError("Reconnect and open Sell for the new business day.");
      if (!Number.isSafeInteger(toPesewas(payment.cash)) || payment.cash !== fromPesewas(toPesewas(payment.cash))) return setError("Enter cash with at most two decimal places.");
      const sale: CashSale = {
        staff, time, ref: clientRef, mode, cash: payment.cash,
        lines: lines.map(({option, qty}) => ({
          product_id: option.product.id, pack_id: option.packId, qty,
          name: option.product.name + " (" + option.label + ")",
          units: qty * option.unitsPerPack, unit_price: priceOf(option, mode, qty),
        })),
      };
      try {
        queueCash(sale, new Map(catalogue.map(p => [p.id, p.stock_units])));
      } catch {
        return setError("Sale not saved. Check available stock and browser storage before handing over goods.");
      }
      onQueued(sale);
      return;
    }
    if (needsCustomer && !customer) return setError("Choose the customer who is taking credit.");
    if (payment.momo > 0 && !txn.trim()) return setError("Enter the MoMo transaction ID.");
    if (needsApproval && !reason.trim()) return setError("Give a reason for the owner.");

    startSaving(async () => {
      const result = await completeSale({
        items: lines.map((l) => ({ product_id: l.option.product.id, pack_id: l.option.packId, qty: l.qty })),
        priceMode: mode,
        customerId: customer?.id ?? null,
        payment: { ...payment, momo_txn_id: txn.trim() },
        discount: fromPesewas(discountPesewas),
        clientRef,
        note: reason.trim(),
      }).catch(() => null);
      if (!result) return setError("No confirmation. Retry here with the same items and payment. Do not start a second sale.");
      if (result.ok) onDone(result.receipt);
      else setError(result.error);
    });
  }

  const methods: { id: Method; label: string }[] = [
    { id: "cash", label: "Cash" },
    { id: "momo", label: "MoMo" },
    { id: "credit", label: "Credit (pay later)" },
    { id: "split", label: "Split" },
  ];

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <button type="button" disabled={saving} onClick={onBack} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-brand">
        <ChevronLeft aria-hidden="true" className="size-4" /> Back to sale
      </button>

      <div className="rounded-card border border-line bg-card p-4 text-center">
        <p className="text-muted">
          {lines.length} item{lines.length === 1 ? "" : "s"} · {mode}
        </p>
        <p className="text-4xl font-extrabold text-ink">{formatMoney(dueCedis)}</p>
        {discountPesewas > 0 && (
          <p className="text-sm text-muted">
            {formatMoney(fromPesewas(totalPesewas))} − discount {formatMoney(fromPesewas(discountPesewas))}
          </p>
        )}
      </div>

      <details className="rounded-card border border-line bg-card p-4 text-sm" open={false}>
        <summary className="cursor-pointer font-semibold">Items</summary>
        <ul className="mt-2 space-y-1">
          {lines.map((l) => (
            <li key={l.key} className="flex justify-between gap-2">
              <span>
                {l.qty} × {l.option.product.name} ({l.option.label})
              </span>
              <span>{formatMoney(priceOf(l.option, mode, l.qty) * l.qty)}</span>
            </li>
          ))}
        </ul>
      </details>

      {local && <p className="rounded-control bg-info-bg p-3">Offline checkout · Cash only. This sale will sync when Sell is online. Another till may sell the same stock.</p>}
      <div role="group" aria-label="Payment method" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {methods.map((m) => (
          <button
            key={m.id}
            disabled={saving || (local && m.id !== "cash")}
            type="button"
            aria-pressed={method === m.id}
            onClick={() => setMethod(m.id)}
            className={`min-h-14 rounded-control px-2 font-bold disabled:opacity-50 ${method === m.id ? "bg-brand text-white" : "border border-input bg-card text-ink"}`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="space-y-4 rounded-card border border-line bg-card p-4 sm:p-6">
        {(method === "cash" || method === "split") && (
          <div className="space-y-2">
            <label htmlFor="cash" className="block font-semibold">
              Cash received (GH₵)
            </label>
            <input id="cash" className={`${input} text-xl font-bold`} type="number" inputMode="decimal" step="0.01" min="0" placeholder={method === "cash" ? dueCedis.toFixed(2) : "0.00"} value={cashGiven} onChange={(e) => setCashGiven(e.target.value)} />
            {method === "cash" && (
              <div className="flex flex-wrap gap-2">
                {[5, 10, 20, 50, 100, 200].filter((n) => n * 100 >= due).slice(0, 4).map((n) => (
                  <button key={n} type="button" onClick={() => setCashGiven(String(n))} className="h-11 rounded-control border border-input px-4 font-semibold">
                    GH₵ {n}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {(method === "momo" || method === "split") && (
          <div className="grid gap-3 sm:grid-cols-2">
            {method === "split" && (
              <label className="block space-y-1">
                <span className="font-semibold">MoMo amount (GH₵)</span>
                <input className={input} type="number" inputMode="decimal" step="0.01" min="0" value={momo} onChange={(e) => setMomo(e.target.value)} />
              </label>
            )}
            <label className="block space-y-1">
              <span className="font-semibold">MoMo transaction ID</span>
              <input className={input} value={txn} onChange={(e) => setTxn(e.target.value)} autoComplete="off" placeholder="From the MoMo message" />
            </label>
          </div>
        )}

        {method === "split" && (
          <label className="block space-y-1">
            <span className="font-semibold">On credit (GH₵)</span>
            <input className={input} type="number" inputMode="decimal" step="0.01" min="0" value={credit} onChange={(e) => setCredit(e.target.value)} />
          </label>
        )}

        {(needsCustomer || method === "credit") && (
          <div className="space-y-2">
            <p className="font-semibold">Customer taking credit</p>
            <CustomerPicker customers={customers} selected={customer} onSelect={setCustomer} />
          </div>
        )}

        {check.ok ? (
          check.change > 0 && (
            <p className="rounded-control bg-success-bg p-3 text-center text-lg">
              Change to give: <strong className="text-2xl">{formatMoney(fromPesewas(check.change))}</strong>
            </p>
          )
        ) : (
          (method === "split" || cashGiven.trim() !== "") && (
            <p className="rounded-control bg-warning-bg p-3 text-center text-warning">
              {check.reason}
              {"short" in check && check.short ? ` ${formatMoney(fromPesewas(check.short))} still to pay.` : ""}
            </p>
          )
        )}
      </div>

      <div className="space-y-3 rounded-card border border-line bg-card p-4 sm:p-6">
        {!showDiscount ? (
          <button type="button" disabled={local} onClick={() => setShowDiscount(true)} className="min-h-11 font-semibold text-brand disabled:text-muted">
            {isOwner ? "Give a discount" : "Ask owner for a discount"}
          </button>
        ) : (
          <label className="block space-y-1">
            <span className="font-semibold">Discount (GH₵ off)</span>
            <input className={input} type="number" inputMode="decimal" step="0.01" min="0" value={discount} onChange={(e) => setDiscount(e.target.value)} />
          </label>
        )}

        {needsApproval && (
          <div className="space-y-2 rounded-control bg-warning-bg p-3">
            <p className="text-warning">
              {overLimit
                ? `This is over ${customer?.name}'s credit limit (${formatMoney(customer?.credit_limit ?? 0)}).`
                : "Discounts need the owner's approval."}{" "}
              The sale will wait for the owner. Nothing leaves stock until it is approved.
            </p>
            <label className="block space-y-1">
              <span className="font-semibold">Reason for the owner</span>
              <input className={input} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Regular customer, pays on Friday" />
            </label>
          </div>
        )}
      </div>

      {!offline && method === "cash" && !discountPesewas && !customer && (
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" disabled={saving} checked={manual} onChange={e => setManual(e.target.checked)} />
          Weak connection? Save on this device and sync later
        </label>
      )}
      <FormAlert error={error} />

      <button
        type="button"
        onClick={submit}
        disabled={saving || syncing}
        className="flex h-[60px] w-full items-center justify-center gap-2 rounded-control bg-accent text-lg font-bold text-ink disabled:opacity-60"
      >
        {saving && <LoaderCircle aria-hidden="true" className="size-5 animate-spin" />}
        {saving ? "Saving…" : syncing ? "Syncing…" : local ? "Save cash sale on device" : needsApproval ? "Send to owner for approval" : "Complete sale"}
      </button>
    </div>
  );
}
