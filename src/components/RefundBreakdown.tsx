import { formatMoney } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

/** Kept on both owner screens so the payout instructions survive a refresh. */
export async function RefundBreakdown({ saleId }: { saleId: string }) {
  const db = await createClient();
  const { data } = await db.from("sales")
    .select("refund_cash, refund_momo, refund_source, money_returned, credit_reversed")
    .eq("id", saleId).eq("status", "refunded").maybeSingle();
  if (!data?.refund_source) return null;
  const external = Math.round(Number(data.money_returned) * 100)
    - Math.round(data.refund_cash * 100) - Math.round(data.refund_momo * 100);
  const amounts = [
    ["Original till", data.refund_cash],
    ["Original MoMo", data.refund_momo],
    ["Owner funds", external / 100],
    ["Credit reversed", Number(data.credit_reversed)],
  ] as const;
  return (
    <section className="space-y-2 rounded-card border border-line bg-card p-4">
      <h2 className="font-semibold">Refund breakdown</h2>
      {amounts.map(([label, value]) => value > 0 && (
        <p key={label} className="flex justify-between gap-2"><span>{label}</span><strong>{formatMoney(value)}</strong></p>
      ))}
      {Number(data.money_returned) > 0 && <p className="text-sm text-muted">Koprice records the refund. It does not send money to the customer.</p>}
    </section>
  );
}
