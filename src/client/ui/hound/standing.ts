import type { Seat } from "../../../shared/heroes.ts";
import { HOUND } from "../../../shared/minigames/hound/tuning.ts";
import type { RoundView } from "../../../shared/protocol.ts";
import type { Playing } from "../../match/playback.ts";

/**
 * Whether the arena takes the board's place. It leaves when its results have been shown, before the match moves on,
 * because the prizes that follow land on the heroes on the board.
 */
export function inArena(round: RoundView | null, playing: Playing | null): boolean {
  if (!round) return false;
  return round.kind !== "over" || !playing || playing.event.kind === "minigameEnded";
}

export function heartsOf(round: RoundView | null, seat: Seat): number {
  if (!round) return HOUND.hearts;
  if (round.kind === "over") return round.places.find((p) => p.seat === seat)?.hearts ?? 0;
  return round.state.fighters[seat].hearts;
}

/** Where someone finished, or null while they are still in. */
export function placeOf(round: RoundView | null, seat: Seat): number | null {
  if (!round) return null;
  if (round.kind === "over") return round.places.findIndex((p) => p.seat === seat) + 1;
  const { doing } = round.state.fighters[seat];
  if (doing.kind !== "out") return null;
  return 1 + round.state.fighters.filter((f) => f.doing.kind !== "out" || f.doing.at > doing.at).length;
}

export const ordinal = (place: number): string => ["1st", "2nd", "3rd"][place - 1] ?? `${place}th`;
