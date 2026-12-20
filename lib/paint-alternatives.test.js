import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  ciede2000,
  findPaintAlternatives,
  replacePaintWithAlternative,
} from "../public/paint-alternatives.js";

const paintCatalog = JSON.parse(
  await readFile(new URL("../public/paint-equivalents.json", import.meta.url), "utf8"),
);

test("CIEDE2000 matches the reference hue-pair distance", () => {
  const distance = ciede2000([50, 2.6772, -79.7751], [50, 0, -82.7485]);

  assert.ok(Math.abs(distance - 2.0425) < 0.0001);
  assert.equal(ciede2000([50, 0, 0], [50, 0, 0]), 0);
});

test("alternatives select the closest paint in each other-brand range", () => {
  const catalog = [
    {
      id: "source",
      brand: "AK Interactive",
      reference: "AK-1",
      range: "Base",
      name: "Original",
      hex: "#808080",
      lab: [50, 0, 0],
    },
    {
      id: "same-brand",
      brand: "AK Interactive",
      reference: "AK-2",
      range: "AFV",
      name: "Same brand",
      hex: "#808080",
      lab: [50, 0, 0],
    },
    {
      id: "vallejo-model-far",
      brand: "Vallejo",
      reference: "V-1",
      range: "Model Color",
      name: "Further match",
      hex: "#858585",
      lab: [53, 0, 0],
    },
    {
      id: "vallejo-model-close",
      brand: "Vallejo",
      reference: "V-2",
      range: "Model Color",
      name: "Closest match",
      hex: "#828282",
      lab: [51, 0, 0],
    },
    {
      id: "vallejo-game",
      brand: "Vallejo",
      reference: "V-3",
      range: "Game Color",
      name: "Another range",
      hex: "#838383",
      lab: [52, 0, 0],
    },
  ];

  const result = findPaintAlternatives(
    { name: "Original", brand: "AK", reference: "AK-1", offers: [] },
    catalog,
  );

  assert.equal(result.hasSourceColor, true);
  assert.deepEqual(
    result.alternatives.map(({ id }) => id),
    ["vallejo-model-close", "vallejo-game"],
  );
});

test("alternatives with a color distance over 10 are excluded", () => {
  const result = findPaintAlternatives(
    { name: "Original", brand: "Citadel", reference: "C-1" },
    [
      {
        id: "source",
        brand: "Citadel",
        reference: "C-1",
        range: "Base",
        name: "Original",
        hex: "#808080",
        lab: [50, 0, 0],
      },
      {
        id: "within-limit",
        brand: "Vallejo",
        reference: "V-1",
        range: "Model Color",
        name: "Close match",
        hex: "#8F8F8F",
        lab: [60, 0, 0],
      },
      {
        id: "over-limit",
        brand: "AK Interactive",
        reference: "AK-1",
        range: "3rd Generation",
        name: "Distant match",
        hex: "#A0A0A0",
        lab: [62, 0, 0],
      },
    ],
  );

  assert.deepEqual(
    result.alternatives.map(({ id }) => id),
    ["within-limit"],
  );
  assert.ok(result.alternatives[0].distance <= 10);
});

test("custom swatches provide a source color when the paint is not in the catalog", () => {
  const result = findPaintAlternatives(
    { name: "Unlisted red", brand: "Citadel", customColor: "#FF0000" },
    [
      {
        id: "red",
        brand: "Vallejo",
        reference: "V-Red",
        range: "Model Color",
        name: "Red",
        hex: "#FF0000",
        lab: [53.2408, 80.0925, 67.2032],
      },
    ],
  );

  assert.equal(result.hasSourceColor, true);
  assert.equal(result.alternatives[0].id, "red");
  assert.ok(result.alternatives[0].distance < 0.001);
});

test("a brand and reference match takes precedence over a custom swatch", () => {
  const result = findPaintAlternatives(
    {
      name: "Original red",
      brand: "Citadel",
      reference: "C-1",
      customColor: "#858585",
    },
    [
      {
        id: "source",
        brand: "Citadel",
        reference: "C-1",
        range: "Base",
        name: "Original red",
        hex: "#808080",
        lab: [50, 0, 0],
      },
      {
        id: "reference-match",
        brand: "Vallejo",
        reference: "V-Red",
        range: "Model Color",
        name: "Reference match",
        hex: "#808080",
        lab: [50, 0, 0],
      },
      {
        id: "custom-match",
        brand: "AK Interactive",
        reference: "AK-Blue",
        range: "3rd Generation",
        name: "Custom swatch match",
        hex: "#858585",
        lab: [57, 0, 0],
      },
    ],
  );

  assert.equal(result.alternatives[0].id, "reference-match");
  assert.ok(result.alternatives[0].distance < result.alternatives[1].distance);
});

