import { expect, it } from "vitest";
import { asUser, call, createShop, makeProduct, stockOf } from "./test-db";

it("stops overlapping counts without blocking other items or a later recount", async () => {
  const {db, owner} = await createShop();
  try {
    const p = await makeProduct(db,owner,{name:"Water",opening_stock:50});
    const q = await makeProduct(db,owner,{name:"Bread",opening_stock:12});
    const start = (id:string) => call<string>(db,"public.start_stock_count('spot',$1)",[[id]]);
    const first = await start(p);
    await db.query("select public.submit_count_item($1,$2,48)",[first,p]);
    await expect(start(p)).rejects.toThrow(/another open count/);
    await expect(call(db,"public.start_stock_count('full')")).rejects.toThrow(/another open count/);
    const other = await start(q);
    await call(db,"public.complete_stock_count($1,true)",[first]);
    expect(await stockOf(db,p)).toBe(48);
    await asUser(db,owner);
    const next = await start(p);
    await db.query("select public.submit_count_item($1,$2,48)",[next,p]);
    await call(db,"public.complete_stock_count($1,true)",[next]);
    await call(db,"public.complete_stock_count($1,false)",[other]);
    expect(await stockOf(db,p)).toBe(48);
  } finally { await db.close(); }
},60000);
