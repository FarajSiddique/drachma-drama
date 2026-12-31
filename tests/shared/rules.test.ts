import { expect, test } from "vitest";
import type { Action } from "../../src/shared/board/actions.ts";
import { botAction } from "../../src/shared/board/bot.ts";
import type { Random } from "../../src/shared/board/chance.ts";
import { applyEvent, type MatchEvent } from "../../src/shared/board/events.ts";
import { FATE_IDS, worth, type FateId, type MatchState, type Player } from "../../src/shared/board/match.ts";
import { createMatch, finishMinigame, play, type Played } from "../../src/shared/board/rules.ts";
import { SEATS, type Seat } from "../../src/shared/heroes.ts";
import { playBots, seeded } from "./play.ts";

/** Gives these numbers in order, and fails the test if the rules ask for more. */
function script(...values: number[]): Random {
  const left = [...values];
  return () => {
    const next = left.shift();
    if (next === undefined) throw new Error("The rules asked for more randomness than expected");
    return next;
  };
}
const face = (n: number): number => (n - 0.5) / 6;
const dice = (...faces: number[]): Random => script(...faces.map(face));
const nothing = script();

interface Setup extends Partial<Omit<MatchState, "players" | "spaces">> {
  players?: Partial<Record<Seat, Partial<Player>>>;
  /** Space number to owner, and level if it is a temple. */
  owned?: Record<number, Seat | [Seat, 2]>;
}
/** Seat 0 starts and is about to roll. Everyone has 400. */
function setup({ players = {}, owned = {}, ...rest }: Setup = {}): MatchState {
  const match = createMatch("styx", script(0));
  const player = (s: Seat): Player => ({ ...match.players[s], ...players[s] });
  const spaces = match.spaces.map((space, i) => {
    const by = owned[i];
    if (space.kind !== "shrine" || by === undefined) return space;
    return Array.isArray(by) ? { ...space, owner: by[0], level: by[1] } : { ...space, owner: by };
  });
  return { ...match, ...rest, players: [player(0), player(1), player(2), player(3)], spaces };
}

function act(match: MatchState, action: Action, random: Random = nothing, seat: Seat = match.turn): Played {
  const played = play(match, seat, action, random);
  if (!played) throw new Error(`Refused ${JSON.stringify(action)}`);
  return played;
}
const roll = (match: MatchState, ...faces: number[]): Played => act(match, { kind: "roll" }, dice(...faces));
/** Rolls 1 and 2 from the gate, onto the Fates, and draws this card. */
const draw = (match: MatchState, card: FateId, ...more: number[]): Played =>
  act(match, { kind: "roll" }, script(face(1), face(2), (FATE_IDS.indexOf(card) + 0.5) / FATE_IDS.length, ...more));

const money = (match: MatchState): number[] => match.players.map((p) => p.money);
const owner = (match: MatchState, space: number): [Seat | null, 1 | 2] | undefined => {
  const s = match.spaces[space];
  return s?.kind === "shrine" ? [s.owner, s.level] : undefined;
};
function overTheSocket(events: MatchEvent[]): MatchEvent[] {
  const text = JSON.stringify(events);
  return JSON.parse(text) as MatchEvent[];
}
const kinds = (events: MatchEvent[]): string[] => events.map((e) => e.kind);

test("bots finish every match by the rules, and the events alone rebuild it on another screen", () => {
  for (let seed = 0; seed < 300; seed++) {
    const { start, end, steps } = playBots(seeded(seed));
    let screen = start;
    for (const events of steps) {
      expect(kinds(events).indexOf("waiting")).toBe(events.length - 1);
      for (const e of overTheSocket(events)) {
        screen = applyEvent(screen, e);
        expect(Math.min(...money(screen))).toBeGreaterThanOrEqual(0);
      }
    }
    expect(screen).toEqual(end);
    expect(end.round).toBeLessThanOrEqual(10);
    expect(end.phase.kind === "over" && end.phase.standings.toSorted((a, b) => a - b)).toEqual([...SEATS]);
  }
});

test("the start moves along one seat each round, whoever began", () => {
  const order: string[] = [];
  let match = setup({ starter: 2, turn: 2 });
  while (match.round < 4) {
    order.push(`${match.round}:${match.turn}`);
    // Two spaces before the gate, which asks for no choice.
    match = roll(setup({ ...match, players: { [match.turn]: { at: 22 } } }), 1, 1).match;
  }
  expect(order.join(" ")).toBe("1:2 1:3 1:0 1:1 2:3 2:0 2:1 2:2 3:0 3:1 3:2 3:3");
});

