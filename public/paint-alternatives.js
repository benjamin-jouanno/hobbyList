import { findPaintColor } from "./paint-colors.js";
import { normalizePaintBrand, normalizePaintText } from "./paint-matching.js";

const HEX_COLOR_PATTERN = /^#[\da-f]{6}$/i;
const MAX_ALTERNATIVE_COLOR_DISTANCE = 10;
const POW_25_7 = 6103515625;

function hueAngle(b, a) {
  if (a === 0 && b === 0) return 0;
  const angle = (Math.atan2(b, a) * 180) / Math.PI;
  return angle < 0 ? angle + 360 : angle;
}

function toRadians(degrees) {
  return (degrees * Math.PI) / 180;
}

export function ciede2000(left, right) {
  const [l1, a1, b1] = left;
  const [l2, a2, b2] = right;
  const c1 = Math.hypot(a1, b1);
  const c2 = Math.hypot(a2, b2);
  const cBar = (c1 + c2) / 2;
  const cBar7 = cBar ** 7;
  const g = 0.5 * (1 - Math.sqrt(cBar7 / (cBar7 + POW_25_7)));
  const a1Prime = (1 + g) * a1;
  const a2Prime = (1 + g) * a2;
  const c1Prime = Math.hypot(a1Prime, b1);
  const c2Prime = Math.hypot(a2Prime, b2);
  const h1Prime = hueAngle(b1, a1Prime);
  const h2Prime = hueAngle(b2, a2Prime);
  const deltaLPrime = l2 - l1;
  const deltaCPrime = c2Prime - c1Prime;

  let deltaHuePrime = 0;
  if (c1Prime * c2Prime !== 0) {
    deltaHuePrime = h2Prime - h1Prime;
    if (deltaHuePrime > 180) deltaHuePrime -= 360;
    else if (deltaHuePrime < -180) deltaHuePrime += 360;
  }

  const deltaHPrime =
    2 * Math.sqrt(c1Prime * c2Prime) * Math.sin(toRadians(deltaHuePrime / 2));
  const lBarPrime = (l1 + l2) / 2;
  const cBarPrime = (c1Prime + c2Prime) / 2;

  let hBarPrime;
  if (c1Prime * c2Prime === 0) hBarPrime = h1Prime + h2Prime;
  else if (Math.abs(h1Prime - h2Prime) <= 180) hBarPrime = (h1Prime + h2Prime) / 2;
  else if (h1Prime + h2Prime < 360) hBarPrime = (h1Prime + h2Prime + 360) / 2;
  else hBarPrime = (h1Prime + h2Prime - 360) / 2;

  const t =
    1 -
    0.17 * Math.cos(toRadians(hBarPrime - 30)) +
    0.24 * Math.cos(toRadians(2 * hBarPrime)) +
    0.32 * Math.cos(toRadians(3 * hBarPrime + 6)) -
    0.2 * Math.cos(toRadians(4 * hBarPrime - 63));
  const deltaTheta = 30 * Math.exp(-(((hBarPrime - 275) / 25) ** 2));
  const cBarPrime7 = cBarPrime ** 7;
  const rotationC = 2 * Math.sqrt(cBarPrime7 / (cBarPrime7 + POW_25_7));
  const rotationT = -Math.sin(toRadians(2 * deltaTheta)) * rotationC;
  const sL =
    1 +
    (0.015 * (lBarPrime - 50) ** 2) /
      Math.sqrt(20 + (lBarPrime - 50) ** 2);
  const sC = 1 + 0.045 * cBarPrime;
  const sH = 1 + 0.015 * cBarPrime * t;
  const lightness = deltaLPrime / sL;
  const chroma = deltaCPrime / sC;
  const hue = deltaHPrime / sH;

  return Math.sqrt(
    lightness ** 2 + chroma ** 2 + hue ** 2 + rotationT * chroma * hue,
  );
}

