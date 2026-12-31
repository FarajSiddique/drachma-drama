import * as T from "three";
import { flame, type Tones } from "./elements.ts";
import { inked, type Part } from "./ink.ts";
import { solid, type Paint, type Placing } from "./models.ts";
import type { V3 } from "./math.ts";
import { GILT, STONE } from "./palette.ts";

type Shades = readonly [high: string, low: string];
const variant = (seed: number, count: number): number => 1 + (Math.abs(Math.round(seed)) % count);

/** `height` is the shaft. */
export const column = (at: V3, height: number, radius: number): Part =>
  solid("column", [STONE, GILT], { at, scale: [radius, (height + radius * 2) / 12.5, radius] });
/** `seed` picks how it snapped. */
export const brokenColumn = (at: V3, height: number, radius: number, seed: number): Part =>
  solid(`broken${variant(seed, 2)}`, [STONE, GILT], { at, scale: [radius, (height + radius) / 5.2, radius] });

export const rock = (color: Shades, at: V3, scale: V3, seed: number): Part =>
  solid(`rock${variant(seed, 3)}`, [color], { at, scale, rot: [0, seed * 1.7, 0] });

/** Stone fang, tip up, or tip down when it hangs. */
export function spike(
  color: Shades,
  size: { radius: number; height: number },
  at: V3,
  seed: number,
  hangs = false,
): Part {
  const placing: Placing = {
    at,
    scale: [size.radius, size.height / 6, size.radius],
    rot: [hangs ? Math.PI : 0, seed * 2.1, 0],
  };
  return solid(`spike${variant(seed, 2)}`, [color], placing);
}

export function brazier(colors: Tones, scale: number): T.Group {
  const group = new T.Group();
  const fire = flame(0.95, colors, 1.8);
  fire.position.y = 1.16;
  group.add(inked([solid("brazier", [GILT, ["#4a3048", "#1c0f1e"]])], 1.8), fire);
  group.scale.setScalar(scale);
  return group;
}

const MARBLE: Paint = [["#efe3d0", "#8c7690"], GILT];
/** What a claimed space grows: level 1 is a shrine, level 2 a temple with a roof fire. */
export function shrine({ color, dark }: { color: string; dark: string }, level: 1 | 2): T.Group {
  const group = new T.Group();
  const temple = level === 2;
  const paint: Paint = [...MARBLE, [color, dark], ["#8c7690", "#0c0612"]];
  const fire = flame(temple ? 0.85 : 0.5, [dark, color, "#fff3d0"], 1.9);
  fire.position.set(0, temple ? 2.42 : 0.55, temple ? 0 : 0.42);
  group.add(inked([solid(temple ? "shrine2" : "shrine1", paint)], 1.8), fire);
  if (temple) {
    const cloth: Paint = [[color, dark], GILT, ["#6a3a30", "#2a1020"]];
    const banners = [1, -1].map((side) =>
      solid("banner", cloth, { at: [side * 1.05, 0, 0.72], rot: [0, side < 0 ? Math.PI : 0, 0] }),
    );
    group.add(inked(banners, 1.6));
  }
  return group;
}
