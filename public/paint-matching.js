export function normalizePaintText(value) {
  return typeof value === "string"
    ? value.trim().toLocaleLowerCase("fr").replace(/\s+/g, " ")
    : "";
}

export function normalizePaintBrand(value) {
  const brand = normalizePaintText(value);
  return brand === "ak" ? "ak interactive" : brand;
}

export function isSamePaint(first, second) {
  if (!isSameCollectionPaint(first, second)) return false;

  const firstReference = normalizePaintText(first.reference);
  const secondReference = normalizePaintText(second.reference);
  return !firstReference || !secondReference || firstReference === secondReference;
}

export function isSameCollectionPaint(first, second) {
  if (!first || !second) return false;

  const firstName = normalizePaintText(first.name);
  const secondName = normalizePaintText(second.name);
  return Boolean(
    firstName &&
      secondName &&
      firstName === secondName &&
      normalizePaintBrand(first.brand) === normalizePaintBrand(second.brand),
  );
}

export function findPaintListMatches(paint, lists, currentListId) {
  if (!paint) return [];

  return lists.flatMap((list) => {
    const matches = list.paints.filter(
      (candidate) =>
        !(list.id === currentListId && candidate.id === paint.id) &&
        isSamePaint(paint, candidate),
    );
    if (!matches.length) return [];

    return [
      {
        listId: list.id,
        listName: list.name,
        isCurrent: list.id === currentListId,
        targetPaintId: matches[0].id,
        count: matches.length,
      },
    ];
  });
}
