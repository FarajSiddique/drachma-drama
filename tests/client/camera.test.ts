import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, test } from "vitest";
import { both, CameraRig, closeOn } from "../../src/client/board/camera.ts";
import type { Covered } from "../../src/client/board/fit.ts";
import { SPOTS } from "../../src/client/board/styx.ts";
import type { V3 } from "../../src/client/scene/math.ts";

const WINDOWS = [
  { width: 1024, height: 640 },
  { width: 1024, height: 768 },
  { width: 1440, height: 810 },
  { width: 2560, height: 1080 },
];
const COVERS: Record<string, Covered> = {
  nothing: { top: 0, right: 0, bottom: 0, left: 0 },
  "players on the left": { top: 70, right: 0, bottom: 90, left: 270 },
  "a card on the right": { top: 60, right: 380, bottom: 0, left: 0 },
};

describe.each(WINDOWS)("the whole board in a $width x $height window", (size) => {
  test.each(Object.entries(COVERS))("fits beside %s, however far the camera has drifted", (_, covered) => {
    const [rig, camera] = [new CameraRig(), new PerspectiveCamera()];
    Object.assign(rig, { view: "whole", size, covered });
    const outside: string[] = [];
    let widest = 0;
    for (let time = 0; time < 36; time += 3) {
      rig.cut();
      rig.frame(camera, 0, time);
      const xs = SPOTS.flatMap(([x, y, z], space) =>
        [-1.4, 1.4].map((side) => {
          const p = new Vector3(x + side, y, z).project(camera);
          const [px, py] = [((p.x + 1) / 2) * size.width, ((1 - p.y) / 2) * size.height];
          const inside =
            px > covered.left &&
            px < size.width - covered.right &&
            py > covered.top &&
            py < size.height - covered.bottom;
          if (!inside) outside.push(`space ${space} at ${px.toFixed()}, ${py.toFixed()}`);
          return px;
        }),
      );
      widest = Math.max(widest, Math.max(...xs) - Math.min(...xs));
    }
    expect(outside).toEqual([]);
    // it uses the room it has, rather than being tiny
    expect(widest).toBeGreaterThan(400);
  });
});

test("the whole-board camera holds still for someone who asked for less motion", () => {
  const [rig, camera] = [new CameraRig(), new PerspectiveCamera()];
  Object.assign(rig, { view: "whole", drifts: false });
  const at = [0, 4, 8].map((time) => {
    rig.cut();
    rig.frame(camera, 0, time);
    return camera.position.x;
  });
  expect(new Set(at).size).toBe(1);
});

/** Where a hero's feet and head are in the window, from 0 to 1. */
const inWindow = (camera: PerspectiveCamera, [x, y, z]: V3): { x: number; y: number }[] =>
  [0, 2.4].map((up) => {
    const p = new Vector3(x, y + up, z).project(camera);
    return { x: (p.x + 1) / 2, y: (1 - p.y) / 2 };
  });

test.each(WINDOWS)("a payment shows both players, wherever they stand, in a $width x $height window", (size) => {
  const covered = COVERS["players on the left"]!;
  const outside: string[] = [];
  for (const [i, a] of SPOTS.entries()) {
    for (const [j, b] of SPOTS.entries()) {
      if (j <= i) continue;
      const [rig, camera] = [new CameraRig(), new PerspectiveCamera(36, size.width / size.height)];
      Object.assign(rig, { size, covered, shot: both(a, b) });
      rig.frame(camera, 0, 0);
      const seen = [a, b].flatMap((at) => inWindow(camera, at));
      const left = covered.left / size.width;
      if (!seen.every(({ x, y }) => x > left && x < 1 && y > 0 && y < 1)) outside.push(`${i} and ${j}`);
    }
  }
  expect(outside).toEqual([]);
});

test("someone who chose the whole board keeps it, even during a duel", () => {
  const [rig, duel, camera] = [new CameraRig(), new CameraRig(), new PerspectiveCamera()];
  const at = [rig, duel].map((r) => {
    r.view = "whole";
    if (r === duel) r.shot = closeOn(SPOTS[4]!, 0.8);
    r.frame(camera, 0, 0);
    return camera.position.toArray();
  });
  expect(at[1]).toEqual(at[0]);
});

test("the camera cuts instead of sweeping for someone who asked for less motion", () => {
  const [rig, camera] = [new CameraRig(), new PerspectiveCamera()];
  rig.drifts = false;
  rig.frame(camera, 0.016, 0);
  const shot = closeOn(SPOTS[12]!, 0.8);
  rig.shot = shot;
  rig.frame(camera, 0.016, 0);
  expect(camera.position.distanceTo(new Vector3(...shot.at))).toBeLessThan(0.001);
});
