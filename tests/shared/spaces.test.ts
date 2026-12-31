import { expect, test } from "vitest";
import { createSpaces, netWorth, toll, type Shrine } from "../../src/shared/board/spaces.ts";

const shrines = (spaces: ReturnType<typeof createSpaces>): Shrine[] => spaces.filter((s) => s.kind === "shrine");

test("a board has 24 spaces in the agreed mix", () => {
  const count: Record<string, number> = {};
  for (const s of createSpaces()) count[s.kind] = (count[s.kind] ?? 0) + 1;
  expect(count).toEqual({ gate: 1, shrine: 12, fate: 4, boon: 2, thief: 1, minigame: 4 });
});

test("tolls rise with the round, a temple and a full set", () => {
  const spaces = createSpaces();
  const [first, second, third] = shrines(spaces);
  expect(toll(first!, spaces, 1)).toBe(0);
  first!.owner = 0;
  // 60 x 0.35 x 3 = 63, rounded to the nearest 5
  expect(toll(first!, spaces, 1)).toBe(65);
  // round 6 doubles it: 126
  expect(toll(first!, spaces, 6)).toBe(125);
  first!.level = 2;
  expect(toll(first!, spaces, 1)).toBe(125);
  second!.owner = third!.owner = 0;
  // 126 x 1.5 = 189
  expect(toll(first!, spaces, 1)).toBe(190);
});

test("net worth counts money, shrines and temples", () => {
  const spaces = createSpaces();
  const [first, second] = shrines(spaces);
  first!.owner = second!.owner = 2;
  second!.level = 2;
  expect(netWorth(2, 100, spaces)).toBe(100 + 60 + 140);
  expect(netWorth(1, 100, spaces)).toBe(100);
});
