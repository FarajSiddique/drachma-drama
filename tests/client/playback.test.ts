import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { MatchEvent } from "../../src/shared/board/events.ts";
import type { MatchState } from "../../src/shared/board/match.ts";
import { eventMs, PACE, playedMs } from "../../src/shared/board/pace.ts";
import { createMatch, finishMinigame, play } from "../../src/shared/board/rules.ts";
import type { Choice, ServerMessage } from "../../src/shared/protocol.ts";
import { inArena } from "../../src/client/ui/hound/standing.ts";

type Played = Extract<ServerMessage, { type: "played" }>;

const page = { hidden: false, addEventListener: vi.fn<(type: string, run: () => void) => void>() };
vi.stubGlobal("document", page);
const { feed, jumpTo, open, pick, playNext, shown, stage } = await import("../../src/client/match/playback.ts");

/** Seat 0 rolls 1 and 1, stops at the second shrine and claims it. */
const start = createMatch("styx", () => 0);
const rolled = play(start, 0, { kind: "roll" }, () => 0)!;
const claimed = play(rolled.match, 0, { kind: "claim" }, () => 0)!;

function message(match: MatchState, events: MatchEvent[], choice: Choice, step: number, opensIn: number): Played {
  return { type: "played", match, events, choice, step, clock: { opensIn, closesIn: opensIn + PACE.choice } };
}
const rollMs = playedMs({ kind: "roll" }, rolled.events);
const claimMs = playedMs({ kind: "claim" }, claimed.events);
const roll = (opensIn = rollMs): Played =>
  message(rolled.match, rolled.events, { seat: 0, action: { kind: "roll" }, by: "player" }, 1, opensIn);
const claim = (opensIn = claimMs): Played =>
  message(claimed.match, claimed.events, { seat: 0, action: { kind: "claim" }, by: "player" }, 2, opensIn);
const now = () => ({ at: shown.value?.players[0].at, money: shown.value?.players[0].money, open: open.value?.step });

beforeEach(() => {
  vi.useFakeTimers();
  jumpTo(null);
  page.hidden = false;
  jumpTo({ match: start, step: 0, clock: { opensIn: 0, closesIn: PACE.choice } });
});
afterEach(() => vi.useRealTimers());

test("nothing is given away before it has been watched", async () => {
  playNext(roll(), 1);
  expect(now()).toEqual({ at: 0, money: 400, open: undefined });
  await vi.advanceTimersByTimeAsync(eventMs(rolled.events[0]!) - 50);
  expect(feed.value).toEqual([]);
  await vi.advanceTimersByTimeAsync(rollMs - eventMs(rolled.events[0]!));
  expect(feed.value).toHaveLength(1);
  expect(now()).toEqual({ at: 0, money: 400, open: undefined });
  await vi.advanceTimersByTimeAsync(100);
  expect(now()).toEqual({ at: 2, money: 400, open: 1 });

  playNext(claim(), 1);
  await vi.advanceTimersByTimeAsync(PACE.pick - 50);
  expect(pick.value?.action).toEqual({ kind: "claim" });
  expect(now().money).toBe(400);
  await vi.advanceTimersByTimeAsync(claimMs);
  expect(now()).toEqual({ at: 2, money: 330, open: 2 });
});

test("whoever chose does not watch their own pick light up", () => {
  jumpTo({ match: rolled.match, step: 1, clock: { opensIn: 0, closesIn: PACE.choice } });
  playNext(claim(), 0);
  expect(pick.value).toBeNull();
});

test("a player who ran out of time sees what the bot picked for them", () => {
  jumpTo({ match: rolled.match, step: 1, clock: { opensIn: 0, closesIn: PACE.choice } });
  playNext({ ...claim(), choice: { seat: 0, action: { kind: "claim" }, by: "clock" } }, 0);
  expect(pick.value?.action).toEqual({ kind: "claim" });
});

test("time spent waiting to be shown is not added to the clock", async () => {
  const closesAt = performance.now() + rollMs + claimMs + PACE.choice;
  playNext(roll(), 1);
  playNext(claim(rollMs + claimMs), 1);
  await vi.advanceTimersByTimeAsync(rollMs + claimMs);
  expect(open.value).toEqual({ step: 2, closesAt });
});

test("a screen that is a little behind plays at double speed", async () => {
  playNext(roll(rollMs - 1000), 1);
  await vi.advanceTimersByTimeAsync(rollMs / 2 + 10);
  expect(now()).toEqual({ at: 2, money: 400, open: 1 });
});

test("a screen that is far behind, or in a hidden tab, goes straight to the present", async () => {
  playNext(roll(rollMs - 9000), 1);
  playNext(claim(0), 1);
  await vi.advanceTimersByTimeAsync(1);
  expect(now()).toEqual({ at: 2, money: 330, open: 2 });

  jumpTo({ match: start, step: 0, clock: { opensIn: 0, closesIn: PACE.choice } });
  page.hidden = true;
  playNext(roll(), 1);
  await vi.advanceTimersByTimeAsync(1);
  expect(now()).toEqual({ at: 2, money: 400, open: 1 });
});

test("reconnecting part way through drops the rest of the animation", async () => {
  playNext(roll(), 1);
  await vi.advanceTimersByTimeAsync(500);
  jumpTo({ match: claimed.match, step: 2, clock: { opensIn: 0, closesIn: PACE.choice } });
  await vi.advanceTimersByTimeAsync(rollMs);
  expect(now()).toEqual({ at: 2, money: 330, open: 2 });
});

test("the arena stays for its results, and is gone before the prizes land on the board", async () => {
  const before: MatchState = { ...start, phase: { kind: "minigame", id: "hound" } };
  const { match, events } = finishMinigame(before, [2, 0, 3, 1], () => 0)!;
  const over = { kind: "over", places: [] } as const;
  jumpTo({ match: before, step: 1, clock: { opensIn: 0, closesIn: 0 } });
  // the round's last message arrives just before the results
  expect(inArena(over, stage.value)).toBe(true);
  const opensIn = playedMs(null, events);
  playNext({ type: "played", match, events, choice: null, step: 2, clock: { opensIn, closesIn: opensIn } }, 0);
  await vi.advanceTimersByTimeAsync(eventMs(events[0]!) - 50);
  expect(inArena(over, stage.value)).toBe(true);
  await vi.advanceTimersByTimeAsync(100);
  expect(shown.value?.phase.kind).toBe("minigame");
  expect(stage.value?.event.kind).toBe("paid");
  expect(inArena(over, stage.value)).toBe(false);
});
