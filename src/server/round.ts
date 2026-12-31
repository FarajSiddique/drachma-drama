import { SEATS, type Seat } from "../shared/heroes.ts";
import { houndRules as rules } from "../shared/minigames/hound/rules.ts";
import { isOut, type HoundEvent, type HoundPlace, type HoundState } from "../shared/minigames/hound/state.ts";
import { TICK_RATE, ticks, type Input } from "../shared/minigames/minigame.ts";
import { PACE } from "../shared/board/pace.ts";
import type { ClientMessage, RoundView } from "../shared/protocol.ts";

const TICK_MS = 1000 / TICK_RATE;
/** A bot plays for anyone not heard from for this long. Waiting the usual 10 seconds would lose them the round. */
const SILENT_TICKS = ticks(1);
/** Catch up after a short stall, but do not replay a long one. */
const LONGEST_STALL_MS = 250;

/** What a round needs from its room. */
export interface RoundHost {
  isHere(seat: Seat): boolean;
  /** A person who is here, or who dropped so recently that they may be right back. */
  hasPlayer(seat: Seat): boolean;
  show(round: RoundView): void;
  finish(places: readonly HoundPlace[]): void;
}

type Stage = { kind: "ready" | "countdown"; until: number } | { kind: "playing"; nextTick: number };

interface Controls {
  /** Received and not used yet, oldest first. */
  waiting: Extract<ClientMessage, { type: "input" }>[];
  held: Input;
  /** The number of the last input used, so that player's screen can replay the ones after it. */
  used: number;
  silent: number;
}
const freshControls = (): Controls => ({
  waiting: [],
  held: { x: 0, y: 0, dash: false, strike: false },
  used: 0,
  silent: 0,
});

/**
 * One minigame, from the Ready screen to the last place. Hound's rules are the only ones built.
 *
 * It lives in memory only, because a storage write holds back every message until it lands. If a restart loses it, the
 * room starts a new one. On Cloudflare the clock inside a timer shows when the timer was due, see decision 1.
 */
export class Round {
  private stage: Stage = { kind: "ready", until: Date.now() + PACE.ready };
  private readonly state: HoundState = rules.create(Math.random);
  private readonly ready = new Set<Seat>();
  private readonly controls = { 0: freshControls(), 1: freshControls(), 2: freshControls(), 3: freshControls() };
  private timer: ReturnType<typeof setTimeout> | undefined;
  private readonly host: RoundHost;

  constructor(host: RoundHost) {
    this.host = host;
    host.show(this.view());
    this.run();
  }

  /** What to show someone who has just joined. */
  view(events: HoundEvent[] = []): RoundView {
    const { stage, state } = this;
    if (stage.kind === "playing") {
      const [used, silent] = [SEATS.map((s) => this.controls[s].used), SEATS.map((s) => this.controls[s].silent)];
      return { kind: "playing", state, events, used, silent };
    }
    const startsIn = Math.max(0, stage.until - Date.now());
    if (stage.kind === "ready") return { kind: "ready", state, ready: [...this.ready], startsIn };
    return { kind: "countdown", state, startsIn };
  }

  setReady(seat: Seat): void {
    if (this.stage.kind !== "ready" || this.ready.has(seat)) return;
    this.ready.add(seat);
    this.host.show(this.view());
    this.run();
  }

  press(seat: Seat, input: Extract<ClientMessage, { type: "input" }>): void {
    if (this.stage.kind === "playing") this.controls[seat].waiting.push(input);
  }

  /** Someone joined, so their screen counts its inputs from the start again. */
  joined(seat: Seat): void {
    this.controls[seat].waiting = [];
    this.controls[seat].used = 0;
  }

  /** Someone left, who may have been the only one not ready. */
  left(): void {
    if (this.stage.kind === "ready") this.run();
  }

  stop(): void {
    if (this.timer !== undefined) clearTimeout(this.timer);
  }

  private readonly run = (): void => {
    this.stop();
    const now = Date.now();
    const next = this.advance(now);
    if (next !== null) this.timer = setTimeout(this.run, Math.max(1, Math.ceil(next - now)));
  };

  /** Does whatever is due. Returns when to look again, or null once the round is over. */
  private advance(now: number): number | null {
    const { stage } = this;
    if (stage.kind === "playing") return this.play(stage, now);
    if (stage.kind === "ready") {
      if (stage.until > now && !this.everyoneReady()) return stage.until;
      this.stage = { kind: "countdown", until: now + PACE.countdown };
      this.host.show(this.view());
      return now + PACE.countdown;
    }
    if (stage.until > now) return stage.until;
    this.stage = { kind: "playing", nextTick: now };
    return this.play(this.stage, now);
  }

  private everyoneReady(): boolean {
    const here = SEATS.filter((s) => this.host.isHere(s));
    return here.length > 0 && here.every((s) => this.ready.has(s));
  }

  private play(stage: Extract<Stage, { kind: "playing" }>, now: number): number | null {
    const { state } = this;
    const events: HoundEvent[] = [];
    if (now - stage.nextTick > LONGEST_STALL_MS) stage.nextTick = now;
    for (; stage.nextTick <= now; stage.nextTick += TICK_MS) events.push(...this.step());

    const watching = SEATS.some((s) => !isOut(state.fighters[s]) && this.host.hasPlayer(s));
    this.host.show(this.view(events));
    // Only bots are left, so nobody has to sit through the rest, or sees where it left them.
    if (!watching) while (!rules.over(state)) this.step();
    if (!rules.over(state)) return stage.nextTick;
    const places = rules.results(state, Math.random);
    this.host.show({ kind: "over", places });
    this.host.finish(places);
    return null;
  }

  private step(): HoundEvent[] {
    const { state } = this;
    const input = (seat: Seat): Input => this.inputOf(seat) ?? rules.bot(state, seat, Math.random);
    return rules.step(state, { 0: input(0), 1: input(1), 2: input(2), 3: input(3) }, Math.random);
  }

  /** What a player presses this tick, or null if a bot plays for them. */
  private inputOf(seat: Seat): Input | null {
    if (!this.host.hasPlayer(seat)) return null;
    const controls = this.controls[seat];
    const { waiting, silent } = controls;
    // One per tick. After a silence the hero has already walked those ticks, so the inputs for them count as one with
    // the next. Letting them wait in line instead would leave that player a tick behind for the rest of the round.
    const taken = waiting.splice(0, Math.max(1 + silent, waiting.length - 1));
    const last = taken.at(-1);
    if (last) {
      const { seq, x, y } = last;
      controls.used = seq;
      controls.silent = 0;
      controls.held = { x, y, dash: false, strike: false };
      return { x, y, dash: taken.some((i) => i.dash), strike: taken.some((i) => i.strike) };
    }
    controls.silent++;
    return controls.silent > SILENT_TICKS ? null : controls.held;
  }
}
