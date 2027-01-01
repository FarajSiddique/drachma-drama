import { expect, test } from "vitest";
import type { Action } from "../../src/shared/board/actions.ts";
import { tradingBot } from "../../src/shared/board/bot-trade.ts";
import { botAction } from "../../src/shared/board/bot.ts";
import type { MatchState, TradeSide } from "../../src/shared/board/match.ts";
import { play } from "../../src/shared/board/rules.ts";
import { SEATS, type Seat } from "../../src/shared/heroes.ts";
import { act, dice, money, nothing, owner, setup } from "./setup.ts";

const side = (amount = 0, ...spaces: number[]): TradeSide => ({ spaces, money: amount });
const offer = (to: Seat, give: TradeSide, take: TradeSide): Action => ({ kind: "offer", to, give, take });
const allowed = (match: MatchState, action: Action, seat: Seat = match.turn): boolean =>
  play(match, seat, action, nothing) !== null;

/** Seat 0 holds 13 and 14, and seat 1 holds 16, the last shrine of that side. */
const almost = { 13: 0, 14: 0, 16: 1 } as const;

test("an accepted trade moves shrines and money both ways, and the same player still rolls", () => {
  const match = setup({ owned: { 7: [0, 2], 13: 0, 16: 1 } });
  const asked = act(match, offer(1, side(100, 7), side(30, 16)));
  expect(asked.match).toMatchObject({ turn: 0, phase: { kind: "trade", trade: { from: 0, to: 1 } } });
  const { match: done, events } = act(asked.match, { kind: "accept" }, nothing, 1);
  expect([owner(done, 7), owner(done, 13), owner(done, 16)]).toEqual([
    [1, 2],
    [0, 1],
    [0, 1],
  ]);
  expect(money(done)).toEqual([330, 470, 400, 400]);
  expect(events.filter((e) => e.kind === "paid")).toHaveLength(1);
  expect(done).toMatchObject({ turn: 0, phase: { kind: "roll" } });
});

test("there is one offer a turn, whatever the answer, and another one next turn", () => {
  const first = offer(1, side(50), side(0, 16));
  const declined = act(act(setup({ owned: almost }), first).match, { kind: "decline" }, nothing, 1).match;
  expect(money(declined)).toEqual([400, 400, 400, 400]);
  expect(allowed(declined, first)).toBe(false);
  // 2 and 2 stops on a shrine nobody owns, and leaving it ends the turn
  const next = act(act(declined, { kind: "roll" }, dice(2, 2)).match, { kind: "pass" }).match;
  expect(next.turn).toBe(1);
  expect(allowed(next, offer(0, side(0, 16), side(50)))).toBe(true);
});

test("nobody can trade what they do not have, with a shade, or for nothing at all", () => {
  const match = setup({ owned: almost, shades: [3] });
  const refused = [
    offer(1, side(0, 16), side()),
    offer(1, side(0, 13), side(0, 14)),
    offer(1, side(0, 13, 13), side()),
    offer(1, side(405), side(0, 16)),
    offer(1, side(3), side(0, 16)),
    offer(1, side(), side(405)),
    offer(1, side(), side()),
    offer(3, side(50), side()),
    offer(0, side(50), side()),
  ];
  expect(refused.filter((action) => allowed(match, action))).toEqual([]);
  expect(allowed(match, offer(1, side(400, 13, 14), side()))).toBe(true); // a gift is fine
  const rolled = act(match, { kind: "roll" }, dice(1, 1)).match;
  expect(allowed(rolled, offer(1, side(50), side(0, 16)))).toBe(false);
});

test("the rival can counter once, which replaces the offer", () => {
  const asked = act(setup({ owned: almost }), offer(1, side(50), side(0, 16))).match;
  const counter: Action = { kind: "counter", give: side(0, 16), take: side(300) };
  expect(allowed(asked, counter, 0)).toBe(false);
  expect(allowed(asked, { kind: "accept" }, 0)).toBe(false);
  expect(allowed(asked, { kind: "counter", give: side(0, 13), take: side() }, 1)).toBe(false);
  const countered = act(asked, counter, nothing, 1).match;
  expect(countered).toMatchObject({ turn: 0, phase: { kind: "trade", trade: { from: 1, to: 0 } } });
  expect(allowed(countered, { kind: "counter", give: side(200), take: side(0, 16) }, 0)).toBe(false);
  const done = act(countered, { kind: "accept" }).match;
  expect(money(done)).toEqual([100, 700, 400, 400]);
  expect(owner(done, 16)).toEqual([0, 1]);
});

/** What a bot in seat 1 says to this offer from seat 0. */
function reply(match: MatchState, give: TradeSide, take: TradeSide): Action | null {
  return tradingBot(act(match, offer(1, give, take)).match, nothing, SEATS);
}

test("a bot wants what a set is really worth, names that price, and sticks to it", () => {
  const rich = setup({ round: 5, owned: almost, players: { 0: { money: 2000 } } });
  const answer = reply(rich, side(165), side(0, 16));
  if (answer?.kind !== "counter") throw new Error("Expected a counter");
  const price = answer.take.money;
  // it scores 165, but it would earn its owner far more, and complete a set the bot has to pay for
  expect(price).toBeGreaterThan(600);
  expect(answer).toEqual({ kind: "counter", give: side(0, 16), take: side(price) });
  expect(reply(rich, side(price), side(0, 16))).toEqual({ kind: "accept" });
  expect(reply(rich, side(price - 5), side(0, 16))).toEqual(answer);
  const poor = setup({ round: 5, owned: almost });
  expect(reply(poor, side(165), side(0, 16))).toEqual({ kind: "decline" });
});

test("a bot takes gifts, gives none, and never pays its last money", () => {
  const match = setup({ owned: { 1: 0 }, players: { 1: { money: 100 } } });
  expect(reply(match, side(5), side())).toEqual({ kind: "accept" });
  expect(reply(match, side(), side(5))).toEqual({ kind: "decline" });
  expect(reply(match, side(0, 1), side())).toEqual({ kind: "accept" });
  expect(reply(match, side(0, 1), side(100))).toEqual({ kind: "counter", give: side(70), take: side(0, 1) });
  const broke = setup({ owned: { 1: 0 }, players: { 1: { money: 30 } } });
  expect(reply(broke, side(0, 1), side(30))).toEqual({ kind: "decline" });
});

const richIn = (round: number): MatchState => setup({ round, owned: almost, players: { 0: { money: 2000 } } });

test("a bot offers once in three rounds, for the last shrine of a set, at a price it would take itself", () => {
  const offers = [3, 4, 5, 6].map((round) => tradingBot(richIn(round), nothing, SEATS));
  expect(offers.map((a) => a?.kind)).toEqual(["offer", "roll", "roll", "offer"]);
  const [first] = offers;
  if (first?.kind !== "offer") throw new Error("Expected an offer");
  expect(first).toMatchObject({ to: 1, take: { spaces: [16] } });
  expect(reply(richIn(3), first.give, first.take)).toEqual({ kind: "accept" });
  expect(tradingBot(richIn(3), nothing, [0, 2, 3])).toEqual({ kind: "roll" });
  expect(tradingBot(setup({ round: 3, owned: { 13: 0, 16: 1 } }), nothing, SEATS)).toEqual({ kind: "roll" });
});

test("a bot covering for a player never trades", () => {
  const match = setup({ round: 3, owned: almost, players: { 0: { money: 2000 } } });
  expect(botAction(match, nothing)).toEqual({ kind: "roll" });
  const gift = act(match, offer(1, side(500), side())).match;
  expect(botAction(gift, nothing)).toEqual({ kind: "decline" });
});
