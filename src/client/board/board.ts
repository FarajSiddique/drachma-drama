import type { MatchState } from "../../shared/board/match.ts";
import { eventMs, PACE } from "../../shared/board/pace.ts";
import { HEROES, SEATS, type Seat } from "../../shared/heroes.ts";
import type { Playing } from "../match/playback.ts";
import { calm } from "../scene/calm.ts";
import type { Hero } from "../scene/hero.ts";
import { ring } from "../scene/ink.ts";
import { item } from "../scene/math.ts";
import { STYX_LOOK } from "../scene/palette.ts";
import type { Screen, View } from "../scene/screen.ts";
import { Stage } from "../scene/stage.ts";
import type { CameraRig, ViewName } from "./camera.ts";
import { Cast } from "./cast.ts";
import { Director } from "./director.ts";
import type { Covered } from "./fit.ts";
import { Hover } from "./hover.ts";
import { lead, place } from "./places.ts";
import { Portraits } from "./portraits.ts";
import { scenery, theHound } from "./scenery.ts";
import type { SpaceModel } from "./space.ts";
import { Words } from "./words.ts";

/** The fire that hides the change between the board and a minigame's arena, both ways. */
function sweeps({ event }: Playing): boolean {
  return event.kind === "minigameEnded" || (event.kind === "waiting" && event.phase.kind === "minigame");
}
/** The arena opens with the room's first message about the round, which can be late. So can this computer be. */
const SWAP_WAIT = 1500;
/** The very first choice of a match, before anyone has moved. */
const isNew = ({ round, turn, starter, phase, players }: MatchState): boolean =>
  round === 1 && turn === starter && phase.kind === "roll" && players.every((p) => p.at === 0);

/** The Styx board, drawing whatever match it is given and playing what happens to it. */
export class Board implements View {
  readonly stage: Stage;
  readonly screen: Screen;
  private readonly cast: Cast;
  private readonly director: Director;
  private readonly words: Words;
  private readonly hound = theHound();
  private readonly turnRing = ring(0.8, 0.98, "#fff", 1);
  private readonly hover: Hover;
  private readonly portraits: Portraits;
  private onScreen = false;
  private match: MatchState;

  constructor(screen: Screen, parent: HTMLElement, match: MatchState, you: Seat | null) {
    this.screen = screen;
    this.match = match;
    this.stage = new Stage(screen.renderer, { look: STYX_LOOK, center: [0, 0, -1], reach: 27 });
    this.portraits = new Portraits(parent, you);
    // after the portraits, so numbers are drawn over them
    this.words = new Words(parent);
    this.cast = new Cast(match, this.stage.camera, this.words, this.stage);
    this.director = new Director(this.cast);
    this.hover = new Hover(screen.renderer.domElement, match.spaces);
    this.stage.scene.add(...scenery(), this.hound.root, this.turnRing, this.hover.highlight, ...this.cast.objects);
    this.show(match);
    this.camera.drifts = !calm.matches;
    if (isNew(match)) this.camera.arrive();
  }

  get camera(): CameraRig {
    return this.cast.camera;
  }
  /** In seat order. */
  get heroes(): readonly Hero[] {
    return this.cast.heroes;
  }
  get spaces(): readonly SpaceModel[] {
    return this.cast.spaces;
  }

  /** Called with a space number when the pointer moves onto a space or its shrine, and null when it leaves. */
  set onHover(report: (space: number | null) => void) {
    this.hover.onChange = report;
  }

  /**
   * Puts everything where the match says, at once, then plays the event on top of it. Call it again with the match after
   * the event when that lands.
   */
  show(match: MatchState, playing: Playing | null = null): void {
    this.match = match;
    match.spaces.forEach((space, i) => item(this.spaces, i).show(space));
    this.hover.show(match.spaces);
    for (const seat of SEATS) {
      const hero = this.cast.hero(seat);
      const { at, turn } = place(match, seat);
      hero.root.position.set(...at);
      hero.root.rotation.y = turn;
      hero.setShade(match.shades.includes(seat));
    }
    this.portraits.setShades(match.shades);
    this.camera.follow = this.cast.hero(lead(match)).root;
    this.director.play(playing, match);
    // a screen that is skipping to the present has nothing to hide
    if (playing && playing.ms > 0 && sweeps(playing)) {
      const { event, startedAt, ms } = playing;
      // without an arena, nothing takes its place on the way out
      const waits = event.kind === "waiting" || !this.onScreen ? SWAP_WAIT : 0;
      this.screen.sweep({ coversAt: startedAt + ms, half: (PACE.sweep / 2) * (ms / eventMs(event)), waits });
    } else this.screen.stopSweep();
  }

  /** Which view to move to, and how much of the window the interface covers. */
  look(view: ViewName, covered: Covered): void {
    this.camera.view = view;
    this.camera.covered = covered;
  }

  frame(dt: number, time: number): void {
    const { cast, match } = this;
    // before the acts, which may give the winner something better to do
    this.director.frame(dt, time * 1000);
    if (match.phase.kind === "over") cast.pose(lead(match), "cheer", dt);
    cast.frame(dt);
    this.roar(dt, time);
    this.markTurn(time);
    const { camera } = this.stage;
    this.camera.drifts = !calm.matches;
    this.camera.frame(camera, dt, time);
    for (const space of this.spaces) space.face(camera);
    this.hover.frame(camera);
    // page elements would float on top of the fire
    this.portraits.show(this.onScreen && this.camera.framing === "whole" && !this.screen.burning);
    this.portraits.frame(this.heroes, camera, this.camera.size);
    this.words.frame(camera, this.camera.size, this.camera.covered);
  }

  /** It growls to itself, and rears up when an animation asks. */
  private roar(dt: number, time: number): void {
    const { rear } = this.cast;
    const growl = (head: number): number => Math.max(0, Math.sin(time * 0.45 + head * 2.1) * 6 - 5);
    this.hound.update(
      time,
      dt,
      [0, 1, 2].map((head) => ({ open: Math.max(rear, growl(head)) })),
    );
    this.hound.root.rotation.x = rear * -0.24;
  }

  /** A ring under whoever the camera follows. */
  private markTurn(time: number): void {
    const { cast, match, turnRing } = this;
    const seat = SEATS.find((s) => cast.hero(s).root === this.camera.follow);
    turnRing.visible = seat !== undefined && cast.ringed && match.phase.kind !== "over" && !match.shades.includes(seat);
    if (seat === undefined) return;
    const [x, , z] = cast.at(seat);
    const { color } = HEROES[seat];
    turnRing.material.color.set(color).multiplyScalar(1.9);
    turnRing.position.set(x, 0.05, z);
    turnRing.scale.setScalar(1 + Math.sin(time * 5) * 0.07);
  }

  resize(width: number, height: number): void {
    this.camera.size = { width, height };
    this.portraits.resize();
  }

  shown(on: boolean): void {
    this.onScreen = on;
    // the camera did not move while it was away
    this.camera.cut();
    if (on) return;
    this.portraits.show(false);
    this.words.clear();
  }

  dispose(): void {
    this.hover.dispose();
    this.portraits.dispose();
    this.words.dispose();
    this.stage.dispose();
    this.cast.dispose();
  }
}
