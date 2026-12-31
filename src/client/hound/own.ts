import type { Seat } from "../../shared/heroes.ts";
import { houndRules } from "../../shared/minigames/hound/rules.ts";
import { isOut, type Fighter, type HoundState, type Spot } from "../../shared/minigames/hound/state.ts";
import type { Input } from "../../shared/minigames/minigame.ts";
import { lerp } from "../scene/math.ts";
import { Glide } from "./glide.ts";

/**
 * The hero on this screen. It moves the moment a key is pressed, by running the server's own rules ahead of the server.
 * Each snapshot is the truth: this goes back to it, then replays whatever the server had not used yet.
 */
export class OwnHero {
  private readonly seat: Seat;
  private readonly unused: { seq: number; input: Input }[] = [];
  private seq = 0;
  /** The last two ticks. What is drawn is somewhere between them. */
  private before: HoundState;
  private now: HoundState;
  private readonly glide = new Glide();
  /** How far it is from `before` to `now`, from 0 to 1. */
  share = 1;

  constructor(seat: Seat, state: HoundState) {
    this.seat = seat;
    this.before = this.now = state;
  }

  /** Plays one tick. Returns the number to send with it. */
  press(input: Input): number {
    this.seq++;
    this.unused.push({ seq: this.seq, input });
    this.advance(input);
    return this.seq;
  }

  /** `used` is the last number the server had when it made this state, `silent` how many ticks it played since. */
  receive(state: HoundState, used: number, silent: number): void {
    const [drawn, { before }] = [this.raw(), this];
    const fresh = this.unused.findIndex((u) => u.seq > used);
    this.unused.splice(0, fresh < 0 ? this.unused.length : fresh);
    this.now = state;
    // the server will count these as one, so counting them all would push the hero ahead and back again
    const merged = Math.max(0, Math.min(silent, this.unused.length - 1));
    const [early, rest] = [this.unused.slice(0, merged), this.unused.slice(merged)];
    for (const [i, { input }] of rest.entries()) {
      const was = (button: "dash" | "strike"): boolean => i === 0 && early.some((e) => e.input[button]);
      this.advance({ ...input, dash: input.dash || was("dash"), strike: input.strike || was("strike") });
    }
    // with nothing to replay, the tick before this one is already here
    if (this.unused.length === 0) this.before = before.tick === state.tick - 1 ? before : state;
    this.glide.jumped(drawn, this.raw());
  }

  /** Where to draw it, `dt` seconds after the last time. */
  at(dt: number): Spot {
    return this.glide.from(this.raw(), dt);
  }

  get fighter(): Fighter {
    return this.now.fighters[this.seat];
  }

  /** The time on this hero's clock, in ticks. Fire is drawn at this time too, so a dodge that looks clean is clean. */
  get tick(): number {
    return this.now.tick - 1 + this.share;
  }

  private raw(): Spot {
    const [a, b] = [this.before.fighters[this.seat], this.now.fighters[this.seat]];
    return { x: lerp(a.x, b.x, this.share), z: lerp(a.z, b.z, this.share) };
  }

  private advance(input: Input): void {
    this.before = this.now;
    this.now = structuredClone(this.now);
    houndRules.predict(this.now, this.seat, input);
    // only the server takes the last heart, so until it does the hero stays where it was
    if (isOut(this.fighter)) this.now.fighters[this.seat] = this.before.fighters[this.seat];
  }
}
