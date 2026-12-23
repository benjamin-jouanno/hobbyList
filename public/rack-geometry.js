import { models } from "./rack-layout.js";

// Model space uses Y for height and +Z for the front of the worktop.
export function tiers(type) {
  const corner = type === "corner";
  const { rows, diameter } = models[type];
  let slot = 0;
  return rows.map((count, row) => {
    const y = (4 - row) * 3.25;
    const radius = diameter / 20;
    const z = corner ? [-10, -6.4, -1.7, 1.9][row] : (row - 1.5) * 4.2;
    const half = corner ? [9.6, 6.4, 6.4, 3.2][row] : 15;
    const holes = Array.from({length: count}, (_, i) => {
      const offset = (i - (count - 1) / 2) * (corner ? 3.2 : 29 / count);
      const wing = Math.max(0, Math.abs(offset) - half);
      return {
        x: offset - Math.sign(offset) * wing * (1 - Math.SQRT1_2),
        z: z + wing * Math.SQRT1_2,
        s: slot++,
      };
    });
    // The diagonals of each corner tier terminate on the same two side walls.
    const tip = (20.7 + half - z - 3) / 2;
    const outline = corner ? [
      [-21.8,-1.1], [-10.5,-12.4], [10.5,-12.4], [21.8,-1.1],
      [tip,20.7-tip], [half-.9,z+2.1], [.9-half,z+2.1], [-tip,20.7-tip],
    ] : [[-15,-8.4],[15,-8.4],[15,z+2.1],[-15,z+2.1]];
    return { y, radius, holes, outline };
  });
}

// The Citadel tray grows with the collection and stays beside the worktop.
export function withTray(layout, pots) {
  if (!pots.length) return layout;
  const right = layout.racks.reduce((a,b) => a.x > b.x ? a : b);
  const x = right.x + 26 + Math.ceil(Math.sqrt(pots.length)) * 2.25;
  const tray = { type:"citadel", name:"Bac Citadel", x, z:right.z, angle:0, slots:pots.map(p => p.id) };
  return { ...layout, racks:[...layout.racks,tray] };
}

export function trayTier(count) {
  const columns = Math.ceil(Math.sqrt(count));
  const w = columns*2.25+.5, d = Math.ceil(count/columns)*2.25+.5;
  const holes = Array.from({length:count}, (_,s) => ({
    x: (s % columns) * 4.5 + 2.75 - w,
    z: Math.floor(s / columns) * 4.5 + 2.75 - d,
    s,
  }));
  return {y:1.2, radius:1.85, holes, outline:[[-w,-d],[w,-d],[w,d],[-w,d]]};
}