test("reaching the gate pays, whether you stop there or walk past", () => {
  expect(money(roll(setup({ players: { 0: { at: 22 } } }), 1, 1).match)).toEqual([450, 400, 400, 400]);
  const past = roll(setup({ players: { 0: { at: 22 } } }), 1, 2);
  expect(money(past.match)[0]).toBe(450);
  expect(past.match.phase).toEqual({ kind: "buy", space: 1 });
});

test("a shrine can be claimed, left, or not offered at all when it costs too much", () => {
  const offer = roll(setup(), 1, 1).match;
  const claimed = act(offer, { kind: "claim" }).match;
  expect(money(claimed)[0]).toBe(330);
  expect(owner(claimed, 2)).toEqual([0, 1]);
  expect(claimed.turn).toBe(1);
  expect(owner(act(offer, { kind: "pass" }).match, 2)).toEqual([null, 1]);
  expect(roll(setup({ players: { 0: { money: 69 } } }), 1, 1).match.turn).toBe(1);
});

test("landing on your own shrine offers a temple once", () => {
  const offer = roll(setup({ owned: { 2: 0 } }), 1, 1).match;
  expect(offer.phase).toEqual({ kind: "raise", space: 2 });
  const raised = act(offer, { kind: "raise" }).match;
  // 70 x 0.8 = 56, rounded to 55
  expect(money(raised)[0]).toBe(345);
  expect(owner(raised, 2)).toEqual([0, 2]);
  expect(roll(setup({ owned: { 2: [0, 2] } }), 1, 1).match.turn).toBe(1);
});

test("a toll goes to the owner", () => {
  const card = roll(setup({ owned: { 2: 3 } }), 1, 1).match;
  expect(card.phase).toEqual({ kind: "toll", space: 2, owner: 3, amount: 75 });
  expect(money(act(card, { kind: "pay" }).match)).toEqual([325, 400, 400, 475]);
});

test("a duel is double or nothing, and ties are rolled again", () => {
  const card = roll(setup({ owned: { 2: 3 } }), 1, 1).match;
  const won = act(card, { kind: "duel" }, dice(4, 4, 5, 2));
  expect(money(won.match)).toEqual([400, 400, 400, 400]);
  expect(won.events).toContainEqual({
    kind: "duel",
    challenger: 0,
    owner: 3,
    rolls: [
      [4, 4],
      [5, 2],
    ],
    bonus: [0, 0],
    winner: 0,
  });
  expect(money(act(card, { kind: "duel" }, dice(2, 5)).match)).toEqual([250, 400, 400, 550]);
});

test("wrath helps either side of a duel, then it is gone", () => {
  const card = roll(setup({ owned: { 2: 3 }, players: { 3: { boons: ["wrath"] } } }), 1, 1).match;
  const { match } = act(card, { kind: "duel" }, dice(4, 3));
  expect(money(match)[3]).toBe(550);
  expect(match.players[3].boons).toEqual([]);
});

test("a ward cancels a toll only when its holder chooses to use it", () => {
  const without = roll(setup({ owned: { 2: 3 } }), 1, 1).match;
  expect(play(without, 0, { kind: "ward" }, nothing)).toBeNull();
  const card = roll(setup({ owned: { 2: 3 }, players: { 0: { boons: ["ward"] } } }), 1, 1).match;
  const used = act(card, { kind: "ward" }).match;
  expect(money(used)).toEqual([400, 400, 400, 400]);
  expect(used.players[0].boons).toEqual([]);
  expect(act(card, { kind: "pay" }).match.players[0].boons).toEqual(["ward"]);
});

test("a debt takes money first, then shrines the debtor picks, with no change", () => {
  // Owes 75 with 5 in hand, so 70 is left to cover.
  const poor = setup({ owned: { 2: 3, 1: 0, 7: 0, 22: [0, 2] }, players: { 0: { money: 5 } } });
  const debt = act(roll(poor, 1, 1).match, { kind: "pay" }).match;
  expect(debt.phase).toEqual({ kind: "debt", creditor: 3, amount: 70 });
  const hand = (...spaces: number[]): Played | null => play(debt, 0, { kind: "handOver", spaces }, nothing);
  expect(hand(1)).toBeNull(); // 60 is not enough
  expect(hand(1, 7)).toBeNull(); // 100 was enough alone
  expect(hand(7, 7)).toBeNull();
  expect(hand(2)).toBeNull(); // not theirs
  const paid = hand(7)?.match;
  expect(paid && money(paid)).toEqual([0, 400, 400, 405]);
  expect(paid && owner(paid, 7)).toEqual([3, 1]);
  const temple = hand(22)?.match;
  expect(temple && owner(temple, 22)).toEqual([3, 2]);
});

