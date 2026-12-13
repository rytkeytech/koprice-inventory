import type { Category } from "@/lib/catalogue";
import { categoryChoices } from "@/lib/category-tree";

type Props = {
  categories: Category[];
  value: string;
  onChange: (id: string) => void;
  filter?: boolean;
};

export function CategoryPicker({ categories, value, onChange, filter }: Props) {
  const { main, roots, children } = categoryChoices(categories, value);
  const input = "h-12 w-full rounded-control border border-input bg-card px-3 text-base font-normal";
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="min-w-0 space-y-1 text-sm font-semibold">
        <span>Main category</span>
        <select className={input} value={main} onChange={(e) => onChange(e.target.value)}>
          <option value="">{filter ? "All categories" : "No category"}</option>
          {roots.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      {children.length > 0 && (
        <label className="min-w-0 space-y-1 text-sm font-semibold">
          <span>Subcategory</span>
          <select className={input} value={main === value ? "" : value} onChange={(e) => onChange(e.target.value || main)}>
            <option value="">{filter ? "All subcategories" : "Optional"}</option>
            {children.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
      )}
    </div>
  );
}
