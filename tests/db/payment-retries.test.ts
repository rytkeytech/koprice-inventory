import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { asUser, call, createShop, makeProduct, rowsOf, stockOf } from "./test-db";

it("deduplicates incoming transfers across tills and replays the same repayment safely", async () => {
  const { db, owner, attendant, attendant2 } = await createShop();
  try {
    const p = await makeProduct(db, owner, { name: "Test", opening_stock: 20, retail_price: 10 });
    const [{ id }] = await rowsOf<{ id: string }>(db, "insert into public.customers(name,credit_limit) values ('Test',200) returning id");
    const sell = (payment: object, qty = 1) => call(db, "public.complete_sale($1,'retail',$2,$3)", [[{ product_id: p, qty }], id, payment]);
    await asUser(db, attendant);
    await sell({ credit: 100 }, 10);
    await sell({ momo: 10, momo_txn_id: "XY1" });
    await asUser(db, attendant2);
    await expect(sell({ momo: 10, momo_txn_id: " xy 1 " })).rejects.toThrow(/already been used/);
    const pay = (key: string, txn?: string, amount = 20) => call(db,
      "public.record_credit_payment_once($1,$2,$3,$4,$5)", [key,id,amount,txn ? "momo" : "cash",txn ?? null]);
    await expect(pay(randomUUID(), "Xy1")).rejects.toThrow(/already been used/);
    const ref = randomUUID();
    const first = await pay(ref, "AB2");
    expect(await pay(ref, "AB2")).toEqual(first);
    await expect(pay(randomUUID(), "ab2")).rejects.toThrow(/already been used/);
    await expect(sell({ momo: 10, momo_txn_id: "AB2" })).rejects.toThrow(/already been used/);
    const cash = randomUUID();
    await pay(cash);
    expect(await pay(cash)).toMatchObject({balance:60});
    await expect(pay(cash, undefined, 21)).rejects.toThrow(/different details/);
    await asUser(db, attendant);
    await expect(pay(cash)).rejects.toThrow(/different details/);
    expect(await stockOf(db, p)).toBe(9);
  } finally { await db.close(); }
}, 60000);
