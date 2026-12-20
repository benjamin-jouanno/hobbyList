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

const colorFamilyOrder = [
  "Rouges",
  "Oranges",
  "Jaunes",
  "Verts",
  "Turquoises",
  "Bleus",
  "Violets",
  "Roses",
  "Marrons",
  "Noirs",
  "Gris",
  "Blancs",
  "Nuance inconnue",
];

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

export function getPaintColorDetails(paint) {
  const customColor = /^#[\da-f]{6}$/i.test(paint?.customColor ?? "")
    ? paint.customColor.toUpperCase()
    : "";
  const hex = customColor || findPaintColor(paint)?.hex || "";
  if (!hex) {
    return {
      hex: null,
      family: "Nuance inconnue",
      familyOrder: colorFamilyOrder.length - 1,
      hue: Number.POSITIVE_INFINITY,
      lightness: Number.POSITIVE_INFINITY,
    };
  }

  const red = Number.parseInt(hex.slice(1, 3), 16) / 255;
  const green = Number.parseInt(hex.slice(3, 5), 16) / 255;
  const blue = Number.parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const delta = max - min;
  const lightness = (max + min) / 2;
  const saturation = delta === 0 ? 0 : delta / (1 - Math.abs(2 * lightness - 1));
  let hue = 0;

  if (delta !== 0) {
    if (max === red) hue = 60 * (((green - blue) / delta) % 6);
    else if (max === green) hue = 60 * ((blue - red) / delta + 2);
    else hue = 60 * ((red - green) / delta + 4);
    if (hue < 0) hue += 360;
  }

  let family;
  if (saturation < 0.13) {
    family = lightness < 0.18 ? "Noirs" : lightness > 0.86 ? "Blancs" : "Gris";
  } else if (hue >= 15 && hue < 55 && lightness < 0.44) {
    family = "Marrons";
  } else if (hue < 15 || hue >= 345) {
    family = "Rouges";
  } else if (hue < 45) {
    family = "Oranges";
  } else if (hue < 70) {
    family = "Jaunes";
  } else if (hue < 165) {
    family = "Verts";
  } else if (hue < 195) {
    family = "Turquoises";
  } else if (hue < 255) {
    family = "Bleus";
  } else if (hue < 290) {
    family = "Violets";
  } else {
    family = "Roses";
  }

  return {
    hex,
    family,
    familyOrder: colorFamilyOrder.indexOf(family),
    hue,
    lightness,
  };
}

export function comparePaintColors(left, right) {
  const leftColor = getPaintColorDetails(left);
  const rightColor = getPaintColorDetails(right);
  return (
    leftColor.familyOrder - rightColor.familyOrder ||
    leftColor.hue - rightColor.hue ||
    leftColor.lightness - rightColor.lightness ||
    left.name.localeCompare(right.name, "fr")
  );
}
