function normalize(value) {
  return typeof value === "string"
    ? value.trim().toLocaleLowerCase("fr").replace(/\s+/g, " ")
    : "";
}

function normalizeBrand(value) {
  const brand = normalize(value);
  return brand === "ak" ? "ak interactive" : brand;
}

export function isSamePaint(first, second) {
  if (!isSameCollectionPaint(first, second)) return false;

  const firstReference = normalize(first.reference);
  const secondReference = normalize(second.reference);
  return !firstReference || !secondReference || firstReference === secondReference;
}

export function isSameCollectionPaint(first, second) {
  if (!first || !second) return false;

  const firstName = normalize(first.name);
  const secondName = normalize(second.name);
  return Boolean(
    firstName &&
      secondName &&
      firstName === secondName &&
      normalizeBrand(first.brand) === normalizeBrand(second.brand),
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
