import Link from "@/components/shell/ActionLink";
import { FileSpreadsheet, Plus } from "lucide-react";

export function StartInventory() {
  return (
    <div className="space-y-4 rounded-card border border-line bg-card p-5 sm:p-8">
      <h2 className="text-xl font-bold">Set up your stock</h2>
      <p className="max-w-xl text-muted">
        Create a product and enter how many you have on the shelf. If you already have a product list, import it from Excel.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link href="/owner/stock/new" className="flex min-h-12 items-center gap-2 rounded-control bg-brand px-4 font-semibold text-white">
          <Plus aria-hidden="true" className="size-5" /> New product
        </Link>
        <Link href="/owner/stock/import" className="flex min-h-12 items-center gap-2 rounded-control border border-input px-4 font-semibold text-brand">
          <FileSpreadsheet aria-hidden="true" className="size-5" /> Import from Excel
        </Link>
      </div>
      <p className="text-sm text-muted">When more goods arrive, use Add stock to record just the new delivery.</p>
    </div>
  );
}
