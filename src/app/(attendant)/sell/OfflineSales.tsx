"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { pendingSales, saleKey, saleTotal, type CashSale } from "@/lib/offline-sales";
import { formatMoney } from "@/lib/money";
import { formatDateTime } from "@/lib/dates";
import { syncCash } from "./actions";

export function useOfflineSales(staff: string) {
  const router = useRouter();
  const [refreshing, refresh] = useTransition();
  const [offline, setOffline] = useState(false);
  const [pending, setPending] = useState<CashSale[]>([]);
  const [errors, setErrors] = useState<Record<string,string>>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const read = useCallback(() => {
    try {
      const rows = pendingSales(staff);
      setPending(rows);
      return rows;
    } catch {
      setMessage("Cannot read offline sales. Check browser storage. Do not clear site data.");
      return [];
    }
  }, [staff]);

  const sync = useCallback(async () => {
    const rows = read();
    if (!rows.length || !navigator.onLine || running.current) return;
    running.current = true;
    setBusy(true);
    let saved = 0;
    try {
      for (const row of rows) {
        const result = await syncCash(row);
        if (result.receipt) {
          localStorage.removeItem(saleKey(row));
          saved++;
          setMessage("Synced cash sale · Receipt " + result.receipt);
        } else if (result.conflict) {
          setErrors(old => ({ ...old, [row.ref]: result.conflict! }));
        } else {
          setMessage(result.error ?? "Sync paused. Try again.");
          break;
        }
      }
    } catch {
      setMessage("Sync interrupted. Pending sales will retry automatically.");
    } finally {
      read();
      if (saved) refresh(() => router.refresh());
      running.current = false;
      setBusy(false);
    }
  }, [read, router]);

  useEffect(() => {
    const update = () => {
      setOffline(!navigator.onLine);
      void sync();
    };
    const changed = (event: StorageEvent) => {
      if (event.key && !event.key.startsWith("koprice:cash:v1:" + staff + ":")) return;
      read();
      if (!event.newValue && navigator.onLine) refresh(() => router.refresh());
    };
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    window.addEventListener("storage", changed);
    const timer = setInterval(() => { if (navigator.onLine && document.visibilityState === "visible") void sync(); }, 30000);
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
      window.removeEventListener("storage", changed);
    };
  }, [sync, read, staff, router]);

  const panel = (offline || pending.length || message || busy) ? (
    <section className="space-y-2 rounded-card border border-line bg-card p-4 text-sm">
      {offline && <p className="font-semibold">Offline · Cash only. Keep Sell open.</p>}
      {pending.length > 0 && <>
        <div className="flex items-center justify-between gap-2">
          <strong>{pending.length} pending · {formatMoney(pending.reduce((n,s) => n + saleTotal(s),0))}</strong>
          <button type="button" className="min-h-11 font-bold text-brand" disabled={offline || busy} onClick={() => void sync()}>{busy ? "Syncing…" : "Sync now"}</button>
        </div>
        <p>Saved in this browser. Sync before closing the day. Do not clear site data.</p>
        {pending.map(s => (
          <details key={s.ref} open={Boolean(errors[s.ref])}>
            <summary className="cursor-pointer py-2">{formatDateTime(s.time)} · {formatMoney(saleTotal(s))} {errors[s.ref] && "· Needs review"}</summary>
            {s.lines.map(l => <p key={l.product_id + l.pack_id}>{l.qty} × {l.name} · {formatMoney(l.unit_price)} each</p>)}
            <p>Cash received {formatMoney(s.cash)} · Ref {s.ref.slice(0,8)}</p>
            {errors[s.ref] && <div className="space-y-2 bg-warning-bg p-3">
              <p>{errors[s.ref]} Ask the owner to check the till and stock before recording any correction.</p>
              <button type="button" disabled={busy} className="font-bold underline" onClick={() => {
                if (!confirm("Only remove this sale if the owner already reconciled the cash and stock. This permanently removes the local copy. Continue?")) return;
                localStorage.removeItem(saleKey(s));
                read();
              }}>Already reconciled · Remove local copy</button>
            </div>}
          </details>
        ))}
      </>}
      {message && <p role="status">{message}</p>}
    </section>
  ) : null;
  return { offline, pending, read, panel, busy: busy || refreshing };
}

export function ClosedQueue({ staff }: { staff: string }) {
  return useOfflineSales(staff).panel;
}
