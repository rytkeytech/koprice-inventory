import { expect, it } from "vitest";
import { categoryScope, categoryChoices } from "@/lib/category-tree";

const categories = [
  { id: "drinks", parent_id: null, name: "Beverages", is_active: true, sort_order: 1 },
  { id: "water", parent_id: "drinks", name: "Water", is_active: true, sort_order: 1 },
  { id: "tea", parent_id: "drinks", name: "Tea", is_active: false, sort_order: 2 },
  { id: "food", parent_id: null, name: "Food", is_active: true, sort_order: 2 },
];

it("filters a group, one subcategory or the entire catalogue", () => {
  expect(categoryScope(categories, "drinks")).toEqual(new Set(["drinks", "water", "tea"]));
  expect(categoryScope(categories, "water")).toEqual(new Set(["water"]));
  expect(categoryScope(categories, "")).toBeNull();
});

it("keeps hidden selections editable without showing them for new products", () => {
  expect(categoryChoices(categories, "drinks").children.map(c => c.id)).toEqual(["water"]);
  expect(categoryChoices(categories, "tea").main).toBe("drinks");
  expect(categoryChoices(categories, "tea").children).toHaveLength(2);
  const hidden = categories.map(c => c.id === "drinks" ? { ...c, is_active: false } : c);
  expect(categoryChoices(hidden, "").roots.map(c => c.id)).toEqual(["food"]);
  expect(categoryChoices(hidden, "water").roots).toHaveLength(2);
});
