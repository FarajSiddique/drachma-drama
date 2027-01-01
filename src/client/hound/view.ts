import type { PerspectiveCamera } from "three";
import { HOUND } from "../../shared/minigames/hound/tuning.ts";
import { frameAround } from "../board/fit.ts";
import { TAU, type V3 } from "../scene/math.ts";

const EYE: V3 = [0, 11.6, 19.4];
const LOOK: V3 = [0, 1, -0.6];

const { arena } = HOUND;
/** The edge of the floor, and as far past it as the ring around a hero standing there. */
export const RIM: readonly V3[] = Array.from({ length: 48 }, (_, i) => {
  const angle = (i / 48) * TAU;
  return [Math.sin(angle) * (arena.x + 0.8), 0, arena.middle + Math.cos(angle) * (arena.z + 0.8)];
});
const SEEN = frameAround([EYE], LOOK, RIM);

/**
 * Points the camera. It never moves, and always shows the whole floor, so no window size has an advantage. A narrow
 * window sees it smaller, a wide one sees more scenery beside it.
 */
export function aim(camera: PerspectiveCamera, aspect: number): void {
  camera.position.set(...EYE);
  camera.lookAt(...LOOK);
  camera.fov = (Math.atan(Math.max(-SEEN.bottom, SEEN.right / aspect)) * 360) / Math.PI;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
