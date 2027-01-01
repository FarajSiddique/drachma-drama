import { afterEach, expect, test } from "vitest";
import { outcome } from "../../src/client/match/trades.ts";
import { mySeat } from "../../src/client/net/room.ts";
import type { Trade } from "../../src/shared/board/match.ts";
import { HEROES, type Seat } from "../../src/shared/heroes.ts";
import { NAMES } from "../../src/shared/names.ts";
import { setup } from "../shared/setup.ts";

const [FIRST, SECOND] = [NAMES.heroes[HEROES[0].id].name, NAMES.heroes[HEROES[1].id].name];
const SET = NAMES.boards.styx.gods[2];

afterEach(() => {
  mySeat.value = null;
});
const shownTo = (seat: Seat, trade: Trade, owned: Record<number, Seat>) => {
  mySeat.value = seat;
  return outcome(setup({ round: 5, owned }), trade);
};

test("both sides see the set a trade completes, every toll it changes, and what they end up worth", () => {
  const owned = { 7: 0, 13: 0, 14: 0, 16: 1, 19: 1 } as const;
  const trade: Trade = { from: 0, to: 1, give: { spaces: [7], money: 300 }, take: { spaces: [16], money: 0 } };
  const mine = shownTo(0, trade, owned);
  expect(mine.sets.map((s) => s.text)).toEqual([`You complete ${SET}, so its tolls rise by 50%`]);
  expect(mine.tolls).toEqual([
    { space: 7, owner: `yours to ${SECOND}'s`, now: 190, after: 190 },
    { space: 13, owner: "yours", now: 265, after: 395 },
    { space: 14, owner: "yours", now: 285, after: 425 },
    { space: 16, owner: `${SECOND}'s to yours`, now: 310, after: 470 },
  ]);
  expect(mine.worths).toEqual([
    { seat: 0, now: 790, after: 555 },
    { seat: 1, now: 745, after: 980 },
  ]);
  const theirs = shownTo(1, trade, owned);
  expect(theirs.sets.map((s) => s.text)).toEqual([`${FIRST} completes ${SET}, so its tolls rise by 50%`]);
  expect(theirs.worths.map((w) => w.seat)).toEqual([1, 0]);
});

const sell = (...spaces: number[]): Trade => ({
  from: 0,
  to: 1,
  give: { spaces, money: 0 },
  take: { spaces: [], money: 100 },
});

test("breaking up a set is shown, and so is passing a whole one on", () => {
  const owned = { 13: 0, 14: 0, 16: 0 } as const;
  expect(shownTo(0, sell(16), owned).sets.map((s) => s.text)).toEqual([
    `You break up ${SET}, so its tolls lose their extra 50%`,
  ]);
  const whole = shownTo(1, sell(13, 14, 16), owned);
  expect(whole.sets.map((s) => s.text)).toEqual([`You take all of ${SET}, and its tolls stay the same`]);
  expect(whole.tolls.every((t) => t.now === t.after)).toBe(true);
});
