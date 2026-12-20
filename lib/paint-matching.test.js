import assert from "node:assert/strict";
import test from "node:test";
import { findPaintListMatches, isSamePaint } from "../public/paint-matching.js";

test("isSamePaint matches normalized brand and name but respects different references", () => {
  assert.equal(
    isSamePaint(
      { name: "Ice Yellow", brand: "AK", reference: "AK11036" },
      { name: "ice   yellow", brand: "AK Interactive", reference: "" },
    ),
    true,
  );
  assert.equal(
    isSamePaint(
      { name: "Ice Yellow", brand: "AK", reference: "AK11036" },
      { name: "Ice Yellow", brand: "AK", reference: "AK11037" },
    ),
    false,
  );
});

test("findPaintListMatches includes sibling and other-list occurrences, not the current paint", () => {
  const paint = { id: "paint-1", name: "Ice Yellow", brand: "AK", reference: "AK11036" };
  const lists = [
    {
      id: "current",
      name: "NMM Gold",
      paints: [
        paint,
        { id: "paint-2", name: "ice yellow", brand: "AK", reference: "" },
      ],
    },
    {
      id: "other",
      name: "Armure",
      paints: [
        { id: "paint-3", name: "Ice Yellow", brand: "AK Interactive", reference: "AK11036" },
      ],
    },
  ];

  assert.deepEqual(findPaintListMatches(paint, lists, "current"), [
    {
      listId: "current",
      listName: "NMM Gold",
      isCurrent: true,
      targetPaintId: "paint-2",
      count: 1,
    },
    {
      listId: "other",
      listName: "Armure",
      isCurrent: false,
      targetPaintId: "paint-3",
      count: 1,
    },
  ]);
});
