import * as T from "three";
import { approach, clamp, lerp, type V3 } from "../scene/math.ts";
import { fit, frameAround, type Covered, type Lens, type Size } from "./fit.ts";
import { PLOTS, SPOTS } from "./styx.ts";

/** Close on the action, or the whole board. */
export type ViewName = "close" | "whole";
/** A camera position of your own. */
export interface Shot {
  at: V3;
  look: V3;
  fov: number;
}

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

const v = (p: V3): T.Vector3 => new T.Vector3(...p);

/** Moves the camera between the two views, or to a shot. It always eases there unless told to `cut`. */
export class CameraRig {
  view: ViewName = "close";
  /** Overrides the view until it is null again, for moments that need their own framing. */
  shot: Shot | null = null;
  /** Whether the whole-board camera sways slowly from side to side. */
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

  /** Jumps to the current view on the next frame instead of moving there. */
  cut(): void {
    this.cutting = true;
  }

  frame(camera: T.PerspectiveCamera, dt: number, time: number): void {
    const now = this.cutting;
    this.cutting = false;
    if (this.follow) this.focus.lerp(this.follow.position, now ? 1 : approach(6, dt));
    const { eye, look, lens } = this.aim(time);
    const share = now ? 1 : approach(this.shot || this.view === "close" ? 2.8 : 1.7, dt);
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

  private aim(time: number): { eye: T.Vector3; look: T.Vector3; lens: Lens } {
    if (this.shot) {
      return { eye: v(this.shot.at), look: v(this.shot.look), lens: { fov: this.shot.fov, x: 0, y: 0 } };
    }
    if (this.view === "whole") {
      const eye = v(WHOLE_AT);
      if (this.drifts) eye.x += Math.sin(time * 0.18) * DRIFT;
      const { top, right, bottom, left } = this.covered;
      const covered = { top: top + MARGIN, right: right + MARGIN, bottom: bottom + MARGIN, left: left + MARGIN };
      return { eye, look: v(WHOLE_LOOK), lens: fit(WHOLE_BOARD, this.size, covered) };
    }
    // look in toward the middle of the board from either end of it
    const side = clamp(-this.focus.x / 16, -1, 1);
    const near = behindHound(this.focus);
    // its tail rises on the right, so look past it from outside
    const past = near * T.MathUtils.smoothstep(this.focus.x, 1.5, 3.2) * 4.2;
    const inside = behindShrine(this.focus);
    return {
      eye: this.focus
        .clone()
        .add(v([side * 3.4 + past - inside * 7, lerp(5.5, 4.2, near), lerp(9.6, 5.2, near) - inside * 8.4])),
      look: this.focus.clone().add(v([side * 2.2, lerp(1.5, 1, near), -3 + inside * 1.5])),
      lens: { fov: lerp(36, 56, near), x: 0, y: 0 },
    };
  }
}