test("a player whose last shrine covers the debt stays in with nothing", () => {
  const poor = setup({ owned: { 2: 3, 7: 0 }, players: { 0: { money: 5 } } });
  const { match } = act(roll(poor, 1, 1).match, { kind: "pay" });
  expect(match.shades).toEqual([]);
  expect(worth(match, 0)).toBe(0);
  expect(match.turn).toBe(1);
});

test("a player who still owes after giving everything is out, and the creditor keeps it all", () => {
  const poor = setup({ owned: { 2: 3, 1: 0 }, players: { 0: { money: 5, boons: ["wrath"] } } });
  // Owes 75, and 5 plus a shrine worth 60 is not enough.
  const { match, events } = act(roll(poor, 1, 1).match, { kind: "pay" });
  expect(match.shades).toEqual([0]);
  expect(owner(match, 1)).toEqual([3, 1]);
  expect(events).toContainEqual({ kind: "eliminated", seat: 0, by: 3 });
  expect(match.turn).toBe(1);
});

test("shrines lost to the bank are unclaimed again, without their temples", () => {
  const { match } = draw(setup({ owned: { 7: [0, 2] }, players: { 0: { money: 10 } } }), "lose");
  expect(owner(match, 7)).toEqual([null, 1]);
  expect(match.shades).toEqual([]);
  expect(draw(setup({ players: { 0: { money: 10 } } }), "lose").match.shades).toEqual([0]);
});

test("the thief takes what a rival has and no more", () => {
  const poor = setup({ players: { 0: { at: 5 }, 1: { money: 20 }, 2: { money: 0 } }, owned: { 1: 1 } });
  const card = roll(poor, 3, 4).match;
  expect(card.phase).toEqual({ kind: "rob" });
  expect(play(card, 0, { kind: "rob", seat: 2 }, nothing)).toBeNull();
  const robbed = act(card, { kind: "rob", seat: 1 }).match;
  expect(money(robbed)).toEqual([420, 0, 0, 400]);
  expect(owner(robbed, 1)).toEqual([1, 1]);
  expect(money(act(card, { kind: "rob", seat: 3 }).match)).toEqual([460, 20, 0, 340]);
  // One target is no choice, so it happens at once.
  const alone = setup({ players: { 0: { at: 5 }, 1: { money: 0 }, 2: { money: 0 } } });
  expect(money(roll(alone, 3, 4).match)).toEqual([460, 0, 0, 340]);
});

test("fates give, collect from rivals, swap places and carry you on", () => {
  expect(money(draw(setup(), "gain").match)[0]).toBe(470);
  expect(money(draw(setup({ players: { 2: { money: 10 } } }), "tithe").match)).toEqual([460, 375, 0, 375]);

  // The rival stands on a shrine owned by seat 3, and nothing is owed for being put there.
  const swapped = draw(setup({ players: { 1: { at: 22 } }, owned: { 22: 3 } }), "swap", 0).match;
  expect(swapped.players.map((p) => p.at)).toEqual([22, 3, 0, 0]);
  expect(money(swapped)).toEqual([400, 400, 400, 400]);

  const carried = draw(setup(), "carry", 0).match;
  expect(carried.players[0].at).toBe(5);
  expect(carried.phase).toEqual({ kind: "boon", offer: ["swift", "wrath", "ward"] });
});

test("a boon you hold is not offered again", () => {
  const offered = roll(setup({ players: { 0: { at: 0, boons: ["ward"] } } }), 2, 3).match;
  expect(offered.phase).toEqual({ kind: "boon", offer: ["gold", "swift", "wrath"] });
  expect(play(offered, 0, { kind: "boon", boon: "ward" }, nothing)).toBeNull();
  expect(money(act(offered, { kind: "boon", boon: "gold" }).match)[0]).toBe(490);
  const { match } = act(offered, { kind: "boon", boon: "swift" });
  expect(match.players[0].boons).toEqual(["ward", "swift"]);
});

