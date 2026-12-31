/** One hero per seat, in seat order. Names are in names.ts. */
export const HEROES = [
  { id: "spear", color: "#e8283c", dark: "#6d0f24" },
  { id: "bow", color: "#1fc7a6", dark: "#0b5550" },
  { id: "forge", color: "#ffab2e", dark: "#8f4410" },
  { id: "moon", color: "#b45cff", dark: "#4c1f86" },
] as const;
export type HeroId = (typeof HEROES)[number]["id"];

export const SEATS = [0, 1, 2, 3] as const;
export type Seat = (typeof SEATS)[number];
