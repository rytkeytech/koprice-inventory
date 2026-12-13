import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { asUser, call, createShop, makeProduct, stockOf } from "./test-db";

it("replays offline cash exactly once and rolls back changed quotes, cashier and date conflicts", async () => {
  const {db,owner,attendant,attendant2} = await createShop();
  try {
    const id = await makeProduct(db,owner,{name:"Water",retail_price:5,opening_stock:10});
    const line = {product_id:id,pack_id:null,qty:2,units:2,unit_price:5};
    const ref = randomUUID();
    const post = (key:string, item = line, day = new Date().toISOString().slice(0,10)) =>
      call<{receipt_no:string;change_given:number}>(db,"public.sync_cash_sale($1,$2,$3,$4,'retail',20)",[attendant,key,day,[item]]);
    await asUser(db,attendant2);
    await expect(post(ref)).rejects.toThrow(/original cashier/);
    await asUser(db,attendant);
    await expect(post(ref,line,"2020-01-01")).rejects.toThrow(/another day/);
    await expect(post(ref,{...line,unit_price:6})).rejects.toThrow(/changed/);
    await expect(post(ref,{...line,units:3})).rejects.toThrow(/changed/);
    expect(await stockOf(db,id)).toBe(10);
    await asUser(db,attendant);
    const first = await post(ref);
    expect(Number(first.change_given)).toBe(10);
    expect((await post(ref)).receipt_no).toBe(first.receipt_no);
    await expect(post(ref,{...line,qty:1,units:1})).rejects.toThrow(/changed/);
    await expect(post(randomUUID(),{...line,qty:9,units:9})).rejects.toThrow(/Not enough stock/);
    await call(db, "public.submit_cash_up(null, 'safe', 10)");
    await expect(post(randomUUID())).rejects.toThrow(/day is closed/);
    expect((await post(ref)).receipt_no).toBe(first.receipt_no);
    expect(await stockOf(db,id)).toBe(8);
  } finally { await db.close(); }
});
