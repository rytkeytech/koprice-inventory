import Link from "@/components/shell/ActionLink";
import { Wallet, History, ClipboardCheck, ChartColumn, Settings, ChevronRight, Sun, PackagePlus, Share2 } from "lucide-react";

const links = [
  ["Money", "/owner/money", Wallet],
  ["Approvals", "/owner/approvals", ClipboardCheck],
  ["Reports", "/owner/reports", ChartColumn],
  ["Activity", "/owner/settings/audit", History],
  ["New product", "/owner/stock/new", PackagePlus],
  ["My day", "/my-day", Sun],
  ["End of day", "/owner/summary", Share2],
  ["Settings", "/owner/settings", Settings],
] as const;

export default function More() {
  return <section className="page-stack">
    <h1 className="page-title">More</h1>
    <div className="divide-y divide-line overflow-hidden rounded-card border border-line bg-card">
      {links.map(([label, href, Icon]) => (
        <Link key={href} href={href} className="flex min-h-16 items-center gap-4 px-5 font-medium hover:bg-bg">
          <Icon className="size-5 text-brand" aria-hidden />{label}
          <ChevronRight className="ml-auto size-5 text-muted" aria-hidden />
        </Link>
      ))}
    </div>
  </section>;
}
