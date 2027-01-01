import { actor, type MatchState } from "../shared/board/match.ts";
import { botMs, choiceMs, PACE } from "../shared/board/pace.ts";
import type { BoardId } from "../shared/boards/boards.ts";
import type { Seat } from "../shared/heroes.ts";
import { houndRules } from "../shared/minigames/hound/rules.ts";

/** A room with nobody connected for this long is deleted. */
export const IDLE_MS = 6 * 60 * 60 * 1000;

/** Everything a room writes to storage. All times are when something is due, so they survive a restart. */
export interface Saved {
  code: string;
  board: BoardId;
  host: Seat | null;
  players: (Player | null)[];
  playing: Playing | null;
  /** When the last person left, or null while someone is here. */
  emptyFrom: number | null;
}

export interface Player {
  name: string;
  /** Proves who owns the seat. Never sent to anyone else. */
  token: string;
  /** Only used during a match. `from` is when a bot takes over, and `covered` is true once it has. */
  away: { from: number; covered: boolean } | null;
}

export interface Playing {
  match: MatchState;
  step: number;
  /** When every screen has shown what happened so far. */
  opensAt: number;
  /**
   * When to start the minigame again, in case a restart lost it. Null until it first starts. Rounds are not saved, and
   * this is late enough that a round which is still running never sees it.
   */
  retryAt: number | null;
  /** The player choosing has the trade builder open. */
  building: boolean;
  /** Every person has been gone long enough that nobody is watching. */
  paused: boolean;
}

/** Longer than any round lasts. */
export const ROUND_MS = PACE.ready + PACE.countdown + houndRules.duration * 1000 + 10_000;

export const closesAt = ({ opensAt, match }: Playing): number => opensAt + choiceMs(match.phase);

/** Who answers the current choice if the player does not, and when. Null when there is nothing to wait for. */
export function nextMove({ players }: Saved, playing: Playing): { at: number; by: "bot" | "clock" } | null {
  const { match, opensAt, paused } = playing;
  if (paused || match.phase.kind === "over") return null;
  const seat = actor(match);
  if (seat === null) return { at: playing.retryAt ?? opensAt + PACE.minigameIntro, by: "bot" };
  const player = players[seat];
  if (!player) return { at: opensAt + botMs(match.phase), by: "bot" };
  // Nobody answers a trade for a real player, so a dropped one has all of its time to come back.
  if (!player.away?.covered || match.phase.kind === "trade") return { at: closesAt(playing), by: "clock" };
  return { at: Math.min(closesAt(playing), Math.max(opensAt, player.away.from) + botMs(match.phase)), by: "bot" };
}

/** A room has one alarm, so it is set for whatever is due first. */
export function nextAlarm(room: Saved, now: number): number {
  const times = [(room.emptyFrom ?? now) + IDLE_MS];
  if (room.playing && !room.playing.paused) {
    const move = nextMove(room, room.playing);
    if (move) times.push(move.at);
    for (const p of room.players) if (p?.away && !p.away.covered) times.push(p.away.from);
  }
  return Math.min(...times);
}

/** Marks who a bot covers for by now, and pauses the match once that is everyone. */
export function withCovers(room: Saved, now: number, isHere: (seat: Seat) => boolean): Saved {
  if (!room.playing) return room;
  const players = room.players.map((p, i) => {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- players are in seat order
    if (!p || isHere(i as Seat)) return p && { ...p, away: null };
    const from = p.away?.from ?? now + PACE.cover;
    return { ...p, away: { from, covered: from <= now } };
  });
  const watched = players.some((p) => p && !p.away?.covered);
  return { ...room, players, playing: { ...room.playing, paused: !watched } };
}

/** Starts the current choice again with a full clock. */
export const restartClock = (playing: Playing, opensAt: number): Playing => ({
  ...playing,
  opensAt,
  retryAt: null,
  building: false,
  paused: false,
});
