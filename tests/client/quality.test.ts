import { expect, test } from "vitest";
import { QualityControl, type Quality } from "../../src/client/scene/quality.ts";

/** Plays 30 seconds of frames and lists each quality it changed to. `cost` is how long a frame takes. */
function play(cost: (quality: Quality, frame: number) => number): Quality[] {
  const control = new QualityControl();
  const changes: Quality[] = [];
  let frame = 0;
  for (let time = 0; time < 30_000; frame++) {
    const ms = cost(control.quality, frame);
    time += ms;
    if (control.frame(ms)) changes.push(control.quality);
  }
  return changes;
}
const FULL = { scale: 1, shadows: true, glow: true };

test("a slow computer loses resolution, then shadows, then glow", () => {
  const changes = play((q) => 25 + q.scale * 30 + (q.shadows ? 10 : 0) + (q.glow ? 5 : 0));
  expect(changes).toEqual([
    { scale: 0.8, shadows: true, glow: true },
    { scale: 0.65, shadows: true, glow: true },
    { scale: 0.65, shadows: false, glow: true },
    { scale: 0.65, shadows: false, glow: false },
  ]);
});

test("it stops as soon as frames are quick enough", () => {
  expect(play((q) => (q.scale === 1 ? 30 : 16))).toEqual([{ scale: 0.8, shadows: true, glow: true }]);
});

test("one long pause in an otherwise smooth game changes nothing", () => {
  expect(play((_, frame) => (frame % 200 === 100 ? 1500 : 16.7))).toEqual([]);
});

test("a browser that only draws 30 frames a second keeps full quality", () => {
  expect(play(() => 33.3).at(-1)).toEqual(FULL);
});
