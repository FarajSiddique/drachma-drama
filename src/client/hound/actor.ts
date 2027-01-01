import * as T from "three";
import { HEROES, type Seat } from "../../shared/heroes.ts";
import { isOut, isStanding } from "../../shared/minigames/hound/state.ts";
import { HOUND } from "../../shared/minigames/hound/tuning.ts";
import { TICK_RATE, ticks } from "../../shared/minigames/minigame.ts";
import { calm } from "../scene/calm.ts";
import type { Effects } from "../scene/effects.ts";
import { Hero } from "../scene/hero.ts";
import { ring } from "../scene/ink.ts";
import { approach, clamp } from "../scene/math.ts";
import { DashRing } from "./feet.ts";
import type { DrawnHero } from "./session.ts";
import { Swoosh } from "./swoosh.ts";

/** Units a second, when falling into the river. */
const FALL_SPEED = 9;
/** A correction can move a dash or a strike by a tick or two. That is still the same one. */
const SAME = 4;

/** One hero in the arena: what they do, and the ring and trails around them. */
export class Actor {
  readonly root = new T.Group();
  private readonly hero: Hero;
  private readonly color: string;
  private readonly swoosh: Swoosh;
  /** Null for rivals, who have a plain ring. */
  private readonly dashRing: DashRing | null;
  private readonly feet: T.Object3D;
  private struckAt = -Infinity;
  private dashedUntil = -Infinity;
  private falling = false;

  constructor(seat: Seat, isMine: boolean) {
    const { id, color } = HEROES[seat];
    this.color = color;
    this.hero = new Hero(id);
    this.swoosh = new Swoosh(color);
    this.dashRing = isMine ? new DashRing(color) : null;
    this.feet = this.dashRing?.root ?? ring(0.62, 0.74, color, 1.3);
    this.root.add(this.hero.root, this.swoosh.root, this.feet);
  }

  /** Forgets the last round. */
  reset(turn: number): void {
    this.struckAt = this.dashedUntil = -Infinity;
    this.falling = false;
    this.hero.root.rotation.y = turn;
  }

  frame(drawn: DrawnHero, { dt, time, cheers }: { dt: number; time: number; cheers: boolean }, effects: Effects): void {
    const { x, z, fighter, tick } = drawn;
    const { doing } = fighter;
    this.act(drawn, effects);
    this.swoosh.frame(dt);

    const { root } = this.hero;
    const fallen = doing.kind === "fall" ? (tick - doing.until) / TICK_RATE + HOUND.fall.time : 0;
    root.position.set(x, -Math.max(0, fallen) * FALL_SPEED, z);
    const blinks = isStanding(fighter) && fighter.safeUntil > tick && doing.kind !== "stun" && !calm.matches;
    root.visible = !isOut(fighter) && !(blinks && Math.sin(time * 40) > 0.5);
    const turn = fighter.face - root.rotation.y;
    root.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * approach(18, dt);
    this.pose(drawn, dt, cheers);

    this.feet.visible = isStanding(fighter);
    if (this.dashRing) this.dashRing.frame(drawn, time);
    else this.feet.position.set(x, 0.05, z);
  }

  private pose({ fighter, tick }: DrawnHero, dt: number, cheers: boolean): void {
    const { doing, vx, vz } = fighter;
    // the round stopped wherever it was, so the winner can be halfway through a swing
    if (cheers && doing.kind !== "fall") this.hero.pose("cheer", dt);
    else if (doing.kind === "stun" || doing.kind === "fall") this.hero.pose("stun", dt);
    else if (doing.kind === "dash") this.hero.pose("dash", dt);
    else if (doing.kind === "strike") {
      this.hero.pose("strike", dt, clamp(1 - (doing.until - tick) / ticks(HOUND.strike.time)));
    } else this.hero.pose(Math.hypot(vx, vz) > 0.8 ? "run" : "idle", dt);
  }

  /** Trails and splashes, once for each dash, strike and fall. */
  private act(drawn: DrawnHero, effects: Effects): void {
    const { x, z, tick, fighter } = drawn;
    const { doing } = fighter;
    if (doing.kind === "dash" && doing.until > this.dashedUntil + SAME) {
      this.dashedUntil = doing.until;
      this.swoosh.dash(drawn);
      effects.burst([x, 0.5, z], this.color, { count: 9, speed: 3, up: 2 });
    }
    if (doing.kind === "strike" && tick >= doing.landsAt && doing.landsAt > this.struckAt + SAME) {
      this.struckAt = doing.landsAt;
      this.swoosh.strike(drawn);
    }
    if (doing.kind === "fall" && !this.falling && doing.until - tick < 3) {
      this.falling = true;
      effects.burst([x, -1.6, z], "#ff7a3c", { count: 30, speed: 4, up: 9 });
    } else if (doing.kind !== "fall") this.falling = false;
  }
}
