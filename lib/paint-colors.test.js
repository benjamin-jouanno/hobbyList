import assert from "node:assert/strict";
import test from "node:test";
import { findPaintColor } from "../public/paint-colors.js";

test("findPaintColor matches exact references before names", () => {
  const color = findPaintColor({
    name: "different name",
    brand: "AK",
    reference: "ak11036",
  });

  assert.equal(color.name, "Ice Yellow");
  assert.equal(color.hex, "#FEEE8E");
});

test("findPaintColor matches exact names case-insensitively within a brand", () => {
  const color = findPaintColor({ name: "scrofulous brown", brand: "Vallejo", reference: "" });

  assert.equal(color.reference, "72.038");
  assert.equal(color.hex, "#A7691C");
});

test("findPaintColor refuses ambiguous name matches and unknown brands", () => {
  const duplicateColors = [
    { name: "Shared name", brand: "AK Interactive", reference: "AK1", hex: "#000000" },
    { name: "Shared name", brand: "AK Interactive", reference: "AK2", hex: "#FFFFFF" },
  ];

  assert.equal(
    findPaintColor({ name: "shared name", brand: "AK", reference: "" }, duplicateColors),
    null,
  );
  assert.equal(findPaintColor({ name: "grim brown", brand: "Citadel", reference: "" }), null);
});
