import { applyEvent, type MatchEvent } from "../../shared/board/events.ts";
import type { MatchState } from "../../shared/board/match.ts";
import type { Playing } from "../match/playback.ts";
import { clamp } from "../scene/math.ts";
import type { Act, Cue, Direct } from "./acts/act.ts";
import { duel } from "./acts/duel.ts";
import { waiting } from "./acts/ending.ts";
import { paid } from "./acts/money.ts";
import { moved, rolled, swapped, turn } from "./acts/moves.ts";
import { boonGained, boonUsed, fate } from "./acts/powers.ts";
import { eliminated } from "./acts/shade.ts";
import { claimed, handedOver, raised } from "./acts/shrines.ts";
import type { Cast } from "./cast.ts";
import { place } from "./places.ts";

type Kind = MatchEvent["kind"];
const ACTS: { [K in Kind]: Direct<K> } = {
  turn,
  rolled,
  moved,
  swapped,
  paid,
  claimed,
  raised,
  handedOver,
  fate,
  boonGained,
  boonUsed,
  duel,
  eliminated,
  waiting,
  // the arena is on screen until the fire covers it, and the board comes back whole
  minigameEnded: (cast) => {
    cast.camera.shot = "whole";
    return () => {};
  },
};

const start = <K extends Kind>(cast: Cast, kind: K, cue: Cue<K>): Act => ACTS[kind](cast, cue);

/** Plays one event at a time on the board, in step with the clock rather than with how fast this computer draws. */
export class Director {
  private readonly cast: Cast;
  private now: { act: Act; playing: Playing; last: number } | null = null;

  constructor(cast: Cast) {
    this.cast = cast;
  }

  /** `before` is the match without the event. Null stops whatever was playing. */
  play(playing: Playing | null, before: MatchState): void {
    const { cast } = this;
    cast.clear();
    this.now = null;
    cast.stand = (seat) => place(before, seat);
    if (!playing) return;
    const after = applyEvent(before, playing.event);
    cast.stand = (seat) => place(after, seat);
    const act = start(cast, playing.event.kind, { event: playing.event, before, after });
    this.now = { act, playing, last: -1 };
  }

  /** `time` is on the clock of `performance.now()`. */
  frame(dt: number, time: number): void {
    if (!this.now) return;
    const { act, playing, last } = this.now;
    // a late picture can still be drawn after the event has landed, before the next one arrives
    const u = clamp((time - playing.startedAt) / playing.ms);
    act({ u, dt, passes: (at) => last < at && u >= at });
    this.now.last = u;
  }
}
