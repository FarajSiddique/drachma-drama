import type { BoonId } from "../../shared/board/match.ts";
import type { SpaceKind } from "../../shared/board/spaces.ts";
import type { BoardId } from "../../shared/boards/boards.ts";
import type { HeroId } from "../../shared/heroes.ts";

/** Every emblem in the game, drawn in a 100 by 100 box. Fill with the even-odd rule, or the holes close up. */
export const GLYPHS = {
  spear:
    "M96.7 3.3 86.8 35.9 64.1 44.3 68.4 54.2 62.7 59.9 54.9 52.1 9.7 97.4 1.2 98.8 2.6 90.3 47.9 45.1 40.1 37.3 45.8 31.6 55.7 35.9 64.1 13.2Z",
  bow: "M30 6C78 16 78 84 30 94L38 82C62 68 62 32 38 18ZM12 46H74V38L94 50 74 62V54H12Z",
  hammer: "M18 14H82V46H18ZM43 46H57V96H43ZM8 20H14V40H8ZM86 20H92V40H86Z",
  moon: "M66 6A46 46 0 1 0 94 64 37 37 0 1 1 66 6Z",
  bolt: "M60 2 18 56H44L34 98 82 38H54Z",
  owl: "M14 10 34 22H66L86 10 82 60Q80 92 50 96 20 92 18 60ZM36 32A12 12 0 1 0 36.1 32ZM64 32A12 12 0 1 0 64.1 32ZM50 52 44 60 50 70 56 60Z",
  rose: "M50 6C62 14 80 14 84 30 98 44 88 58 84 66 74 86 60 80 50 92 40 80 26 86 16 66 12 58 2 44 16 30 20 14 38 14 50 6ZM50 26A22 22 0 1 0 72 48H60A10 10 0 1 1 50 38Z",
  sun: "M50 26A24 24 0 1 0 50.1 26ZM45 2H55L52 20H48ZM45 98H55L52 80H48ZM2 45V55L20 52V48ZM98 45V55L80 52V48ZM13 20 20 13 31 28 28 31ZM87 20 80 13 69 28 72 31ZM13 80 20 87 31 72 28 69ZM87 80 80 87 69 72 72 69Z",
  pomegranate: "M38 4 46 16 50 4 54 16 62 4 60 24C100 32 98 94 50 96 2 94 0 32 40 24ZM50 42 24 62 50 84 76 62Z",
  torch: "M50 2C74 24 72 40 62 52H38C24 38 42 30 50 2ZM32 56H68L58 68 55 98H45L42 68Z",
  star: "M50 2 60 38 98 50 60 62 50 98 40 62 2 50 40 38Z",
  sword: "M50 2 60 14V60H78V70H57V88H62V96H38V88H43V70H22V60H40V14Z",
  trident:
    "M44 98V60H24Q12 58 14 30L8 32 18 8 28 32 24 32Q24 48 30 50H44V26L38 28 50 2 62 28 56 26V50H70Q76 48 76 32L72 32 82 8 92 32 86 30Q88 58 76 60H56V98Z",
  stag: "M44 50Q18 46 10 12L18 10Q20 22 26 28L28 8H36L36 34Q42 40 50 40 58 40 64 34L64 8H72L74 28Q80 22 82 10L90 12Q82 46 56 50L66 58 58 84 50 96 42 84 34 58Z",
  wing: "M4 74Q40 72 52 44 62 14 96 10 90 24 78 28 88 28 92 26 86 42 70 44 80 46 84 44 74 60 60 60 68 62 72 62 52 88 4 74Z",
  grape:
    "M48 2H56L54 18Q74 8 82 22 68 32 54 24 50 26 46 24 30 26 48 2ZM28 30A11 11 0 1 0 28.1 30ZM50 30A11 11 0 1 0 50.1 30ZM72 30A11 11 0 1 0 72.1 30ZM39 50A11 11 0 1 0 39.1 50ZM61 50A11 11 0 1 0 61.1 50ZM50 70A11 11 0 1 0 50.1 70Z",
  gate: "M4 30 50 4 96 30V38H4ZM12 44H26V86H12ZM43 44H57V86H43ZM74 44H88V86H74ZM4 90H96V98H4Z",
  fates:
    "M50 12C78 12 96 40 98 50 96 60 78 88 50 88 22 88 4 60 2 50 4 40 22 12 50 12ZM50 28A22 22 0 1 0 50.1 28ZM50 40A10 10 0 1 0 50.1 40Z",
  boon: "M26 6H74V18Q74 30 64 34 92 44 86 72 80 96 50 96 20 96 14 72 8 44 36 34 26 30 26 18ZM30 56V66H70V56Z",
  duel: "M8 6 22 8 52 48 82 8 96 6 92 20 60 58 74 74 84 66 90 74 80 82 92 96 84 98 74 88 66 96 58 88 66 80 52 66 38 80 46 88 38 96 30 88 20 98 12 96 24 82 14 74 20 66 30 74 44 58 12 20Z",
  wreath:
    "M42.5 87.2Q35.8 99.2 20.8 94.9 29.8 82.2 42.5 87.2ZM42.5 87.2Q28.8 86.6 25.8 71.4 41.2 73.6 42.5 87.2ZM28.3 80.8Q17.2 88.7 5.4 78.6 18.9 70.8 28.3 80.8ZM28.3 80.8Q16.2 74.4 19.9 59.3 32.9 67.8 28.3 80.8ZM18.2 68.9Q4.7 71.4 -1.6 57.2 13.9 55.9 18.2 68.9ZM18.2 68.9Q9.9 58.0 19.6 45.9 27.8 59.1 18.2 68.9ZM14.0 53.9Q0.8 50.5 1.0 34.9 15.6 40.3 14.0 53.9ZM14.0 53.9Q11.1 40.5 25.0 33.7 26.9 49.1 14.0 53.9ZM16.6 38.5Q6.0 29.8 12.8 15.8 23.8 26.8 16.6 38.5ZM16.6 38.5Q19.6 25.1 35.1 24.8 30.3 39.6 16.6 38.5ZM25.4 25.7Q19.5 13.3 31.6 3.5 36.9 18.1 25.4 25.7ZM25.4 25.7Q33.8 14.8 48.0 21.1 37.4 32.4 25.4 25.7ZM38.9 17.8Q38.8 4.0 53.8 0.3 52.4 15.7 38.9 17.8ZM38.9 17.8Q51.0 11.4 61.2 23.1 46.8 28.9 38.9 17.8ZM57.5 87.2Q58.8 73.6 74.2 71.4 71.2 86.6 57.5 87.2ZM57.5 87.2Q70.2 82.2 79.2 94.9 64.2 99.2 57.5 87.2ZM71.7 80.8Q67.1 67.8 80.1 59.3 83.8 74.4 71.7 80.8ZM71.7 80.8Q81.1 70.8 94.6 78.6 82.8 88.7 71.7 80.8ZM81.8 68.9Q72.2 59.1 80.4 45.9 90.1 58.0 81.8 68.9ZM81.8 68.9Q86.1 55.9 101.6 57.2 95.3 71.4 81.8 68.9ZM86.0 53.9Q73.1 49.1 75.0 33.7 88.9 40.5 86.0 53.9ZM86.0 53.9Q84.4 40.3 99.0 34.9 99.2 50.5 86.0 53.9ZM83.4 38.5Q69.7 39.6 64.9 24.8 80.4 25.1 83.4 38.5ZM83.4 38.5Q76.2 26.8 87.2 15.8 94.0 29.8 83.4 38.5ZM74.6 25.7Q62.6 32.4 52.0 21.1 66.2 14.8 74.6 25.7ZM74.6 25.7Q63.1 18.1 68.4 3.5 80.5 13.3 74.6 25.7ZM61.1 17.8Q53.2 28.9 38.8 23.1 49.0 11.4 61.1 17.8ZM61.1 17.8Q47.6 15.7 46.2 0.3 61.2 4.0 61.1 17.8Z",
  thief:
    "M10 34Q50 18 90 34 88 72 66 74 54 72 50 58 46 72 34 74 12 72 10 34ZM22 44Q34 62 44 48 34 38 22 44ZM78 44Q66 62 56 48 66 38 78 44Z",
} as const;
export type Glyph = keyof typeof GLYPHS;

