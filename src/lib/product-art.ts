// Each index corresponds to a cell in the packaged illustration sheets.
const packaged: [RegExp, number][] = [
  [/\b(coca\s*cola|coke)\b/, 0],
  [/\bmilo\b/, 1],
  [/\bindomie\b/, 2],
  [/\bideal\b.*\bmilk\b|\bmilk\b.*\bideal\b/, 3],
  [/\bfrytol\b/, 4],
  [/\btasty\s*tom\b.*\brice\b/, 5],
  [/\bvoltic\b/, 6],
  [/\bmc\s*vities?\b/, 7],
  [/\bdettol\b.*\b(soap|original)\b|\bsoap\b.*\bdettol\b/, 8],
  [/\bfanta\b/, 9],
  [/\blipton\b/, 10],
  [/\bcolgate\b(?!.*\b(toothbrush|mouthwash)\b)/, 11],
];

const generic: [RegExp, number][] = [
  [/\b(dishwash\w*|dish liquid|liquid soap|washing up)\b/, 13],
  [/\b(soap|bathing bar)\b/, 12],
  [/\b(tissue|toilet roll|paper towel|kitchen roll)s?\b/, 14],
  [/\b(biscuit|cookie|cracker|wafer)s?\b/, 5],
  [/\b(noodle|spaghetti|pasta)s?\b/, 6],
  [/\b(tomato|tomatoes|tomato paste)\b/, 7],
  [/\b(coffee|nescafe)\b/, 11],
  [/\b(juice|fruit drink)\b/, 8],
  [/\b(beer|lager|stout|guinness)\b/, 9],
  [/\b(soda|sprite|pepsi|cola|alvaro|malt|soft drink|energy drink)\b/, 10],
  [/\b(bread|loaf)\b/, 4],
  [/\b(milk|evaporated|dairy)\b/, 2],
  [/\b(rice|basmati)\b/, 1],
  [/\b(cooking oil|vegetable oil|palm oil|sunflower oil|olive oil|soya oil)\b/, 0],
  [/\b(water|voltic|awake)\b/, 3],
];

export function productArt(name: string, brand?: string | null) {
  const label = ((brand ?? "") + " " + name).toLowerCase()
    .replace(/['’]/g, "").replace(/[^a-z0-9]+/g, " ").replace(/([a-z])(\d)/g, "$1 $2");
  const match = packaged.find(([pattern]) => pattern.test(label));
  const index = match?.[1] ?? generic.find(([pattern]) => pattern.test(label))?.[1] ?? 15;
  const columns = match ? 3 : 4;
  return {
    backgroundImage: match ? "url(/koprice-products.png)" : "url(/koprice-groceries.png)",
    backgroundSize: columns * 100 + "% 400%",
    backgroundPosition: (index % columns) * 100 / (columns - 1) + "% " + Math.floor(index / columns) * 100 / 3 + "%",
  };
}
