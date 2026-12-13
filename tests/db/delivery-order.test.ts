import { expect, it } from "vitest";
import { asUser, call, createShop, makeProduct, stockOf } from "./test-db";

it("uses delivery order, preserves invoice costs and honours newer manual changes", async () => {
  const {db, owner, attendant} = await createShop();
  try {
    const p = await makeProduct(db, owner, {name:"Milk",cost_per_unit:5});
    const receive = async (cost?:number) => {
      await asUser(db,cost == null ? attendant : owner);
      return (await call<{delivery_id:string}>(db,"public.record_delivery(null,$1)",[[{product_id:p,qty:1,cost_per_unit:cost}]])).delivery_id;
    };
    const details = (id:string) => call<{items:{id:string;cost_per_unit:number}[]}>(db,"public.delivery_details($1)",[id]);
    const confirm = async (id:string,cost:number) => {
      await asUser(db,owner);
      const data = await details(id);
      await db.query("select public.confirm_delivery($1,$2,'confirmed')",[id,[{delivery_item_id:data.items[0].id,cost_per_unit:cost}]]);
      expect((await details(id)).items[0].cost_per_unit).toBe(cost);
    };
    const current = () => call(db,"(select cost_per_unit::int from public.product_costs where product_id=$1)",[p]);
    const first = await receive();
    await receive(8);
    await confirm(first,6);
    expect(await current()).toBe(8);
    const second = await receive();
    const third = await receive();
    await confirm(second,7);
    await confirm(third,9);
    expect(await current()).toBe(9);
    const fourth = await receive();
    await asUser(db,owner);
    await db.query("update public.product_costs set cost_per_unit=12 where product_id=$1",[p]);
    await confirm(fourth,10);
    expect(await current()).toBe(12);
    const fifth = await receive();
    await receive(12);
    await confirm(fifth,11);
    expect(await current()).toBe(12);
    expect(await stockOf(db,p)).toBe(7);
  } finally { await db.close(); }
},60000);
