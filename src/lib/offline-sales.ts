import type { PriceMode } from "./pricing";

export type CashSale = {
  staff: string;
  ref: string;
  time: string;
  mode: PriceMode;
  cash: number;
  lines: {
    product_id: string;
    pack_id: string | null;
    name: string;
    qty: number;
    units: number;
    unit_price: number;
  }[];
};

export function saleTotal(sale: CashSale) {
  return sale.lines.reduce((sum, l) => sum + Math.round(l.unit_price * 100) * l.qty, 0) / 100;
}

export function reservedUnits(sales: CashSale[]) {
  const reserved = new Map<string, number>();
  for (const sale of sales) for (const line of sale.lines) {
    reserved.set(line.product_id, (reserved.get(line.product_id) ?? 0) + line.units);
  }
  return reserved;
}

const prefix = (staff: string) => "koprice:cash:v1:" + staff + ":";
export const saleKey = (sale: CashSale) => prefix(sale.staff) + sale.ref;

export function pendingSales(staff: string, storage: Storage = localStorage): CashSale[] {
  const sales: CashSale[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (!key?.startsWith(prefix(staff))) continue;
    const sale: CashSale = JSON.parse(storage.getItem(key)!);
    if (sale.staff !== staff || key !== saleKey(sale) || !sale.lines?.length || !Number.isFinite(saleTotal(sale))) {
      throw new Error("Unreadable sale");
    }
    sales.push(sale);
  }
  return sales.sort((a,b) => a.time.localeCompare(b.time));
}

export function queueCash(sale: CashSale, stock: Map<string, number>, storage: Storage = localStorage) {
  const key = saleKey(sale);
  const encoded = JSON.stringify(sale);
  if (storage.getItem(key) === encoded) return;
  if (storage.getItem(key)) throw new Error("Reference already used");
  for (const [id, units] of reservedUnits([...pendingSales(sale.staff, storage), sale])) {
    if (sale.lines.some(l => l.product_id === id) && units > (stock.get(id) ?? 0)) {
      throw new Error("Stock already reserved");
    }
  }
  storage.setItem(key, encoded);
  if (storage.getItem(key) !== encoded) throw new Error("Storage unavailable");
}
