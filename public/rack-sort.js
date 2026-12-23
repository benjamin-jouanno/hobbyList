import { getPaintColorDetails } from "./paint-colors.js";
import { normalizePaintBrand, normalizePaintText } from "./paint-matching.js";

export function isCitadel(paint) {
  return normalizePaintBrand(paint.brand) === "citadel";
}

const finishes = [
  ["Lavis", /\b(wash(es)?|lavis|shades?|quickshade|warpaints tone)\b/],
  ["Métallique", /\b(metal(l?ic|lique|lic|ico)?s?|metal colors?|liquid gold)\b/],
  ["Encre", /\b(inks?|encres?)\b/],
  ["Contrast", /\b(contrast|speedpaint|xpress color)\b/],
  ["Apprêt", /\b(primers?|apprets?)\b/],
  ["Effets", /\b(technical|effets?|effects?|fx)\b/],
  ["Glacis", /\b(glaze|glacis)\b/],
  ["Brossage", /\b(dry|brossage)\b/],
];

export function paintType(paint, range) {
  for (const source of [paint.note, range, paint.name]) {
    const text = normalizePaintText(source).normalize("NFD").replace(/\p{M}/gu, "");
    const match = finishes.find(([, pattern]) => pattern.test(text));
    if (match) return match[0];
  }
  return "Classique";
}

// Avoid guessing a range when multiple products share a name or reference.
function uniqueIndex(catalog, field) {
  const index = new Map();
  for (const record of catalog) {
    if (!record[field]) continue;
    const key = normalizePaintBrand(record.brand) + ":" + normalizePaintText(record[field]);
    index.set(key, index.has(key) ? null : record);
  }
  return index;
}

export function rackInventory(collection, catalog) {
  const references = uniqueIndex(catalog, "reference");
  const names = uniqueIndex(catalog, "name");
  const inventory = collection.map(paint => {
    const brand = normalizePaintBrand(paint.brand);
    const record = references.get(brand + ":" + normalizePaintText(paint.reference)) ??
      names.get(brand + ":" + normalizePaintText(paint.name));
    const type = paintType(paint, record?.range);
    const color = getPaintColorDetails(paint);
    const swatch = color.hex || record?.hex;
    const details = color.hex ? color : getPaintColorDetails({customColor:swatch});
    return { ...paint, customColor:swatch, type, color:details, brandKey:brand };
  });
  return inventory.sort((a,b) =>
    a.brandKey.localeCompare(b.brandKey,"fr") ||
    a.color.familyOrder - b.color.familyOrder ||
    a.type.localeCompare(b.type,"fr") ||
    a.color.hue - b.color.hue ||
    a.color.lightness - b.color.lightness ||
    a.name.localeCompare(b.name,"fr")
  );
}

// Keep the selected rack's contents when storage is tight, and reserve empty pots' places.
export function sortedSlots(slots, inventory, available) {
  const current = new Set(slots);
  const added = new Set(available.slice(0, slots.filter(id => id === null).length).map(p => p.id));
  const owned = inventory.filter(p => p.status === "owned" && !isCitadel(p) && (current.has(p.id) || added.has(p.id)));
  const movable = new Set(owned.map(p => p.id));
  let i = 0;
  return slots.map(id => id === null || movable.has(id) ? owned[i++]?.id ?? null : id);
}
