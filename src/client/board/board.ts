import type { MatchState } from "../../shared/board/match.ts";
import { HEROES, SEATS, type Seat } from "../../shared/heroes.ts";
import { Hero } from "../scene/hero.ts";
import { Hound } from "../scene/hound.ts";
import { ring } from "../scene/ink.ts";
import { item } from "../scene/math.ts";
import { STYX_LOOK } from "../scene/palette.ts";
import type { Screen, View } from "../scene/screen.ts";
import { Stage } from "../scene/stage.ts";
import { CameraRig, type ViewName } from "./camera.ts";
import type { Covered } from "./fit.ts";
import { Hover } from "./hover.ts";
import { place } from "./places.ts";
import { Portraits } from "./portraits.ts";
import { scenery } from "./scenery.ts";
import { SpaceKit, SpaceModel } from "./space.ts";

/** For players who asked their computer to reduce motion. */
const calm = matchMedia("(prefers-reduced-motion: reduce)");

/** Runs before each picture, in seconds. */
export type Tick = (dt: number, time: number) => void;

/**
 * The Styx board, drawing whatever match it is given. `show` puts everything where the match says, at once. To animate,
 * move things yourself through `onFrame`, `heroes`, `spaces` and `camera`, and call `show` with the new match when the
 * animation lands.
 */
export class Board implements View {
  readonly stage: Stage;
  readonly screen: Screen;
  readonly camera = new CameraRig();
  /** In seat order. */
  readonly heroes: readonly Hero[] = HEROES.map(({ id }) => new Hero(id));
  readonly spaces: readonly SpaceModel[];
  /** Runs before the heroes strike a pose. Heroes it does not pose stand idle. */
  onFrame: Tick = () => {};
  private readonly kit = new SpaceKit();
  private readonly hound = new Hound();
  private readonly turnRing = ring(0.8, 0.98, "#fff", 1);
  private readonly hover: Hover;
  private readonly portraits: Portraits;
  private readonly posed = new Set<Hero>();
  private onScreen = false;

  constructor(screen: Screen, parent: HTMLElement, match: MatchState, you: Seat | null) {
    this.screen = screen;
    this.stage = new Stage(screen.renderer, { look: STYX_LOOK, center: [0, 0, -1], reach: 27 });
    this.spaces = match.spaces.map((space, i) => new SpaceModel(this.kit, i, space));
    this.hover = new Hover(screen.renderer.domElement, match.spaces);
    this.portraits = new Portraits(parent, you);
    this.hound.root.position.set(0, -0.35, -1.6);
    this.hound.root.scale.setScalar(1.02);
    this.stage.scene.add(
      ...scenery(),
      this.hound.root,
      this.turnRing,
      this.hover.highlight,
      ...this.spaces.map((s) => s.root),
      ...this.heroes.map((h) => h.root),
    );
    this.show(match);
  }

  /** Called with a space number when the pointer moves onto a space or its shrine, and null when it leaves. */
  set onHover(report: (space: number | null) => void) {
    this.hover.onChange = report;
  }

  show(match: MatchState): void {
    match.spaces.forEach((space, i) => item(this.spaces, i).show(space));
    this.hover.show(match.spaces);
    for (const seat of SEATS) {
      const hero = item(this.heroes, seat);
      const { at, turn } = place(match, seat);
      hero.root.position.set(...at);
      hero.root.rotation.y = turn;
      hero.setShade(match.shades.includes(seat));
    }
    this.portraits.setShades(match.shades);
    this.camera.follow = item(this.heroes, match.turn).root;
    this.turnRing.material.color.set(HEROES[match.turn].color).multiplyScalar(1.9);
    this.turnRing.visible = match.phase.kind !== "over";
  }

  /** Which view to move to, and how much of the window the interface covers. */
  look(view: ViewName, covered: Covered): void {
    this.camera.view = view;
    this.camera.covered = covered;
  }

  /** Poses a hero for this frame. Call it from `onFrame`. */
  pose(seat: Seat, ...pose: Parameters<Hero["pose"]>): void {
    const hero = item(this.heroes, seat);
    hero.pose(...pose);
    this.posed.add(hero);
  }

  frame(dt: number, time: number): void {
    this.posed.clear();
    this.onFrame(dt, time);
    for (const hero of this.heroes) if (!this.posed.has(hero)) hero.pose("idle", dt);
    const roar = (head: number): number => Math.max(0, Math.sin(time * 0.45 + head * 2.1) * 6 - 5);
    this.hound.update(
      time,
      dt,
      [0, 1, 2].map((head) => ({ open: roar(head) })),
    );
    if (this.camera.follow) {
      const { x, z } = this.camera.follow.position;
      this.turnRing.position.set(x, 0.05, z);
      this.turnRing.scale.setScalar(1 + Math.sin(time * 5) * 0.07);
    }
    const { camera } = this.stage;
    this.camera.drifts = !calm.matches;
    this.camera.frame(camera, dt, time);
    for (const space of this.spaces) space.face(camera);
    this.hover.frame(camera);
    this.portraits.show(this.onScreen && this.camera.view === "whole" && !this.camera.shot);
    this.portraits.frame(this.heroes, camera, this.camera.size);
  }

  resize(width: number, height: number): void {
    this.camera.size = { width, height };
  }

  shown(on: boolean): void {
    this.onScreen = on;
    if (!on) this.portraits.show(false);
  }

  dispose(): void {
    this.hover.dispose();
    this.portraits.dispose();
    this.stage.dispose();
    this.kit.dispose();
  }
}
