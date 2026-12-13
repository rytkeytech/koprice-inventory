import { expect, it } from "vitest";
import { asUser, call, createShop, makeProduct } from "./test-db";

it("deducts returned cash and MoMo only from the open original till", async () => {
  const { db, owner, attendant } = await createShop();
  try {
    const p = await makeProduct(db, owner, { name: "Test", retail_price: 50, opening_stock: 10 });
    const sell = async (payment: object) => {
      await asUser(db, attendant);
      return (await call<{sale_id: string}>(db, "public.complete_sale($1,'retail',null,$2)", [[{product_id:p,qty:1}],payment])).sale_id;
    };
    const day = async () => {
      await asUser(db, attendant);
      return call(db,"public.my_day()");
    };
    const refund = async (id: string, source: string, request = false) => {
      await asUser(db, owner);
      return call(db,"public.settle_refund($1,$2,$3,'Return')",[id,request,source]);
    };
    const first = await sell({cash:100});
    expect(await refund(first,"original")).toMatchObject({refund_cash:50,refund_momo:0});
    expect(await day()).toMatchObject({expected_cash:0});
    const split = await sell({cash:30,momo:25,momo_txn_id:"TX2"});
    const req = await call<string>(db,"public.request_approval('refund',$1)",[{sale_id:split,reason:"Return"}]);
    expect(await refund(req,"original",true)).toMatchObject({refund_cash:25, refund_momo:25});
    expect(await day()).toMatchObject({expected_cash:0,expected_momo:0});
    const external = await sell({cash:50});
    expect(await refund(external,"external")).toMatchObject({refund_external:50});
    const late = await sell({cash:50});
    await call(db,"public.submit_cash_up(null,'safe',100)");
    await expect(refund(late,"original")).rejects.toThrow(/owner funds/);
    expect(await refund(late,"external")).toMatchObject({refund_external:50});
    expect(await day()).toMatchObject({expected_cash:100, cash_up:{expected_cash:100}});
  } finally { await db.close(); }
},60000);