test("a built-in brand color takes precedence over a custom swatch", () => {
  const paint = {
    name: "Amaranth Red",
    brand: "AK Interactive",
    reference: "AK11086",
    customColor: "#0000FF",
  };
  const catalog = [
    {
      id: "warm-red",
      brand: "Vallejo",
      reference: "V-Red",
      range: "Model Color",
      name: "Warm red",
      hex: "#CF4E27",
      lab: [49.5, 50, 45],
    },
    {
      id: "blue",
      brand: "Citadel",
      reference: "C-Blue",
      range: "Base",
      name: "Blue",
      hex: "#0000FF",
      lab: [32.297, 79.1875, -107.8602],
    },
  ];

  const withCustomColor = findPaintAlternatives(paint, catalog);
  const withoutCustomColor = findPaintAlternatives(
    { ...paint, customColor: "" },
    catalog,
  );

  assert.equal(withCustomColor.hasSourceColor, true);
  assert.equal(withCustomColor.alternatives[0].id, "warm-red");
  assert.deepEqual(withCustomColor.alternatives, withoutCustomColor.alternatives);
});

test("repeated same-brand names use their average shade when no reference is available", () => {
  const result = findPaintAlternatives(
    { name: "Mephiston Red", brand: "Citadel", reference: "" },
    [
      {
        id: "red-base",
        brand: "Citadel",
        reference: "",
        range: "Base",
        name: "Mephiston Red",
        hex: "#960C09",
        lab: [40, 60, 40],
      },
      {
        id: "red-spray",
        brand: "Citadel",
        reference: "",
        range: "Spray",
        name: "Mephiston Red",
        hex: "#960D0A",
        lab: [42, 60, 40],
      },
      {
        id: "matching-red",
        brand: "Vallejo",
        reference: "V-Red",
        range: "Model Color",
        name: "Red",
        hex: "#960D09",
        lab: [41, 60, 40],
      },
    ],
  );

  assert.equal(result.hasSourceColor, true);
  assert.ok(result.alternatives[0].distance < 0.001);
});

test("unknown paints without a saved color do not receive invented matches", () => {
  const result = findPaintAlternatives(
    { name: "Unlisted color", brand: "Citadel", reference: "", offers: [] },
    [
      {
        id: "blue",
        brand: "Vallejo",
        reference: "V-Blue",
        range: "Model Color",
        name: "Blue",
        hex: "#0000FF",
        lab: [32.297, 79.1875, -107.8602],
      },
    ],
  );

  assert.deepEqual(result, { hasSourceColor: false, alternatives: [] });
});

test("the bundled catalog returns cross-brand matches for a listed paint", () => {
  const result = findPaintAlternatives(
    { name: "Mephiston Red", brand: "Citadel", reference: "" },
    paintCatalog,
  );

  assert.equal(result.hasSourceColor, true);
  assert.ok(result.alternatives.some((paint) => paint.brand === "Vallejo"));
  assert.ok(result.alternatives.every((paint) => paint.brand !== "Citadel"));
});

test("replacing a paint keeps its identity and note, resets offers, and adopts the new swatch", () => {
  const replacement = replacePaintWithAlternative(
    {
      id: "list-entry",
      name: "Original paint",
      brand: "Citadel",
      reference: "C-1",
      note: "Layer",
      customColor: "#AA2233",
      offers: [{ id: "old-offer", price: 4.5 }],
    },
    {
      name: "Alternative paint",
      brand: "Vallejo",
      reference: "V-1",
      hex: "#AB3344",
    },
  );

  assert.deepEqual(replacement, {
    id: "list-entry",
    name: "Alternative paint",
    brand: "Vallejo",
    reference: "V-1",
    note: "Layer",
    customColor: "#AB3344",
    offers: [],
  });
});
