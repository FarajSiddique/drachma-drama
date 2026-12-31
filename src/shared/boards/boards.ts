/** Names are in names.ts. Palettes, scenery and paths belong to the client. */
export const BOARD_IDS = ["styx", "olympus", "sea"] as const;
export type BoardId = (typeof BOARD_IDS)[number];
