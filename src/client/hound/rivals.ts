import type { Seat } from "../../shared/heroes.ts";
import { edge, isStanding, type Fighter, type HoundState, type Spot } from "../../shared/minigames/hound/state.ts";
import { HOUND } from "../../shared/minigames/hound/tuning.ts";
import { TICK_RATE, ticks } from "../../shared/minigames/minigame.ts";
import { lerp } from "../scene/math.ts";
import { Glide } from "./glide.ts";

const TICK_MS = 1000 / TICK_RATE;
/** How far in the past rivals are drawn. Updates that arrive this unevenly do not show. */
const DELAY = ticks(0.1);
/** When updates stop, rivals keep going this long. With the delay, that hides the 345 ms freeze we measured. */
const GUESS = ticks(0.25);
const KEEP = 40;
/** Off by more than this, the server's clock really changed. */
const NEW_TIME_MS = 500;

/** Works out what tick the server is on. Updates arrive late but never early, so it trusts the earliest ones most. */
class ServerClock {
  /** When tick 0 would have arrived. */
  private start: number | null = null;

  heard(tick: number, now: number): void {
    const start = now - tick * TICK_MS;
    if (this.start === null || Math.abs(start - this.start) > NEW_TIME_MS) this.start = start;
    else this.start += (start - this.start) * (start < this.start ? 0.2 : 0.01);
  }

  tick(now: number): number {
    return this.start === null ? 0 : (now - this.start) / TICK_MS;
  }
}

/** The three other heroes, drawn slightly in the past so they always move smoothly. */
export class Rivals {
  private readonly clock = new ServerClock();
  private readonly states: HoundState[] = [];
  private readonly glides = new Map<Seat, { glide: Glide; guessedFrom: HoundState | null; drawn: Spot }>();
  /** No more updates are coming, so nobody is guessed any further. */
  ended = false;

  /** `now` is when it arrived, or null for one from before the round began. */
  add(state: HoundState, now: number | null): void {
    if (now !== null) this.clock.heard(state.tick, now);
    this.states.push(state);
    if (this.states.length > KEEP) this.states.shift();
  }

  /** The time rivals are drawn at, in ticks. */
  tick(now: number): number {
    return Math.max(0, this.clock.tick(now) - DELAY);
  }

  /** A rival at that time, and where to draw it `dt` seconds after the last picture. */
  at(seat: Seat, now: number, dt: number): { fighter: Fighter; spot: Spot } {
    const tick = this.tick(now);
    const i = Math.max(
      0,
      this.states.findLastIndex((s) => s.tick <= tick),
    );
    const [from, to] = [this.states[i], this.states[i + 1]];
    if (!from) throw new Error("Rivals need a state before they can be drawn");
    const fighter = from.fighters[seat];
    const next = to?.fighters[seat];
    let raw: Spot = fighter;
    if (to && next) {
      const share = Math.max(0, (tick - from.tick) / (to.tick - from.tick));
      // coming back from a fall is a jump, not a slide across the arena
      if (fighter.doing.kind !== "fall" || next.doing.kind === "fall") raw = between(fighter, next, share);
    } else if (!this.ended) raw = guess(fighter, Math.min(GUESS, Math.max(0, tick - from.tick)) / TICK_RATE);

    const last = this.glides.get(seat) ?? { glide: new Glide(), guessedFrom: null, drawn: raw };
    const guessedFrom = next || this.ended ? null : from;
    // the guess was wrong by however much it moves now, whether there is an answer or only a better guess
    if (last.guessedFrom && last.guessedFrom !== guessedFrom) last.glide.jumped(last.drawn, raw);
    this.glides.set(seat, { glide: last.glide, guessedFrom, drawn: raw });
    const waiting = !next && tick - from.tick > GUESS;
    return { fighter: waiting ? halted(fighter) : fighter, spot: last.glide.from(raw, dt) };
  }
}

/** Not walking, for a hero nobody has heard from. */
export const halted = (f: Fighter): Fighter => ({ ...f, vx: 0, vz: 0 });

const between = (a: Spot, b: Spot, share: number): Spot => ({
  x: lerp(a.x, b.x, share),
  z: lerp(a.z, b.z, share),
});

/** Where a hero ends up by carrying on for this many seconds. */
function guess(f: Fighter, seconds: number): Spot {
  if (!isStanding(f)) return f;
  // being knocked wears off, walking does not
  const knocked = (1 - Math.exp(-HOUND.drag * seconds)) / HOUND.drag;
  const spot = { x: f.x + f.vx * seconds + f.kx * knocked, z: f.z + f.vz * seconds + f.kz * knocked };
  const out = Math.max(1, edge(spot));
  const { middle } = HOUND.arena;
  return { x: spot.x / out, z: middle + (spot.z - middle) / out };
}
