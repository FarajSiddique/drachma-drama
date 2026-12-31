import type { Tones } from "./elements.ts";
import type { Look } from "./look.ts";

/** The colors of the Styx board, for the board and for minigames set there. */
export const STYX_LOOK: Look = {
  ink: "#10040f",
  rimA: "#1fe89a",
  rimB: "#ff2f52",
  rim: 1.25,
  sun: "#ffcf96",
  sunPower: 3.7,
  sunFrom: [-6, 9, 5],
  skyFill: "#8a4ab0",
  groundFill: "#8a1838",
  fill: 1.55,
  fog: "#2a0618",
  near: 26,
  far: 74,
  bloom: 0.42,
};
export const RIVER_FIRE: Tones = ["#0a7a52", "#2df09a", "#eaffd8"];
export const LAVA: Tones = ["#2c0412", "#6e0a20", "#ff5a2c"];
/** Lit top, then shaded foot. */
export const GILT = ["#f4b63c", "#8c4a16"] as const;
export const STONE = ["#5e3a62", "#1e0c26"] as const;
export const ROCK = ["#3c2142", "#12060f"] as const;
