import * as v from "valibot";
import { BOARD_IDS, type BoardId } from "./boards/boards.ts";
import { SEATS, type Seat } from "./heroes.ts";

export const ROOM_CODE_LENGTH = 5;
/** No vowels or look-alikes, so codes are easy to read out and never spell a word. */
export const ROOM_CODE_LETTERS = "BCDFGHJKLMNPQRSTVWXZ";
export const isRoomCode = (s: string): boolean => new RegExp(`^[${ROOM_CODE_LETTERS}]{${ROOM_CODE_LENGTH}}$`).test(s);

export const MAX_NAME = 16;
const Name = v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(MAX_NAME));

/** Everything a client may send. The server drops anything that does not match. */
export const ClientMessage = v.variant("type", [
  v.object({ type: v.literal("join"), name: Name, token: v.optional(v.pipe(v.string(), v.maxLength(64))) }),
  v.object({ type: v.literal("pickHero"), seat: v.picklist(SEATS) }),
  v.object({ type: v.literal("pickBoard"), board: v.picklist(BOARD_IDS) }),
]);
export type ClientMessage = v.InferOutput<typeof ClientMessage>;

export type ServerMessage =
  /** Sent once to a player who joins. The token reclaims the seat after a disconnect. */
  { type: "seated"; seat: Seat; token: string } | { type: "room"; room: RoomView };

/** What `POST /api/rooms` returns. */
export const CreatedRoom = v.object({ code: v.string() });
export type CreatedRoom = v.InferOutput<typeof CreatedRoom>;

export interface RoomView {
  code: string;
  board: BoardId;
  host: Seat | null;
  /** By seat. An empty seat will be played by a bot. */
  players: readonly ({ name: string; connected: boolean } | null)[];
}

/** WebSocket close codes. The client reconnects after any other code. */
export const CLOSE = { full: 4001, replaced: 4002, invalid: 4003, missing: 4004 } as const;

export function parseClientMessage(raw: unknown): ClientMessage | null {
  if (typeof raw !== "string" || raw.length > 4096) return null;
  try {
    const result = v.safeParse(ClientMessage, JSON.parse(raw));
    return result.success ? result.output : null;
  } catch {
    return null;
  }
}
