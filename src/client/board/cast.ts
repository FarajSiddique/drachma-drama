import type * as T from "three";
import type { MatchState } from "../../shared/board/match.ts";
import { HEROES, SEATS, type Seat } from "../../shared/heroes.ts";
import { Die } from "../scene/die.ts";
import { Effects } from "../scene/effects.ts";
import { flame } from "../scene/elements.ts";
import { Hero } from "../scene/hero.ts";
import { approach, clamp, item, turnTo, type V3 } from "../scene/math.ts";
import { RIVER_FIRE } from "../scene/palette.ts";
import type { Move } from "../scene/poses.ts";
import { both, CameraRig, type Shot } from "./camera.ts";
import { Coins } from "./coins.ts";
import { place, type Place } from "./places.ts";
import { SpaceKit, SpaceModel } from "./space.ts";
import type { Voice } from "./words.ts";

/** What the whole picture can do. */
export interface Jolts {
  shake(strength: number): void;
  flash(color: string, strength: number): void;
}

const FIRES = 6;
/** Beyond this far from the camera, dice grow so the whole-board view can read them. */
const READABLE = 15;
/** From the middle of one die to the middle of the other, in dice. */
const APART = 1.35;

/** Everything on the board that moves, and how an animation moves it. */
export class Cast {
  /** In seat order. */
  readonly heroes: readonly Hero[] = HEROES.map(({ id }) => new Hero(id));
  readonly spaces: readonly SpaceModel[];
  readonly camera = new CameraRig();
  readonly effects = new Effects();
  readonly coins = new Coins();
  readonly dice = [new Die(), new Die()] as const;
  /** River fire, for someone becoming a shade. */
  readonly fires = Array.from({ length: FIRES }, () => flame(1.5, RIVER_FIRE, 2));
  readonly words: Voice;
  readonly jolts: Jolts;
  /** From 0 to 1: how far the hound has reared up. */
  rear = 0;
  /** Whether a ring marks the hero the camera follows. */
  ringed = true;
  /** Where heroes stand when the animation leaves them alone. */
  stand: (seat: Seat) => Place;
  private readonly kit = new SpaceKit();
  private readonly lens: T.Camera;
  private readonly posed = new Set<Seat>();
  private readonly moved = new Set<Seat>();

  /** `lens` is the camera the picture is taken with. Dice turn to it. */
  constructor(match: MatchState, lens: T.Camera, words: Voice, jolts: Jolts) {
    this.lens = lens;
    this.words = words;
    this.jolts = jolts;
    this.spaces = match.spaces.map((space, i) => new SpaceModel(this.kit, i, space));
    this.stand = (seat) => place(match, seat);
    this.clear();
  }

  /** Everything to put in the scene. */
  get objects(): T.Object3D[] {
    const { heroes, spaces, effects, coins, dice, fires } = this;
    return [...heroes, ...spaces, effects, coins, ...dice].map((x): T.Object3D => x.root).concat(fires);
  }

  hero(seat: Seat): Hero {
    return item(this.heroes, seat);
  }
  /** Where a hero is right now. `up` is above their feet: 2.5 is just over the head. */
  at(seat: Seat, up = 0): V3 {
    const { x, y, z } = this.hero(seat).root.position;
    return [x, y + up, z];
  }

  /** Just over a hero's head, or over the portrait that hangs there in the whole-board view. */
  over(seat: Seat, up = 2.7): V3 {
    return this.at(seat, up + this.lift);
  }
  private get lift(): number {
    return this.camera.framing === "whole" ? 4.2 : 0;
  }

  move(seat: Seat, { at, turn }: Place): void {
    const { root } = this.hero(seat);
    root.position.set(...at);
    root.rotation.y = turn;
    this.moved.add(seat);
  }
  /** Heroes nobody poses stand idle. */
  pose(seat: Seat, move: Move, dt: number, progress = 0): void {
    this.hero(seat).pose(move, dt, progress);
    this.posed.add(seat);
  }

  /** How much larger than life dice must be at this place to be read. */
  private wide(at: V3): number {
    const { x, y, z } = this.lens.position;
    return Math.max(1, Math.hypot(at[0] - x, at[1] - y, at[2] - z) / READABLE);
  }
  /** Frames two places, or nothing special if the close view already shows both. */
  pair(a: V3, b: V3): Shot | null {
    return Math.hypot(a[0] - b[0], a[2] - b[2]) > 6 ? both(a, b) : null;
  }

  /** Holds a die in the air. It tumbles until it has landed, for `shown` from 0 to 1. */
  throwDie(which: 0 | 1, [x, y, z]: V3, pips: number, { turns, shown }: { turns: number; shown: number }): void {
    const die = this.dice[which];
    const size = this.wide([x, y, z]);
    // larger dice need more room between them
    die.root.position.set(x + (which - 0.5) * (size - 1) * APART, y + this.lift + size * 0.5, z);
    if (this.camera.framing === "whole") this.keepIn(die.root.position, which, size);
    die.root.visible = true;
    if (shown > 0) die.show(pips, this.lens);
    else die.tumble(turns);
    die.root.scale.setScalar(size * (1 + Math.sin(Math.min(1, shown * 4) * Math.PI) * 0.5));
  }

  /** Moves a die in from the edge of the picture, leaving room for the other one beside it. */
  private keepIn(at: T.Vector3, which: 0 | 1, size: number): void {
    const { size: picture, covered } = this.camera;
    const middle = at.clone().project(this.lens);
    const across =
      at
        .clone()
        .setX(at.x + size)
        .project(this.lens).x - middle.x;
    const up =
      at
        .clone()
        .setY(at.y + size)
        .project(this.lens).y - middle.y;
    const left = (covered.left / picture.width) * 2 - 1 + across * (0.8 + which * APART);
    const right = 1 - (covered.right / picture.width) * 2 - across * (0.8 + (1 - which) * APART);
    const top = 1 - (covered.top / picture.height) * 2 - up;
    at.x += ((clamp(middle.x, left, right) - middle.x) / across) * size;
    at.y += ((Math.min(middle.y, top) - middle.y) / up) * size;
  }

  /** Puts away everything that belongs to one animation. */
  clear(): void {
    this.camera.shot = null;
    this.coins.hide();
    this.words.label(null);
    this.rear = 0;
    this.ringed = true;
    for (const { root } of this.dice) root.visible = false;
    for (const fire of this.fires) fire.visible = false;
    for (const { building } of this.spaces) building?.scale.setScalar(1);
  }

  /** Call it once everything the animation moves has moved. */
  frame(dt: number): void {
    for (const seat of SEATS) {
      if (!this.posed.has(seat)) this.hero(seat).pose("idle", dt);
      if (this.moved.has(seat)) continue;
      const { at, turn } = this.stand(seat);
      const { root } = this.hero(seat);
      const [share, [x, y, z]] = [approach(14, dt), at];
      root.position.set(
        root.position.x + (x - root.position.x) * share,
        root.position.y + (y - root.position.y) * share,
        root.position.z + (z - root.position.z) * share,
      );
      root.rotation.y = turnTo(root.rotation.y, turn, share);
    }
    this.posed.clear();
    this.moved.clear();
    this.effects.frame(dt);
  }

  dispose(): void {
    this.kit.dispose();
  }
}
