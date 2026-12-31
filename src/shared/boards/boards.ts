/** Names are in names.ts. Palettes, scenery and paths belong to the client. */
export const BOARD_IDS = ["styx", "olympus", "sea"] as const;
/** The ones that are built. The lobby shows the others as coming soon. */
export const PLAYABLE_BOARDS: readonly BoardId[] = ["styx"];
export type BoardId = (typeof BOARD_IDS)[number];
