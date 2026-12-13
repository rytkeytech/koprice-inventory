import { DayClosed } from "@/components/DayClosed";
import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth";
import { getCategories, getProducts, getShopSettings } from "@/lib/catalogue";
import { createClient } from "@/lib/supabase/server";
import { SellScreen } from "./SellScreen";
import { ClosedQueue } from "./OfflineSales";
import type { SellCustomer } from "@/lib/sell-options";

export const metadata: Metadata = { title: "Sell" };

export default async function SellPage() {
  const supabase = await createClient();
  const [products, categories, shop, user, closed, customersResult] = await Promise.all([
    getProducts({ activeOnly: true }),
    getCategories({ activeOnly: true }),
    getShopSettings(),
    getCurrentUser(),
    supabase.rpc("my_day_closed"),
    supabase
      .from("customers")
      .select("id, name, phone, type, balance, credit_limit")
      .eq("is_active", true)
      .order("name"),
  ]);

  if (!user) return null;
  if (closed.error) return <p>Could not check your business day. Reconnect and refresh Sell.</p>;
  if (closed.data) return <><ClosedQueue staff={user.id} /><DayClosed /></>;

  const customers: SellCustomer[] = (customersResult.data ?? []).map((c) => ({
    ...c,
    type: c.type as SellCustomer["type"],
    balance: Number(c.balance),
    credit_limit: Number(c.credit_limit),
  }));

  return (
    <SellScreen
      staff={user.id}
      day={new Date().toISOString().slice(0, 10)}
      products={products}
      categories={categories}
      customers={customers}
      shop={shop}
      isOwner={user?.role === "owner"}
    />
  );
}
