import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { asAdmin, asUser, call, createShop, makeProduct, rowsOf, stockOf } from "./test-db";

it("locks the submitted staff day, including pending approvals, without blocking another till or an existing receipt", async () => {
  const { db, owner, attendant, attendant2 } = await createShop();
  try {
    const product = await makeProduct(db, owner, { name: "Water", retail_price: 10, opening_stock: 20 });
    const [{ id: customer }] = await rowsOf<{ id: string }>(db,
      "insert into public.customers (name, credit_limit) values ('Trial', 100) returning id");
    const ref = randomUUID();
    const sale = (qty: number, payment: object, key = randomUUID(), discount = 0) =>
      call<{ sale_id: string; approval_request_id: string }>(db,
        "public.complete_sale($1, 'retail', $2, $3, $4, $5, 'Trial')",
        [[{ product_id: product, qty }], customer, payment, discount, key]);
    await asUser(db, attendant);
    await call(db, "public.submit_cash_up(public.accra_today()-1, 'safe', 0)");
    expect(await call(db, "public.my_day_closed()")).toBe(false);
    const original = await sale(5, { cash: 50 }, ref);
    await sale(1, { credit: 10 });
    const held = await sale(1, { cash: 9 }, randomUUID(), 1);
    const close = await call<{ id: string }>(db, "public.submit_cash_up(null, 'safe', 50)");
    expect(await call(db, "public.my_day_closed()")).toBe(true);
    await expect(sale(1, { cash: 10 })).rejects.toThrow(/day is closed/);
    await expect(call(db, "public.record_credit_payment($1, 5, 'cash')", [customer])).rejects.toThrow(/day is closed/);
    expect((await sale(5, { cash: 50 }, ref)).sale_id).toBe(original.sale_id);
    await asUser(db, owner);
    await expect(call(db, "public.decide_approval($1,true,null)", [held.approval_request_id])).rejects.toThrow(/closed day/);
    await call(db, "public.decide_approval($1,false,'Closed')", [held.approval_request_id]);
    await call(db, "public.confirm_cash_up($1,50)", [close.id]);
    await expect(call(db, "public.void_sale($1,'Mistake')", [original.sale_id])).rejects.toThrow(/closed day/);
    await asUser(db, attendant);
    await expect(sale(1, { cash: 10 })).rejects.toThrow(/day is closed/);
    await expect(sale(1, { momo: 10, momo_txn_id: "M1" })).rejects.toThrow(/day is closed/);
    await expect(sale(1, { credit: 10 })).rejects.toThrow(/day is closed/);
    expect(await call(db, "public.my_day()")).toMatchObject({
      expected_cash: 50, credit_given: 10, cash_up: { expected_cash: 50, status: "confirmed" },
    });
    expect(await stockOf(db, product)).toBe(14);
    expect(await call(db, "(select balance::int from public.customers where id=$1)", [customer])).toBe(10);
    await asUser(db, owner);
    await call(db, "public.refund_sale($1,'Returned goods')", [original.sale_id]);
    await asUser(db, attendant);
    expect(await call(db, "public.my_day()")).toMatchObject({ expected_cash: 50 });
    await asUser(db, attendant2);
    expect(await call(db, "public.my_day_closed()")).toBe(false);
    await sale(1, { cash: 10 });
    await asAdmin(db);
    await expect(db.query(
      "insert into public.cash_ups(attendant_id,business_date,expected_cash,expected_momo,credit_given,handover_method,amount_handed) values ($1,public.accra_today(),0,0,0,'safe',0)",
      [attendant2],
    )).rejects.toThrow(/Day totals changed/);
  } finally {
    await db.close();
  }
}, 60000);
