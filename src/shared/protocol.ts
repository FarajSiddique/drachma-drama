import * as v from "valibot";
import { Action } from "./board/actions.ts";
import type { MatchEvent } from "./board/events.ts";
import type { MatchState } from "./board/match.ts";
import { BOARD_IDS, type BoardId } from "./boards/boards.ts";
import { SEATS, type Seat } from "./heroes.ts";
import type { HoundEvent, HoundPlace, HoundState } from "./minigames/hound/state.ts";

export const ROOM_CODE_LENGTH = 5;
/** No vowels or look-alikes, so codes are easy to read out and never spell a word. */
export const ROOM_CODE_LETTERS = "BCDFGHJKLMNPQRSTVWXZ";
export const isRoomCode = (s: string): boolean => new RegExp(`^[${ROOM_CODE_LETTERS}]{${ROOM_CODE_LENGTH}}$`).test(s);

export const MAX_NAME = 16;
const Name = v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(MAX_NAME));

/** Also keeps out Infinity, which JSON can carry and which would spread through every position. */
const Push = v.pipe(v.number(), v.minValue(-1), v.maxValue(1));

/** Everything a client may send. The server drops anything that does not match. */
export const ClientMessage = v.variant("type", [
  v.object({ type: v.literal("join"), name: Name, token: v.optional(v.pipe(v.string(), v.maxLength(64))) }),
  v.object({ type: v.literal("pickHero"), seat: v.picklist(SEATS) }),
  v.object({ type: v.literal("pickBoard"), board: v.picklist(BOARD_IDS) }),
  /** Host only. */
  v.object({ type: v.literal("start") }),
  /** `step` is the choice being answered. A double click or a late click names an old one and does nothing. */
  v.object({ type: v.literal("act"), step: v.number(), action: Action }),
  /** This player opened or closed the trade builder during choice `step`, so the others can see what they wait for. */
  v.object({ type: v.literal("building"), step: v.number(), on: v.boolean() }),
  /** Closes this player's Ready screen before a minigame. */
  v.object({ type: v.literal("ready") }),
  /**
   * What is pressed, once per tick for the whole minigame, even when it is nothing: a bot takes over after a second of
   * silence. `seq` goes up by one each time, from 1 on every connection.
   */
  v.object({
    type: v.literal("input"),
    seq: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
    x: Push,
    y: Push,
    dash: v.boolean(),
    strike: v.boolean(),
  }),
  /** Hands the seat to a bot at once. The token still gets it back. */
  v.object({ type: v.literal("leave") }),
  /** Host only. After the results this is a rematch, before them it ends the match with no winner. */
  v.object({ type: v.literal("toLobby") }),
]);
export type ClientMessage = v.InferOutput<typeof ClientMessage>;

export type ServerMessage =
  /** Sent once to a player who joins. The token reclaims the seat after a disconnect. */
  | { type: "seated"; seat: Seat; token: string }
  | { type: "room"; room: RoomView }
  /** Where the match is now. Sent at the start and to anyone who joins, who sees it with no replay. */
  | ({ type: "match" } & Moment)
  /** Something happened. Screens play `choice` and `events`, and end up at the same `match`. */
  | ({ type: "played"; choice: Choice | null; events: MatchEvent[] } & Moment)
  /** The minigame being played. Numbers are rounded to three decimals. */
  | { type: "round"; round: RoundView };

/** A minigame round as it is now. Times are milliseconds from now. */
export type RoundView =
  /** Everyone is in place. The countdown starts once everyone here is ready, or when the time is up. */
  | { kind: "ready"; state: HoundState; ready: readonly Seat[]; startsIn: number }
  /** Nothing moves yet. */
  | { kind: "countdown"; state: HoundState; startsIn: number }
  /** About 30 times a second. `events` are from every tick since the one before. */
  | {
      kind: "playing";
      state: HoundState;
      events: readonly HoundEvent[];
      /** By seat, the `seq` of the last input the room used, or 0. */
      used: readonly number[];
      /**
       * By seat, how many ticks the room has played since then with nothing new from that player. When their inputs
       * arrive, that many count as one with the next.
       */
      silent: readonly number[];
    }
  /** Sent once, just before the match moves on. From first place to last. */
  | { kind: "over"; places: readonly HoundPlace[] };

export interface Moment {
  match: MatchState;
  /** Goes up with every choice. */
  step: number;
  /** Milliseconds from now, because no two computers agree on the time. */
  clock: Clock;
}
export interface Clock {
  /** When everything so far has been shown, and the next choice opens. */
  opensIn: number;
  /** When a bot answers for a player who has not. */
  closesIn: number;
}
/** `clock` means the player ran out of time and a bot chose. */
export interface Choice {
  seat: Seat;
  action: Action;
  by: "player" | "bot" | "clock";
}

/** What `POST /api/rooms` returns. */
export const CreatedRoom = v.object({ code: v.string() });
export type CreatedRoom = v.InferOutput<typeof CreatedRoom>;

export interface RoomView {
  code: string;
  board: BoardId;
  host: Seat | null;
  /** By seat. An empty seat is played by a bot. */
  players: readonly (PlayerView | null)[];
  playing: boolean;
  /** The choice during which its player opened the trade builder, or null. It says nothing once that choice is made. */
  building: number | null;
}

export interface PlayerView {
  name: string;
  connected: boolean;
  /** A bot is choosing for them until they return. */
  covered: boolean;
}

/** WebSocket close codes. The client reconnects after any other code. */
export const CLOSE = { full: 4001, replaced: 4002, invalid: 4003, missing: 4004, started: 4005 } as const;

export function parseClientMessage(raw: unknown): ClientMessage | null {
  if (typeof raw !== "string" || raw.length > 4096) return null;
  try {
    const result = v.safeParse(ClientMessage, JSON.parse(raw));
    return result.success ? result.output : null;
  } catch {
    return null;
  }
}