test("swift adds to the next roll only", () => {
  const { match, events } = roll(setup({ players: { 0: { boons: ["swift"] } } }), 2, 2);
  expect(events).toContainEqual({ kind: "rolled", seat: 0, dice: [2, 2], bonus: 3 });
  expect(match.players[0]).toMatchObject({ at: 7, boons: [] });
});

test("a minigame pays by place, and a shade's lower prizes are lost", () => {
  const started = act(setup({ shades: [2] }), { kind: "roll" }, script(face(3), face(3), 0)).match;
  expect(started.phase).toEqual({ kind: "minigame", id: "hound" });
  expect(play(started, 0, { kind: "pass" }, nothing)).toBeNull();
  const ended = finishMinigame(started, [3, 2, 0, 1], nothing);
  expect(ended && money(ended.match)).toEqual([425, 400, 400, 500]);
  expect(ended?.match.turn).toBe(1);
  // the board shows the prizes in this order, so the winner's has to come last
  expect(ended?.events.flatMap((e) => (e.kind === "paid" ? [e.to] : []))).toEqual([0, 3]);
});

test("a shade who wins a minigame picks a living rival for the prize", () => {
  const started = act(setup({ shades: [2] }), { kind: "roll" }, script(face(3), face(3), 0)).match;
  const won = finishMinigame(started, [2, 0, 1, 3], nothing)?.match ?? started;
  expect(won.phase).toEqual({ kind: "gift", shade: 2, amount: 100 });
  expect(play(won, 0, { kind: "gift", seat: 0 }, nothing)).toBeNull();
  expect(play(won, 2, { kind: "gift", seat: 2 }, nothing)).toBeNull();
  expect(money(act(won, { kind: "gift", seat: 1 }, nothing, 2).match)).toEqual([450, 525, 400, 400]);
});

test("the match ends as soon as one player is left", () => {
  const last = setup({ shades: [3, 1], owned: { 2: 2 }, players: { 0: { money: 5 } } });
  const { match } = act(roll(last, 1, 1).match, { kind: "pay" }, script(0));
  expect(match.phase).toEqual({ kind: "over", standings: [2, 0, 1, 3], by: "elimination" });
});

test("after round 10 the richest wins, counting property, and a tie is settled at random", () => {
  // Seat 3 started round 1, so it goes last in round 10.
  const match = setup({
    round: 10,
    starter: 3,
    turn: 3,
    players: { 0: { money: 390 }, 1: { money: 450 }, 3: { at: 22 } },
    owned: { 1: 0 },
  });
  const end = (...order: number[]): MatchState["phase"] =>
    act(match, { kind: "roll" }, script(face(1), face(1), ...order)).match.phase;
  // Seats 0, 1 and 3 all finish on 450.
  expect(end(0.1, 0.2, 0.3, 0.4)).toEqual({ kind: "over", standings: [0, 1, 3, 2], by: "rounds" });
  expect(end(0.4, 0.3, 0.2, 0.1)).toEqual({ kind: "over", standings: [3, 1, 0, 2], by: "rounds" });
});

test("only the player whose turn it is can act", () => {
  expect(play(setup(), 1, { kind: "roll" }, nothing)).toBeNull();
  expect(play(setup(), 0, { kind: "claim" }, nothing)).toBeNull();
});

test("bots spend a ward on a big toll, rob the leader, help the poorest and give up the least", () => {
  const toll = roll(setup({ owned: { 22: 3 }, players: { 0: { at: 20, boons: ["ward"] } } }), 1, 1).match;
  expect(botAction(toll, nothing)).toEqual({ kind: "ward" });

  const thief = setup({ phase: { kind: "rob" }, owned: { 22: [2, 2] }, players: { 1: { money: 500 } } });
  expect(botAction(thief, nothing)).toEqual({ kind: "rob", seat: 2 });
  const broke = setup({ phase: { kind: "rob" }, owned: { 22: [2, 2] }, players: { 2: { money: 59 } } });
  expect(botAction(broke, nothing)).toEqual({ kind: "rob", seat: 1 });

  const gift = setup({ phase: { kind: "gift", shade: 0, amount: 100 }, shades: [0], players: { 3: { money: 10 } } });
  expect(botAction(gift, nothing)).toEqual({ kind: "gift", seat: 3 });

  const debt = setup({ phase: { kind: "debt", creditor: 1, amount: 120 }, owned: { 1: 0, 2: 0, 22: 0 } });
  expect(botAction(debt, nothing)).toEqual({ kind: "handOver", spaces: [1, 2] });
});
