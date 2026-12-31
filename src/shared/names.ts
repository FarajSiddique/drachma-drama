import type { BoonId, FateId } from "./board/match.ts";
import type { BoardId } from "./boards/boards.ts";
import type { HeroId } from "./heroes.ts";
import type { MinigameId } from "./minigames/minigame.ts";

interface Names {
  money: { one: string; many: string };
  heroes: Record<HeroId, { name: string; title: string }>;
  /** Gods go one per side of the board, cheapest side first. */
  boards: Record<BoardId, { name: string; place: string; gods: readonly [string, string, string, string] }>;
  minigames: Record<MinigameId, string>;
  boons: Record<BoonId, string>;
  fates: Record<FateId, string>;
}

/**
 * Every name players see. Change one here and it changes everywhere.
 * The keys (spear, styx, hound) are ids that code, saved rooms and image files rely on, so leave those alone.
 */
export const NAMES: Names = {
  money: { one: "drachma", many: "drachmas" },
  heroes: {
    spear: { name: "Kastor", title: "Spear of the Pit" },
    bow: { name: "Nyssa", title: "The Quiet Arrow" },
    forge: { name: "Bront", title: "Forge-Breaker" },
    moon: { name: "Ianthe", title: "Oracle of the Dark Moon" },
  },
  boards: {
    styx: { name: "River Styx", place: "The Underworld", gods: ["Persephone", "Hecate", "Nyx", "Ares"] },
    olympus: { name: "Mount Olympus", place: "Seat of the gods", gods: ["Aphrodite", "Athena", "Apollo", "Zeus"] },
    sea: { name: "Wine-Dark Sea", place: "The odyssey", gods: ["Hermes", "Dionysus", "Artemis", "Poseidon"] },
  },
  minigames: { hound: "Hound's Breath", chariot: "Chariot Dash", fleece: "Golden Fleece" },
  boons: { gold: "Gilded hands", swift: "Swift sandals", wrath: "Battle wrath", ward: "Aegis" },
  fates: {
    lose: "Charon's fare",
    gain: "A generous shade",
    tithe: "Funeral rites",
    swap: "Borrowed face",
    carry: "Pulled by the current",
  },
};
