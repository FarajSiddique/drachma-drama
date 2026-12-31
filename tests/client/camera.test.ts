import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, test } from "vitest";
import { CameraRig } from "../../src/client/board/camera.ts";
import type { Covered } from "../../src/client/board/fit.ts";
import { SPOTS } from "../../src/client/board/styx.ts";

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

test("the close view stays out of the hound at every space", () => {
  const [rig, camera] = [new CameraRig(), new PerspectiveCamera()];
  const inside = SPOTS.flatMap((spot, space) => {
    const hero = new PerspectiveCamera();
    hero.position.set(...spot);
    rig.follow = hero;
    rig.cut();
    rig.frame(camera, 0, 0);
    const { x, y, z } = camera.position;
    return Math.abs(x) < 3 && y < 7 && z > -4.2 && z < 1.8 ? [space] : [];
  });
  expect(inside).toEqual([]);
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
