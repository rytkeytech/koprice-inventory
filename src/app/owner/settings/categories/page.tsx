import type { Metadata } from "next";
import { BackLink } from "@/components/BackLink";
import { getCategories } from "@/lib/catalogue";
import { CategoryManager } from "./CategoryManager";

export const metadata: Metadata = { title: "Categories" };

export default async function CategoriesPage() {
  const categories = await getCategories();
  return (
    <section className="mx-auto max-w-2xl page-stack">
      <BackLink href="/owner/settings">Settings</BackLink>
      <h1 className="page-title">Categories</h1>
      <p className="text-muted">
        Choose a main category below to manage its subcategories. Hiding a group hides its choices for new products. Existing products keep their assignments.
      </p>
      <CategoryManager categories={categories} />
    </section>
  );
}
