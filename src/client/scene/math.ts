export type V3 = readonly [number, number, number];
export const TAU = Math.PI * 2;
export const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** From 0 to 1 while `u` goes from `from` to `to`. */
export const part = (u: number, from: number, to: number): number => clamp((u - from) / (to - from));
/** Slow at both ends. */
export const smooth = (u: number): number => u * u * (3 - 2 * u);
/** A leap from one place to another, `height` above the straight line at its middle. */
export const leap = (a: V3, b: V3, u: number, height: number): V3 => [
  lerp(a[0], b[0], u),
  lerp(a[1], b[1], u) + Math.sin(u * Math.PI) * height,
  lerp(a[2], b[2], u),
];
/** Turns from one angle to another the short way round. */
export const turnTo = (a: number, b: number, u: number): number => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * u;

/** How far to move toward a target this frame. `rate` is roughly how many times a second it closes most of the gap. */
export const approach = (rate: number, dt: number): number => 1 - Math.exp(-dt * rate);

/** A number from 0 to 1 that looks random but is the same every time, so scenery never changes between visits. */
export function hash(x: number, y = 0): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43_758.5453;
  return n - Math.floor(n);
}

/** For lists whose length is known, where a missing item is a bug. */
export function item<X>(list: readonly X[], i: number): X {
  const found = list[i];
  if (found === undefined) throw new Error(`No item ${i} in a list of ${list.length}`);
  return found;
}
