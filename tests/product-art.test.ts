import { expect, it } from "vitest";
import { productArt } from "@/lib/product-art";

it("matches brand, punctuation and adjoining size labels", () => {
  expect(productArt("COCA-COLA500ml")).toEqual(productArt("Coca Cola"));
  expect(productArt("Milk 170g", "Ideal")).toEqual(productArt("Ideal Milk"));
  expect(productArt("Milo400g").backgroundImage).toContain("koprice-products");
});

it("avoids using a different brand for generic groceries", () => {
  expect(productArt("Basmati Rice").backgroundImage).toContain("koprice-groceries");
  expect(productArt("Liquid soap")).not.toEqual(productArt("Soap"));
  expect(productArt("Other")).not.toEqual(productArt("Water"));
});
