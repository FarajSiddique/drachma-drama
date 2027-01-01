import * as T from "three";
import { approach, clamp, lerp, type V3 } from "../scene/math.ts";
import { fit, frameAround, type Bounds, type Covered, type Lens, type Size } from "./fit.ts";
import { PLOTS, SPOTS } from "./styx.ts";

/** Close on the action, or the whole board. */
export type ViewName = "close" | "whole";
/** A camera position of your own, with either its angle or what has to fit beside the interface. */
export type Shot = { at: V3; look: V3 } & ({ fov: number } | { holds: Bounds });

const WHOLE_AT: V3 = [0, 23, 25];
const WHOLE_LOOK: V3 = [0, 0, -1.6];
/** How far the whole-board camera drifts to each side. */
const DRIFT = 2.2;
/** Every corner the whole-board view must show: spaces with their badges, and temples. */
const EDGES: V3[] = [
  ...SPOTS.flatMap(([x, y, z]): V3[] => [
    [x - 1.5, y, z],
    [x + 1.5, y, z],
    [x, y, z - 1.5],
    [x, y - 0.6, z + 1.6],
  ]),
  ...PLOTS.flatMap(([x, y, z]): V3[] => [
    [x - 1.3, y + 1.9, z],
    [x + 1.3, y + 1.9, z],
    [x, y + 3, z],
  ]),
];
const WHOLE_BOARD = frameAround(
  [-DRIFT, 0, DRIFT].map((x) => [x, WHOLE_AT[1], WHOLE_AT[2]]),
  WHOLE_LOOK,
  EDGES,
);
/** Keeps the board off the edge of the free area, in pixels. */
const MARGIN = 10;

/**
 * From 0 to 1: how much the hound is in the way of the close view. At the back of the board the camera would be inside
 * it, so it comes in front and sees wider instead.
 */
const behindHound = ({ x, z }: T.Vector3): number =>
  T.MathUtils.smoothstep(-z, 5, 8) * (1 - T.MathUtils.smoothstep(Math.abs(x), 5, 8));

/** From 0 to 1: how much the shrine of space 7 hides spaces 8 and 9, which are right behind it. */
const behindShrine = ({ x, z }: T.Vector3): number =>
  T.MathUtils.smoothstep(x, 13, 14.2) *
  T.MathUtils.smoothstep(z, -2.5, 2.5) *
  (1 - T.MathUtils.smoothstep(z, 3.5, 5.5));

/** Room for a hero with a number rising over their head, around each place. */
const around = ([x, y, z]: V3): V3[] => [
  [x - 2.4, y, z],
  [x + 2.4, y, z],
  [x, y - 1, z + 1.8],
  [x, y + 4.2, z],
];
/** Far enough up and back to see both places at once. */
export function both(a: V3, b: V3): Shot {
  const look: V3 = [(a[0] + b[0]) / 2, 1, (a[2] + b[2]) / 2];
  const away = Math.max(14, Math.hypot(a[0] - b[0], a[2] - b[2]) * 1.1);
  const at: V3 = [look[0], look[1] + away * 0.68, look[2] + away * 0.73];
  return { at, look, holds: frameAround([at], look, [...around(a), ...around(b)]) };
}

/** Close on one place, from wherever the scenery leaves a clear view of it. Below 1, `zoom` is closer still. */
export function closeOn(place: V3, zoom = 1): Extract<Shot, { fov: number }> {
  const focus = v(place);
  // look in toward the middle of the board from either end of it
  const side = clamp(-focus.x / 16, -1, 1);
  const near = behindHound(focus);
  // its tail rises on the right, so look past it from outside
  const past = near * T.MathUtils.smoothstep(focus.x, 1.5, 3.2) * 4.2;
  const inside = behindShrine(focus);
  const [x, y, z] = place;
  return {
    at: [x + side * 3.4 + past - inside * 7, y + lerp(5.5, 4.2, near), z + lerp(9.6, 5.2, near) - inside * 8.4],
    // the closer it is, the nearer to the middle of the picture
    look: [x + side * 2.2 * zoom ** 3, y + lerp(1.5, 1, near), z + (inside * 1.5 - 3) * zoom ** 3],
    fov: lerp(36, 56, near) * zoom,
  };
}

const v = (p: V3): T.Vector3 => new T.Vector3(...p);

/** How many times a second the close view makes up most of the distance to its hero. */
const CHASE = 9;
/** Seconds the opening move takes, and how long it holds on the whole board first. */
const ARRIVAL = 2.4;
const HOLD = 0.5;

