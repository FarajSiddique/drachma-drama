import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { heartsOf, placeOf } from "../../src/client/ui/hound/standing.ts";
import { eventMs } from "../../src/shared/board/pace.ts";
import { SEATS } from "../../src/shared/heroes.ts";
import type { HoundPlace } from "../../src/shared/minigames/hound/state.ts";
import { houndRules } from "../../src/shared/minigames/hound/rules.ts";

vi.stubGlobal("document", { hidden: false, addEventListener: () => {} });
const { stage } = await import("../../src/client/match/playback.ts");
const { round } = await import("../../src/client/net/room.ts");
const { resultsOpen, told } = await import("../../src/client/ui/hound/told.ts");

/** Seat 1 went out last of the people. The room then played on, and seat 3 beat the other two bots. */
const places: HoundPlace[] = [3, 0, 2, 1].map((seat, i) => ({
  seat: SEATS[seat]!,
  hearts: i === 0 ? 1 : 0,
  seconds: 40 - i,
  tied: false,
}));
const event = { kind: "minigameEnded", id: "hound", ranking: places.map((p) => p.seat) } as const;
const cards = () => SEATS.map((seat) => placeOf(told.value, seat) ?? "♥".repeat(heartsOf(told.value, seat)));

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  stage.value = round.value = null;
  vi.useRealTimers();
});

/** `ms` is how long the end takes on this screen. */
function end(ms: number): void {
  const state = houndRules.create(() => 0.5);
  for (const fighter of state.fighters) fighter.hearts = 2;
  Object.assign(state.fighters[1], { hearts: 0, doing: { kind: "out", at: 900 } });
  const none = [0, 0, 0, 0];
  round.value = { kind: "playing", state, events: [], used: none, silent: none };
  round.value = { kind: "over", places };
  stage.value = { event, startedAt: performance.now(), ms };
}

test.each([
  ["a second", eventMs(event), 1000],
  ["half that while catching up", eventMs(event) / 2, 500],
])("the cards and the cheer keep the end to themselves for %s", (_, ms, hold) => {
  end(ms);
  vi.advanceTimersByTime(hold - 20);
  expect(cards()).toEqual(["♥♥", 4, "♥♥", "♥♥"]);
  expect(resultsOpen.value).toBe(false);
  vi.advanceTimersByTime(40);
  expect(cards()).toEqual([2, 4, 3, 1]);
  expect(resultsOpen.value).toBe(true);
});

test("the next round starts with nothing left from this one", () => {
  end(eventMs(event));
  vi.advanceTimersByTime(2000);
  stage.value = round.value = null;
  expect(cards()).toEqual(SEATS.map(() => "♥♥♥"));
  expect(resultsOpen.value).toBe(false);
});
