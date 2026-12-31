import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, test } from "vitest";
import { aim, RIM } from "../../src/client/hound/view.ts";

const WINDOWS = [
  { width: 960, height: 1000 },
  { width: 1024, height: 768 },
  { width: 1440, height: 810 },
  { width: 1512, height: 860 },
  { width: 2560, height: 1080 },
  { width: 3440, height: 1000 },
];
/** The cards along the top end here, in ems of match.css. */
const CARDS = 5.2;

describe.each(WINDOWS)("the arena in a $width x $height window", ({ width, height }) => {
  test("shows the whole floor, below the player cards", () => {
    const camera = new PerspectiveCamera(36, width / height);
    aim(camera, width / height);
    const em = Math.min(24, Math.max(10, Math.min(width * 0.0116, height * 0.0205)));
    const spots = RIM.map((at) => {
      const p = new Vector3(...at).project(camera);
      return { x: ((p.x + 1) / 2) * width, y: ((1 - p.y) / 2) * height };
    });
    expect(Math.min(...spots.map((s) => s.x))).toBeGreaterThanOrEqual(-0.01);
    expect(Math.max(...spots.map((s) => s.x))).toBeLessThanOrEqual(width + 0.01);
    expect(Math.min(...spots.map((s) => s.y))).toBeGreaterThan(CARDS * em);
    expect(Math.max(...spots.map((s) => s.y))).toBeLessThanOrEqual(height + 0.01);
  });
});
