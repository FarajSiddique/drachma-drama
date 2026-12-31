import { expect, test } from "vitest";
import { spread } from "../../src/client/board/spread.ts";

test("portraits of heroes on one space sit side by side, in order", () => {
  const crowd = [
    { x: 100, y: 50 },
    { x: 130, y: 60 },
    { x: 110, y: 52 },
    { x: 120, y: 48 },
  ];
  const xs = spread(crowd, 60).map((p) => p.x);
  const [first = 0, last = 0, second = 0, third = 0] = xs;
  for (const gap of [second - first, third - second, last - third]) expect(gap).toBeGreaterThan(55);
});

test("portraits that are already apart stay where they are", () => {
  const apart = [
    { x: 0, y: 0 },
    { x: 200, y: 0 },
    { x: 200, y: 90 },
  ];
  expect(spread(apart, 60)).toEqual(apart);
});
