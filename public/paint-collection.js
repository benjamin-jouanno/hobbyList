import { isSameCollectionPaint } from "./paint-matching.js";

export function findCollectionPaint(paint, collection) {
  return collection.find((candidate) => isSameCollectionPaint(paint, candidate)) ?? null;
}

export function isPaintOwned(paint, collection) {
  return findCollectionPaint(paint, collection)?.status === "owned";
}

export function getListPriceSummary(list, collection) {
  let totalCents = 0;
  let missingPaintCount = 0;
  let ownedPaintCount = 0;

  for (const paint of list.paints) {
    if (isPaintOwned(paint, collection)) {
      ownedPaintCount += 1;
      continue;
    }

    if (!paint.offers.length) missingPaintCount += 1;
    for (const offer of paint.offers) {
      totalCents += Math.round(offer.price * 100);
    }
  }

  return { total: totalCents / 100, missingPaintCount, ownedPaintCount };
}
