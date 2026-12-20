import type { Product } from "@/lib/catalogue";

const tints = [
  "bg-amber-50 text-amber-800",
  "bg-indigo-50 text-indigo-800",
  "bg-emerald-50 text-emerald-800",
  "bg-rose-50 text-rose-800",
];

export function ProductThumbnail({ product, wide = false }: {
  product: Pick<Product, "photo_url" | "name">;
  wide?: boolean;
}) {
  const size = wide ? "h-20 w-full" : "size-12 shrink-0 rounded-lg";
  if (product.photo_url) {
    // Supabase serves pre-compressed catalogue photos.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={product.photo_url} alt="" className={size + " border border-zinc-100 object-contain"} loading="lazy" />;
  }
  const name = product.name.trim() || "?";
  const initials = name.split(/\s+/).slice(0, 2).map(word => Array.from(word)[0]).join("").toUpperCase();
  return (
    <span aria-hidden className={`${size} grid place-items-center font-semibold ${tints[name.charCodeAt(0) % tints.length]}`}>
      {initials}
    </span>
  );
}