function hexToLab(hex) {
  if (!HEX_COLOR_PATTERN.test(hex ?? "")) return null;

  const channels = [1, 3, 5].map(
    (start) => Number.parseInt(hex.slice(start, start + 2), 16) / 255,
  );
  const linear = channels.map((channel) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  );
  const [red, green, blue] = linear;
  const x = (0.4124564 * red + 0.3575761 * green + 0.1804375 * blue) / 0.95047;
  const y = 0.2126729 * red + 0.7151522 * green + 0.072175 * blue;
  const z = (0.0193339 * red + 0.119192 * green + 0.9503041 * blue) / 1.08883;
  const threshold = (6 / 29) ** 3;
  const transform = (value) =>
    value > threshold ? Math.cbrt(value) : value / (3 * (6 / 29) ** 2) + 4 / 29;
  const [fx, fy, fz] = [x, y, z].map(transform);

  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

function catalogLab(paint) {
  return Array.isArray(paint?.lab) &&
    paint.lab.length === 3 &&
    paint.lab.every(Number.isFinite)
    ? paint.lab
    : null;
}

function averageCatalogLab(paints) {
  const labs = paints.map(catalogLab).filter(Boolean);
  if (!labs.length) return null;

  return [0, 1, 2].map(
    (index) => labs.reduce((total, lab) => total + lab[index], 0) / labs.length,
  );
}

function findSourceLab(paint, catalog) {
  if (!paint) return null;

  const brand = normalizePaintBrand(paint.brand);
  const brandPaints = catalog.filter(
    (candidate) => normalizePaintBrand(candidate.brand) === brand,
  );
  const reference = normalizePaintText(paint.reference);
  const name = normalizePaintText(paint.name);

  if (reference) {
    const referenceMatches = brandPaints.filter(
      (candidate) => normalizePaintText(candidate.reference) === reference,
    );
    const referenceAndNameMatches = referenceMatches.filter(
      (candidate) => normalizePaintText(candidate.name) === name,
    );
    if (referenceAndNameMatches.length === 1) return catalogLab(referenceAndNameMatches[0]);
    if (referenceMatches.length === 1) return catalogLab(referenceMatches[0]);
  }

  if (name) {
    const nameMatches = brandPaints.filter(
      (candidate) => normalizePaintText(candidate.name) === name,
    );
    if (nameMatches.length) return averageCatalogLab(nameMatches);
  }

  const knownColor = findPaintColor(paint);
  if (knownColor) return hexToLab(knownColor.hex);

  return paint.customColor ? hexToLab(paint.customColor) : null;
}

export function findPaintAlternatives(paint, catalog) {
  const sourceLab = findSourceLab(paint, catalog);
  if (!sourceLab) return { hasSourceColor: false, alternatives: [] };

  const sourceBrand = normalizePaintBrand(paint.brand);
  const bestByRange = new Map();
  for (const candidate of catalog) {
    if (normalizePaintBrand(candidate.brand) === sourceBrand) continue;
    const lab = catalogLab(candidate);
    if (!lab) continue;

    const distance = ciede2000(sourceLab, lab);
    if (distance > MAX_ALTERNATIVE_COLOR_DISTANCE) continue;

    const rangeKey = [
      normalizePaintBrand(candidate.brand),
      normalizePaintText(candidate.range),
    ].join("\u0000");
    const current = bestByRange.get(rangeKey);
    if (!current || distance < current.distance) {
      bestByRange.set(rangeKey, { ...candidate, distance });
    }
  }

  const alternatives = [...bestByRange.values()].sort(
    (left, right) =>
      left.distance - right.distance ||
      left.brand.localeCompare(right.brand, "fr") ||
      left.range.localeCompare(right.range, "fr") ||
      left.name.localeCompare(right.name, "fr"),
  );
  return { hasSourceColor: true, alternatives };
}

export function replacePaintWithAlternative(paint, alternative) {
  return {
    id: paint.id,
    name: alternative.name,
    brand: alternative.brand,
    reference: alternative.reference,
    note: paint.note,
    customColor: alternative.hex,
    offers: [],
  };
}