/** Moves the camera between the two views, or to a shot. It eases there unless told to `cut`. */
export class CameraRig {
  view: ViewName = "close";
  /**
   * Replaces the close view until it is null again, for moments that need their own framing. The whole-board view stays,
   * because the player asked for it.
   */
  shot: Shot | "whole" | null = null;
  /** False for less motion: the whole-board view does not sway, and the camera cuts where it would sweep. */
  drifts = true;
  covered: Covered = { top: 0, right: 0, bottom: 0, left: 0 };
  size: Size = { width: 16, height: 9 };
  /** What the close view follows. */
  follow: T.Object3D | null = null;
  private readonly focus = new T.Vector3();
  private readonly eye = new T.Vector3();
  private readonly look = new T.Vector3();
  private lens: Lens = { fov: 36, x: 0, y: 0 };
  private cutting = true;
  private arriving = 0;
  private pull = CHASE;
  /** What the last picture framed, to notice a change. */
  private last: { framing: Shot | ViewName; follow: T.Object3D | null } | null = null;

  /** What it frames now, or is on its way to. */
  get framing(): Shot | ViewName {
    return this.view === "whole" ? "whole" : (this.shot ?? "close");
  }

  /** Jumps to the current view on the next frame instead of moving there. */
  cut(): void {
    this.cutting = true;
  }

  /** Starts on the whole board and comes down to whoever goes first. */
  arrive(): void {
    this.cutting = true;
    this.arriving = this.drifts ? ARRIVAL : 0;
  }

  frame(camera: T.PerspectiveCamera, dt: number, time: number): void {
    const { framing, follow } = this;
    const changed = framing !== this.last?.framing || follow !== this.last.follow;
    if (follow !== this.last?.follow) this.pull = 1;
    this.last = { framing, follow };
    const now = this.cutting || (changed && !this.drifts);
    this.cutting = false;
    this.arriving = Math.max(0, this.arriving - dt);
    if (follow) this.chase(follow.position, now, dt);
    const { eye, look, lens } = this.aim(this.arriving > ARRIVAL - HOLD ? "whole" : framing, time);
    const share = now ? 1 : approach(this.rate(framing), dt);
    this.eye.lerp(eye, share);
    this.look.lerp(look, share);
    this.lens = {
      fov: lerp(this.lens.fov, lens.fov, share),
      x: lerp(this.lens.x, lens.x, share),
      y: lerp(this.lens.y, lens.y, share),
    };
    camera.position.copy(this.eye);
    camera.lookAt(this.look);
    const { width, height } = this.size;
    camera.fov = this.lens.fov;
    camera.setViewOffset(width, height, this.lens.x * width, this.lens.y * height, width, height);
    camera.updateMatrixWorld();
  }

  /** Slow to set off toward someone new, then quick enough to keep up with a hero hopping four spaces a second. */
  private chase(target: T.Vector3, now: boolean, dt: number): void {
    this.pull = Math.min(CHASE, this.pull + dt * 14);
    const before = this.focus.clone();
    this.focus.lerp(target, now ? 1 : approach(this.pull, dt));
    if (this.framing !== "close" || this.arriving > 0) return;
    // the camera goes along, so the hero never outruns the picture
    const step = this.focus.clone().sub(before);
    this.eye.add(step);
    this.look.add(step);
  }

  /** How fast it closes in. Moments are short, so their framing has to be quick. */
  private rate(framing: Shot | ViewName): number {
    if (framing === "whole" || this.arriving > 0) return 1.7;
    return framing === "close" ? 2.8 : 4;
  }

  private aim(framing: Shot | ViewName, time: number): { eye: T.Vector3; look: T.Vector3; lens: Lens } {
    if (framing === "whole") {
      const eye = v(WHOLE_AT);
      if (this.drifts) eye.x += Math.sin(time * 0.18) * DRIFT;
      return { eye, look: v(WHOLE_LOOK), lens: this.around(WHOLE_BOARD) };
    }
    const shot = framing === "close" ? closeOn(this.focus.toArray()) : framing;
    return {
      eye: v(shot.at),
      look: v(shot.look),
      lens: "fov" in shot ? { fov: shot.fov, x: 0, y: 0 } : this.around(shot.holds),
    };
  }

  private around(bounds: Bounds): Lens {
    const { top, right, bottom, left } = this.covered;
    const covered = { top: top + MARGIN, right: right + MARGIN, bottom: bottom + MARGIN, left: left + MARGIN };
    return fit(bounds, this.size, covered);
  }
}
