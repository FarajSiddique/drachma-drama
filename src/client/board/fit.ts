import { PerspectiveCamera, Vector3 } from "three";
import type { V3 } from "../scene/math.ts";

/** How many pixels cards and buttons cover along each edge of the window. */
export interface Covered {
  top: number;
  right: number;
  bottom: number;
  left: number;
}
export interface Size {
  width: number;
  height: number;
}
/** What a camera sees, as slopes: 1 is as far to the side as it is away. */
export interface Bounds {
  left: number;
  right: number;
  bottom: number;
  top: number;
}
/** `x` and `y` slide the picture sideways without turning the camera, as shares of the window. */
export interface Lens {
  fov: number;
  x: number;
  y: number;
}

/** The smallest frame that holds every point from every one of these camera positions. */
export function frameAround(eyes: readonly V3[], look: V3, points: readonly V3[]): Bounds {
  const camera = new PerspectiveCamera();
  const seen = eyes.flatMap((eye) => {
    camera.position.set(...eye);
    camera.lookAt(...look);
    camera.updateMatrixWorld();
    return points.map((p) => {
      const q = new Vector3(...p).applyMatrix4(camera.matrixWorldInverse);
      return { x: q.x / -q.z, y: q.y / -q.z };
    });
  });
  const [xs, ys] = [seen.map((p) => p.x), seen.map((p) => p.y)];
  return { left: Math.min(...xs), right: Math.max(...xs), bottom: Math.min(...ys), top: Math.max(...ys) };
}

/** Below this the interface has left no room, and the board can only be small. */
const LEAST = 120;

/**
 * The lens that puts `bounds` in the middle of the free area, as large as it fits. The camera itself stays where it is,
 * so the board and the fog look the same in every window.
 */
export function fit(bounds: Bounds, { width, height }: Size, covered: Covered): Lens {
  const free = {
    width: Math.max(LEAST, width - covered.left - covered.right),
    height: Math.max(LEAST, height - covered.top - covered.bottom),
  };
  /** Pixels for a slope of 1. */
  const scale = Math.min(free.width / (bounds.right - bounds.left), free.height / (bounds.top - bounds.bottom));
  const middle = { x: covered.left + free.width / 2, y: covered.top + free.height / 2 };
  return {
    fov: (Math.atan(height / 2 / scale) * 360) / Math.PI,
    x: 0.5 - (middle.x - ((bounds.left + bounds.right) / 2) * scale) / width,
    y: 0.5 - (middle.y + ((bounds.bottom + bounds.top) / 2) * scale) / height,
  };
}
