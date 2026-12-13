import { expect, it } from "vitest";
import { deliveryTotals, formatStock } from "@/lib/stock";

it("combines packs and loose units without mixing products or changing the starting balance", () => {
  const water = { id: "water", stock_units: 29 };
  const milk = { id: "milk", stock_units: 3 };
  const totals = deliveryTotals([
    { option: { product: water, unitsPerPack: 30 }, qty: 2 },
    { option: { product: milk, unitsPerPack: 1 }, qty: 4 },
    { option: { product: water, unitsPerPack: 1 }, qty: 2 },
  ]);
  expect(totals).toEqual([{ product: water, added: 62 }, { product: milk, added: 4 }]);
  expect(water.stock_units).toBe(29);
  expect(formatStock(water.stock_units + totals[0].added, "sachet", [{ name: "Bag", units_per_pack: 30 }])).toBe("3 bags + 1 sachet");
});
