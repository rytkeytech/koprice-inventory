"use client";

import { useState } from "react";
import type { Product } from "@/lib/catalogue";
import { productArt } from "@/lib/product-art";

type Props = {
  product: Pick<Product, "name" | "photo_url"> & { brand?: string | null };
  wide?: boolean;
  large?: boolean;
};

export function ProductThumbnail({ product, wide, large }: Props) {
  const [failed, setFailed] = useState<string>();
  const photo = product.photo_url?.trim();
  const size = wide ? "h-20 w-full" : large ? "size-20" : "size-12";
  return (
    <span className={size + " grid shrink-0 place-items-center overflow-hidden rounded-lg bg-white"}>
      {photo && photo !== failed ? (
        // Uploaded catalogue photos take precedence over illustrative artwork.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo} alt="" className={size + " object-contain"} loading="lazy" onError={() => setFailed(photo)}
          ref={img => { if (img?.complete && !img.naturalWidth) setFailed(photo); }} />
      ) : (
        <span aria-hidden="true" title="Product illustration"
          className="aspect-square h-full bg-no-repeat" style={productArt(product.name, product.brand)} />
      )}
    </span>
  );
}
