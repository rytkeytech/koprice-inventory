import { expect, it } from "vitest";
import { pendingSales, queueCash, reservedUnits, saleTotal, type CashSale } from "../src/lib/offline-sales";

function memory(): Storage {
  const records = new Map<string,string>();
  return {
    get length(){return records.size;},
    key: i => [...records.keys()][i] ?? null,
    getItem: k => records.get(k) ?? null,
    setItem: (k,v) => records.set(k,v),
    clear: () => records.clear(),
    removeItem: k => records.delete(k),
  };
}
const sale: CashSale = {
  staff:"a", ref:"abc", time:"2026-12-13T12:00:00Z", cash:10, mode:"retail",
  lines:[{product_id:"p",pack_id:"pack",qty:2,units:6,name:"Milk",unit_price:2.3}],
};
const stock = new Map([["p",10]]);
it("recovers sales by cashier and reserves packs without double counting retries", () => {
  const storage = memory();
  queueCash(sale,stock,storage);
  queueCash(sale,stock,storage);
  expect(pendingSales("b",storage)).toEqual([]);
  const rows = pendingSales("a",storage);
  expect(rows).toEqual([sale]);
  expect(saleTotal(rows[0])).toBe(4.6);
  expect(reservedUnits(rows).get("p")).toBe(6);
  expect(() => queueCash({...sale,ref:"next"},stock,storage)).toThrow(/reserved/);
  expect(() => queueCash({...sale,cash:15},stock,storage)).toThrow(/already used/);
});
it("never reports a local save when storage fails", () => {
  const storage = memory();
  storage.setItem = () => {};
  expect(() => queueCash(sale,stock,storage)).toThrow(/Storage/);
});