export interface Mark {
  glyph: Glyph;
  color: string;
}
export const HERO_GLYPHS: Record<HeroId, Glyph> = { spear: "spear", bow: "bow", forge: "hammer", moon: "moon" };

/** Matches the order of gods in names.ts. */
export const GODS: Record<BoardId, readonly [Mark, Mark, Mark, Mark]> = {
  styx: [
    { glyph: "pomegranate", color: "#ff5f8f" },
    { glyph: "torch", color: "#c07bff" },
    { glyph: "star", color: "#6fa2ff" },
    { glyph: "sword", color: "#ff5236" },
  ],
  olympus: [
    { glyph: "rose", color: "#ff6fa0" },
    { glyph: "owl", color: "#35dcc0" },
    { glyph: "sun", color: "#ff9a3c" },
    { glyph: "bolt", color: "#ffe25a" },
  ],
  sea: [
    { glyph: "wing", color: "#ffb04a" },
    { glyph: "grape", color: "#d778ff" },
    { glyph: "stag", color: "#9df07a" },
    { glyph: "trident", color: "#3fd8ff" },
  ],
};
export const SPACE_MARKS: Record<Exclude<SpaceKind, "shrine">, Mark> = {
  gate: { glyph: "gate", color: "#ffd46a" },
  fate: { glyph: "fates", color: "#c9b2ff" },
  boon: { glyph: "boon", color: "#7dffc0" },
  thief: { glyph: "thief", color: "#ffb35c" },
  minigame: { glyph: "wreath", color: "#fff1d8" },
};
export const BOON_MARKS: Record<BoonId, Mark> = {
  gold: { glyph: "sun", color: "#ffd46a" },
  swift: { glyph: "wing", color: "#6fd0ff" },
  wrath: { glyph: "duel", color: "#ff7a5c" },
  ward: { glyph: "owl", color: "#7dffc0" },
};
