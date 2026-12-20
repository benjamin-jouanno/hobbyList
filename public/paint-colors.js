const paintColors = Object.freeze(
  [
    {
      name: "Grim Brown",
      brand: "AK Interactive",
      reference: "AK11112",
      hex: "#211404",
    },
    {
      name: "Ice Yellow",
      brand: "AK Interactive",
      reference: "AK11036",
      hex: "#FEEE8E",
    },
    {
      name: "Pastel Peach",
      brand: "AK Interactive",
      reference: "AK11076",
      hex: "#F59A54",
    },
    {
      name: "Amaranth Red",
      brand: "AK Interactive",
      reference: "AK11086",
      hex: "#CF4E27",
    },
    {
      name: "Scrofulous Brown",
      brand: "Vallejo",
      reference: "72.038",
      hex: "#A7691C",
    },
  ].map((color) => Object.freeze(color)),
);

function normalize(value) {
  return typeof value === "string" ? value.trim().toLocaleLowerCase("fr-FR").replace(/\s+/g, " ") : "";
}

function normalizeBrand(brand) {
  const normalized = normalize(brand);
  return normalized === "ak" ? "ak interactive" : normalized;
}

export function findPaintColor(paint, catalogue = paintColors) {
  if (!paint) return null;

  const brand = normalizeBrand(paint.brand);
  const candidates = catalogue.filter((color) => normalizeBrand(color.brand) === brand);
  const reference = normalize(paint.reference);

  if (reference) {
    const referenceMatches = candidates.filter((color) => normalize(color.reference) === reference);
    if (referenceMatches.length === 1) return referenceMatches[0];
  }

  const name = normalize(paint.name);
  if (!name) return null;

  const nameMatches = candidates.filter((color) => normalize(color.name) === name);
  return nameMatches.length === 1 ? nameMatches[0] : null;
}
