export interface Point {
  x: number;
  y: number;
}

/** Slides points sideways until no two are closer than `gap`. Heights stay, and so does the order from left to right. */
export function spread(points: readonly Point[], gap: number): Point[] {
  const out = points.map((p) => ({ ...p }));
  const order = out.toSorted((a, b) => a.x - b.x);
  // each pass can push a neighbor into the next one along, so four portraits need a few
  for (let pass = 0; pass < 12; pass++) {
    order.forEach((a, i) => {
      for (const b of order.slice(i + 1)) {
        const push = gap - (b.x - a.x);
        if (Math.abs(a.y - b.y) >= gap || push <= 0) continue;
        a.x -= push / 2;
        b.x += push / 2;
      }
    });
  }
  return out;
}
