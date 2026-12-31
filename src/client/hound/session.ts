import { SEATS, type Seat } from "../../shared/heroes.ts";
import {
  isOut,
  type Attack,
  type Fighter,
  type HoundEvent,
  type HoundState,
  type Spot,
} from "../../shared/minigames/hound/state.ts";
import { TICK_RATE, type Input } from "../../shared/minigames/minigame.ts";
import type { RoundView } from "../../shared/protocol.ts";
import { approach, clamp } from "../scene/math.ts";
import { OwnHero } from "./own.ts";
import { halted, Rivals } from "./rivals.ts";

const TICK_MS = 1000 / TICK_RATE;
/** After this long without an update a bot has taken over, so this screen stops guessing. */
const LOST_MS = 1000;
/** Do not replay a long pause of this computer. */
const LONGEST_PAUSE_MS = 250;
/** More ticks than this at once means the room played the rest of the round by itself, with only bots left. */
const LEAP = 10;
/** Hits older than this are not shown, for example after coming back to the tab. */
const STALE_MS = 500;

export interface DrawnHero extends Spot {
  seat: Seat;
  fighter: Fighter;
  /** The time on this hero's clock. Everything in `fighter` that is a tick is compared with it. */
  tick: number;
}
export interface Picture {
  heroes: readonly DrawnHero[];
  /** The time to draw attacks at, in ticks. */
  tick: number;
  attacks: readonly Attack[];
  /** Since the last picture. */
  events: readonly HoundEvent[];
  winner: Seat | null;
}
type Send = (input: Input & { seq: number }) => boolean;

const IDLE: Input = { x: 0, y: 0, dash: false, strike: false };

/** One minigame as this screen plays it: turns what the room sends into something to draw at any moment. */
export class Session {
  private readonly me: Seat;
  private readonly rivals = new Rivals();
  private own: OwnHero | null = null;
  private latest: HoundState | null = null;
  private events: { event: HoundEvent; tick: number; heardAt: number }[] = [];
  private heardAt = 0;
  private playing = false;
  private nextTickAt = 0;
  private clock = 0;
  private winner: Seat | null = null;

  constructor(me: Seat) {
    this.me = me;
  }

  receive(view: RoundView, now: number): void {
    if (view.kind === "over") {
      this.playing = false;
      this.rivals.ended = true;
      this.winner = view.places[0]?.seat ?? null;
      return;
    }
    const { state, events } =
      view.kind === "playing" ? withoutLeap(view, this.latest) : { state: view.state, events: [] };
    this.rivals.add(state, view.kind === "playing" ? now : null);
    this.own ??= new OwnHero(this.me, state);
    if (view.kind === "playing") {
      if (!this.playing) this.nextTickAt = now;
      this.playing = true;
      this.own.receive(state, view.used[this.me] ?? 0, view.silent[this.me] ?? 0);
    }
    this.latest = state;
    this.heardAt = now;
    this.events.push(...events.map((event) => ({ event, tick: state.tick, heardAt: now })));
  }

  /** True once updates have stopped for so long that a bot is playing. */
  isLost(now: number): boolean {
    return this.playing && now - this.heardAt > LOST_MS;
  }

  /** Plays and sends every tick that is due. `read` says what is pressed. */
  advance(now: number, read: () => Input, send: Send): void {
    const { own } = this;
    if (!own || !this.playing || this.isLost(now)) {
      // forgets anything pressed before the start
      read();
      this.nextTickAt = now;
      return;
    }
    if (now - this.nextTickAt > LONGEST_PAUSE_MS) this.nextTickAt = now;
    for (; this.nextTickAt <= now; this.nextTickAt += TICK_MS) {
      const input = read();
      send({ seq: own.press(input), ...input });
    }
    own.share = clamp(1 - (this.nextTickAt - now) / TICK_MS);
  }

  /** Lets go of everything, for a tab that is about to be hidden. The room would keep the hero walking otherwise. */
  rest(send: Send): void {
    if (this.own && this.playing) send({ seq: this.own.press(IDLE), ...IDLE });
  }

  /** `dt` is in seconds since the last picture. Null until there is anything to draw. */
  picture(now: number, dt: number): Picture | null {
    const { own, latest } = this;
    if (!own || !latest) return null;
    const past = this.rivals.tick(now);
    this.moveClock(own, past, dt);
    return {
      heroes: SEATS.map((seat) => {
        if (seat === this.me) {
          // hearts, and losing the last one, only ever come from the server, so a hero never disappears and comes back
          const { hearts, doing } = latest.fighters[seat];
          const mine = this.isLost(now) ? halted(own.fighter) : own.fighter;
          const fighter = { ...mine, hearts, ...(isOut(mine) && { doing }) };
          return { seat, fighter, tick: own.tick, ...own.at(dt) };
        }
        const { fighter, spot } = this.rivals.at(seat, now, dt);
        return { seat, fighter, tick: past, ...spot };
      }),
      tick: this.clock,
      attacks: latest.attacks,
      events: this.due(now, past),
      winner: this.winner,
    };
  }

  /** Fire runs on this hero's clock while they play, and on everyone else's once there is only watching left. */
  private moveClock(own: OwnHero, past: number, dt: number): void {
    if (!this.playing && this.winner === null) return;
    const watching = !this.playing || (this.latest !== null && isOut(this.latest.fighters[this.me]));
    const target = watching ? past : own.tick;
    this.clock += dt * TICK_RATE;
    this.clock += (target - this.clock) * (Math.abs(target - this.clock) > LEAP ? 1 : approach(watching ? 3 : 12, dt));
  }

  /** Hits on or by this player show at once. Others wait until their heroes get there. */
  private due(now: number, past: number): HoundEvent[] {
    const isMine = (e: HoundEvent): boolean => e.seat === this.me || (e.kind === "shoved" && e.by.includes(this.me));
    const ready = this.events.filter(({ event, tick }) => isMine(event) || tick <= past);
    this.events = this.events.filter((e) => !ready.includes(e));
    return ready.filter((e) => now - e.heardAt < STALE_MS).map((e) => e.event);
  }
}

/**
 * When the last person goes out, the room plays the rest at once. It sends how that ended, with the events up to when
 * they went out. Showing the end would make the bots jump about, so the picture stops at that moment.
 */
function withoutLeap(
  { state, events }: Extract<RoundView, { kind: "playing" }>,
  before: HoundState | null,
): { state: HoundState; events: readonly HoundEvent[] } {
  if (!before || state.tick - before.tick <= LEAP) return { state, events };
  const held = structuredClone(before);
  held.tick++;
  for (const { kind, seat } of events) {
    if (kind === "out") Object.assign(held.fighters[seat], { hearts: 0, doing: { kind: "out", at: held.tick } });
  }
  return { state: held, events };
}
