import assert from "node:assert/strict";
import test from "node:test";
import {
  findCollectionPaint,
  getListPriceSummary,
  isPaintOwned,
} from "../public/paint-collection.js";
import { isSameCollectionPaint } from "../public/paint-matching.js";

test("collection identity uses normalized brand and name but ignores references", () => {
  const paint = { name: "Ice Yellow", brand: "AK", reference: "AK11036" };

  assert.equal(
    isSameCollectionPaint(paint, {
      name: "ice   yellow",
      brand: "AK Interactive",
      reference: "AK11037",
    }),
    true,
  );
  assert.equal(
    isSameCollectionPaint(paint, { name: "ice yellow", brand: "Vallejo", reference: "AK11036" }),
    false,
  );
});

test("empty or removed collection paints are not owned and matching prices return to the total", () => {
  const collection = [
    { name: "Ice Yellow", brand: "AK", reference: "AK11036", status: "owned" },
    { name: "Deep Blue", brand: "Vallejo", reference: "", status: "empty" },
  ];
  const list = {
    paints: [
      {
        name: "ice yellow",
        brand: "AK Interactive",
        reference: "AK11037",
        offers: [{ price: 4.25 }],
      },
      {
        name: "Deep Blue",
        brand: "Vallejo",
        reference: "",
        offers: [{ price: 3.5 }],
      },
      { name: "No offer", brand: "Citadel", reference: "", offers: [] },
    ],
  };

  assert.equal(isPaintOwned(list.paints[0], collection), true);
  assert.equal(isPaintOwned(list.paints[1], collection), false);
  assert.equal(findCollectionPaint(list.paints[1], collection)?.status, "empty");
  assert.deepEqual(getListPriceSummary(list, collection), {
    total: 3.5,
    missingPaintCount: 1,
    ownedPaintCount: 1,
  });

  const removedPaintCollection = collection.filter((paint) => paint.name !== "Ice Yellow");
  assert.equal(isPaintOwned(list.paints[0], removedPaintCollection), false);
  assert.deepEqual(getListPriceSummary(list, removedPaintCollection), {
    total: 7.75,
    missingPaintCount: 1,
    ownedPaintCount: 0,
  });
});
