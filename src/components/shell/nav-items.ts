import {
  Menu,
  House,
  Package,
  ShoppingCart,
  Sun,
  Truck,

  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

export const attendantNav: NavItem[] = [
  { href: "/sell", label: "Sell", icon: ShoppingCart },
  { href: "/receive", label: "Add stock", icon: Truck },
  { href: "/my-day", label: "My day", icon: Sun },
];

export const ownerNav: NavItem[] = [
  { href: "/owner", label: "Home", icon: House },
  { href: "/owner/stock", label: "Stock", icon: Package },
  { href: "/sell", label: "Sell", icon: ShoppingCart },
  { href: "/receive", label: "Receive", icon: Truck },
  { href: "/owner/more", label: "More", icon: Menu },
];
