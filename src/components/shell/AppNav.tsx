"use client";

import { Logo } from "@/components/Logo";
import Link from "@/components/shell/ActionLink";
import { usePathname } from "next/navigation";
import { attendantNav, ownerNav, type NavItem } from "./nav-items";

type Variant = "attendant" | "owner";

// The "/owner" home tab is only active on exactly "/owner";
// other tabs are active on their path and anything below it.
function isActive(pathname: string, item: NavItem, rootHref: string): boolean {
  if (item.href === "/owner/more") return !ownerNav.some(other => other !== item && isActive(pathname, other, rootHref));
  if (item.href === rootHref) return pathname === rootHref;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

/** Main navigation with the current tab highlighted. */
export function AppNav({ variant }: { variant: Variant }) {
  return <NavList variant={variant} pathname={usePathname()} />;
}

/**
 * Phone: fixed bottom bar. Tablet and up (md): left side rail.
 * With pathname = null nothing is highlighted (used as the loading fallback).
 */
export function NavList({ variant, pathname }: { variant: Variant; pathname: string | null }) {
  const items = variant === "owner" ? ownerNav : attendantNav;
  const rootHref = variant === "owner" ? "/owner" : "";

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-card pb-[env(safe-area-inset-bottom)] md:inset-y-0 md:left-0 md:right-auto md:bg-[#063e35] md:w-24 md:border-t-0 md:border-r md:pb-0 md:overflow-y-auto md:pt-6 lg:w-56 lg:pt-0"
    >
      <div className="hidden h-16 items-center border-b border-white/15 px-5 lg:flex">
        <Logo className="light-logo" size={34} />
      </div>
      <ul className="flex md:flex-col md:gap-1 md:px-2 lg:px-4 lg:pt-5">
        {items.map((item) => {
          const active = pathname !== null && isActive(pathname, item, rootHref);
          const Icon = item.icon;
          return (
            <li key={item.href} className="flex-1 md:flex-none">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-16 flex-col items-center justify-center gap-1 px-1 py-2 text-xs font-semibold transition-colors md:rounded-control lg:min-h-11 lg:flex-row lg:justify-start lg:gap-3 lg:px-4 lg:text-sm ${
                  active ? "bg-success-bg text-brand md:bg-emerald-200 md:text-emerald-950" : "text-muted hover:text-brand md:text-emerald-50 md:hover:bg-white/10 md:hover:text-white"
                }`}
              >
                <Icon aria-hidden="true" className="size-6 lg:size-5" strokeWidth={active ? 2.4 : 2} />
                <span className="text-center leading-tight">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
