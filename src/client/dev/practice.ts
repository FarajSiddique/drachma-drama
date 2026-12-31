import type { Random } from "../../shared/board/chance.ts";
import { PACE } from "../../shared/board/pace.ts";
import { SEATS, type Seat } from "../../shared/heroes.ts";
import { houndRules as rules } from "../../shared/minigames/hound/rules.ts";
import type { HoundEvent, HoundState } from "../../shared/minigames/hound/state.ts";
import { TICK_RATE, ticks, type Input } from "../../shared/minigames/minigame.ts";
import type { RoundView } from "../../shared/protocol.ts";

const TICK_MS = 1000 / TICK_RATE;
const IDLE: Input = { x: 0, y: 0, dash: false, strike: false };

interface Options {
  random: Random;
  /** Milliseconds a message sent at this moment takes, in either direction. They still arrive in order. */
  lag: (now: number) => number;
  /** What the other three press. Bots by default. */
  rivals?: (state: HoundState, seat: Seat) => Input;
  /** Changes the round before it begins. */
  setUp?: (state: HoundState) => void;
}

/** Messages on their way. */
class Wire<X> {
  private readonly items: { at: number; item: X }[] = [];
  private last = 0;
  put(item: X, at: number): void {
    this.last = Math.max(this.last, at);
    this.items.push({ at: this.last, item });
  }
  take(now: number): { at: number; item: X }[] {
    const late = this.items.findIndex((i) => i.at > now);
    return this.items.splice(0, late < 0 ? this.items.length : late);
  }
}

/** A round against three bots with a pretend network, for the sample page and for tests. The server has the real one. */
export class Practice {
  readonly state: HoundState;
  private readonly me: Seat;
  private readonly options: Options;
  private readonly toRoom = new Wire<Input & { seq: number }>();
  private readonly toScreen = new Wire<RoundView>();
  private nextTickAt = Infinity;
  private held = IDLE;
  private used = 0;
  private silent = 0;
  private over = false;

  constructor(me: Seat, options: Options) {
    this.me = me;
    this.options = options;
    this.state = rules.create(options.random);
    options.setUp?.(this.state);
  }

  readyScreen(): RoundView {
    return { kind: "ready", state: structuredClone(this.state), ready: [], startsIn: PACE.ready };
  }

  /** The first tick is `wait` milliseconds from now. */
  start(now: number, wait: number = PACE.countdown): void {
    this.nextTickAt = now + wait;
    this.toScreen.put({ kind: "countdown", state: structuredClone(this.state), startsIn: wait }, now);
  }

  send(input: Input & { seq: number }, now: number): void {
    this.toRoom.put(input, now + this.options.lag(now));
  }

  /** Plays everything due by `now`. Returns what has reached the screen, and when. */
  update(now: number): { at: number; item: RoundView }[] {
    for (; this.nextTickAt <= now && !this.over; this.nextTickAt += TICK_MS) this.tick(this.nextTickAt);
    return this.toScreen.take(now);
  }

  private tick(now: number): void {
    const { state, me } = this;
    const { random, lag, rivals = (s: HoundState, seat: Seat) => rules.bot(s, seat, random) } = this.options;
    const mine = this.press(now) ?? rules.bot(state, me, random);
    const input = (seat: Seat): Input => (seat === me ? mine : rivals(state, seat));
    const step = (): HoundEvent[] => rules.step(state, { 0: input(0), 1: input(1), 2: input(2), 3: input(3) }, random);
    const events = step();
    if (state.fighters[me].doing.kind === "out") while (!rules.over(state)) events.push(...step());
    const mineOnly = (n: number): number[] => SEATS.map((s) => (s === me ? n : 0));
    const counts = { used: mineOnly(this.used), silent: mineOnly(this.silent) };
    this.toScreen.put({ kind: "playing", state: structuredClone(state), events, ...counts }, now + lag(now));
    if (!rules.over(state)) return;
    this.over = true;
    this.toScreen.put({ kind: "over", places: rules.results(state, random) }, now + lag(now));
  }

  /** The same as `inputOf` in server/round.ts. */
  private press(now: number): Input | null {
    const waiting = this.arrived;
    waiting.push(...this.toRoom.take(now).map(({ item }) => item));
    const taken = waiting.splice(0, Math.max(1 + this.silent, waiting.length - 1));
    const last = taken.at(-1);
    if (!last) return ++this.silent > ticks(1) ? null : this.held;
    this.used = last.seq;
    this.silent = 0;
    this.held = { ...IDLE, x: last.x, y: last.y };
    return { ...this.held, dash: taken.some((i) => i.dash), strike: taken.some((i) => i.strike) };
  }
  private readonly arrived: (Input & { seq: number })[] = [];
}
