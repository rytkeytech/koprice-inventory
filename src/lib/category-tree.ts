import type { Category } from "./catalogue";

// A product stores the most specific selection. A main category includes its children.
export function categoryScope(categories: Category[], selected: string) {
  if (!selected) return null;
  return new Set([selected, ...categories.filter((c) => c.parent_id === selected).map((c) => c.id)]);
}

export function categoryChoices(categories: Category[], selected: string) {
  const main = categories.find((c) => c.id === selected)?.parent_id ?? selected;
  const roots = categories.filter((c) => !c.parent_id && (c.is_active || c.id === main));
  const children = categories.filter((c) => c.parent_id === main && (c.is_active || c.id === selected));
  return { main, roots, children };
}
