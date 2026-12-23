import { isCitadel } from "./rack-sort.js";

export const models = {
  corner: { name: "Angle OM06s", diameter: 26, rows: [15, 13, 11, 9] },
  bottles: { name: "Flacons", diameter: 26, rows: [9, 9, 9, 9] },
  pots: { name: "Pots", diameter: 36, rows: [6, 7, 6, 7] },
};

export function capacity(type) {
  return models[type].rows.reduce((sum, count) => sum + count, 0);
}

// Coordinates are in centimetres on the worktop. Older saves only had columns.
export function positionLayout(layout) {
  return {
    ...layout,
    racks: layout.racks.map((rack, index) => ({
      x: (index % layout.columns) * 44,
      z: Math.floor(index / layout.columns) * 32,
      angle: 0,
      ...rack,
    })),
  };
}

export function nextPosition(racks) {
  for (let i = 0; ; i++) {
    const x = (i % 3) * 44;
    const z = Math.floor(i / 3) * 44;
    if (racks.every(r => Math.hypot(r.x - x, r.z - z) >= 43)) return { x, z, angle: 0 };
  }
}

export function validLayout(layout) {
  const assigned = new Set();
  return [1, 2, 3].includes(layout?.columns) && Array.isArray(layout.racks) &&
    layout.racks.every(rack => {
      if (!rack || typeof rack.type !== "string" || !Object.hasOwn(models, rack.type) ||
          typeof rack.name !== "string" || !rack.name.trim() || rack.name.length > 48 ||
          !Array.isArray(rack.slots) || rack.slots.length !== capacity(rack.type)) return false;
      if (["x", "z", "angle"].some(key => rack[key] !== undefined) &&
          ![rack.x, rack.z, rack.angle].every(n => Number.isFinite(n) && Math.abs(n) <= 100000)) return false;
      for (const id of rack.slots) {
        if (id === null) continue;
        if (typeof id !== "string" || assigned.has(id)) return false;
        assigned.add(id);
      }
      return true;
    });
}

export function reconcileLayout(layout, collection) {
  const ids = new Set(collection.filter(p => !isCitadel(p)).map(p => p.id));
  return {
    columns: layout.columns,
    racks: layout.racks.map(rack => ({
      ...rack, slots: rack.slots.map(id => ids.has(id) ? id : null),
    })),
  };
}
