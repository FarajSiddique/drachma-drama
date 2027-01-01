import { evictDurableObject, runInDurableObject } from "cloudflare:test";
import { exports } from "cloudflare:workers";
import { beforeEach, expect, test, vi } from "vitest";
import type { MatchState } from "../../src/shared/board/match.ts";
import { eventMs, PACE } from "../../src/shared/board/pace.ts";
import { isOut, type HoundState } from "../../src/shared/minigames/hound/state.ts";
import { TICK_RATE } from "../../src/shared/minigames/minigame.ts";
import type { Playing, Saved } from "../../src/server/saved.ts";
import type { RoundView } from "../../src/shared/protocol.ts";
import { Client, controlTime, createRoom, jump, nextAlarm, setSpeed } from "./client.ts";

/** Ten seconds of game per second of test. The room still does every tick. */
const FAST = 10;
beforeEach(() => {
  vi.restoreAllMocks();
  controlTime();
  setSpeed(FAST);
});

type Of<K extends RoundView["kind"]> = Extract<RoundView, { kind: K }>;
const last = <K extends RoundView["kind"]>(client: Client, kind: K): Of<K> | undefined =>
  client.rounds.findLast((r): r is Of<K> => r.kind === kind);
const all = <K extends RoundView["kind"]>(client: Client, kind: K): Of<K>[] =>
  client.rounds.filter((r): r is Of<K> => r.kind === kind);
const until = (check: () => void | Promise<void>, seconds = 4): Promise<void> =>
  vi.waitFor(check, { timeout: seconds * 1000, interval: 5 });

/** A match that has just landed on a minigame. Everyone sees the Ready screen. */
async function land(...people: string[]): Promise<{ code: string; clients: Client[] }> {
  const code = await createRoom();
  const clients: Client[] = [];
  for (const name of people) clients.push(await Client.join(code, name));
  clients[0]!.send({ type: "start" });
  await until(() => expect(clients.every((c) => c.start)).toBe(true));
  const room = exports.Room.getByName(code);
  await runInDurableObject(room, (_, state) => {
    const saved = state.storage.kv.get<Saved>("room")!;
    const match: MatchState = { ...saved.playing!.match, phase: { kind: "minigame", id: "hound" } };
    state.storage.kv.put("room", { ...saved, playing: { ...saved.playing!, match } });
  });
  // The room reads its storage again when it wakes.
  await evictDurableObject(room);
  // The first alarm may still be the one for the turn this replaced.
  while (!clients.every((c) => last(c, "ready"))) {
    await nextAlarm(code);
    await scheduler.wait(1);
  }
  return { code, clients };
}
/** Sends what a browser would, 30 times a second, until stopped. */
function hold(client: Client, x: number, y = 0): () => void {
  let seq = last(client, "playing")?.used[client.seat!] ?? 0;
  const timer = setInterval(
    () => client.send({ type: "input", seq: ++seq, x, y, dash: false, strike: false }),
    1000 / TICK_RATE / FAST,
  );
  return () => clearInterval(timer);
}
/** Loses the room's memory and every connection at once, as a deploy does. */
async function crash(code: string): Promise<void> {
  await runInDurableObject(exports.Room.getByName(code), (_, state) => state.abort("Crashed on purpose")).catch(
    () => null,
  );
}
async function savedPlaying(code: string): Promise<Playing> {
  const room = exports.Room.getByName(code);
  const saved = await runInDurableObject(room, (_, state) => state.storage.kv.get<Saved>("room"));
  if (!saved?.playing) throw new Error("No match is saved");
  return saved.playing;
}
/** Waits until the room has written down that Ada is gone. */
async function dropSaved(code: string): Promise<void> {
  const room = exports.Room.getByName(code);
  await until(async () => {
    const saved = await runInDurableObject(room, (_, state) => state.storage.kv.get<Saved>("room"));
    expect(saved!.players[0]!.away).not.toBeNull();
  });
}
async function begin(clients: Client[]): Promise<void> {
  for (const c of clients) c.send({ type: "ready" });
  await until(() => expect(clients.every((c) => last(c, "playing"))).toBe(true));
}
const me = (state: HoundState, client: Client) => state.fighters[client.seat as 0 | 1 | 2 | 3];

test("a round starts once everyone here is ready, after a countdown", async () => {
  const { clients } = await land("Ada", "Ben");
  const [ada, ben] = clients as [Client, Client];
  expect(last(ada, "ready")).toMatchObject({ ready: [] });
  // everyone is already where they will start, so they can find their hero
  const { fighters } = last(ada, "ready")!.state;
  ada.send({ type: "ready" });
  await until(() => expect(last(ben, "ready")?.ready).toEqual([0]));
  expect(last(ben, "countdown")).toBeUndefined();
  // from before it can begin, so that a delay never makes it look shorter
  const from = Date.now();
  ben.send({ type: "ready" });
  await until(() => expect(last(ada, "countdown")).toMatchObject({ state: { tick: 0, fighters } }));
  await until(() => expect(last(ada, "playing")).toBeDefined());
  expect(Date.now() - from).toBeGreaterThan(PACE.countdown * 0.8);
});

test("a round starts after 20 seconds without everyone, and not before", async () => {
  setSpeed(1);
  const { clients } = await land("Ada", "Ben");
  const [ada] = clients as [Client, Client];
  jump(PACE.ready - 2000);
  // The room looks at the clock again whenever someone gets ready.
  ada.send({ type: "ready" });
  await until(() => expect(last(ada, "ready")!.ready).toEqual([ada.seat]));
  expect(last(ada, "countdown")).toBeUndefined();
  await until(() => expect(last(ada, "countdown")).toBeDefined());
});

test("someone who leaves does not hold up the others", async () => {
  const { clients } = await land("Ada", "Ben");
  const [ada, ben] = clients as [Client, Client];
  ada.send({ type: "ready" });
  const from = Date.now();
  ben.close();
  await until(() => expect(last(ada, "countdown")).toBeDefined());
  expect(Date.now() - from).toBeLessThan(PACE.ready / 2);
});

test("a player moves their own hero, and is told which input was used", async () => {
  const { clients } = await land("Ada", "Ben");
  const [ada, ben] = clients as [Client, Client];
  await begin(clients);
  const from = me(last(ada, "playing")!.state, ada).x;
  const stop = hold(ada, from > 0 ? -1 : 1);
  await until(() => {
    const { used, state } = last(ben, "playing")!;
    expect(used[0]).toBeGreaterThan(10);
    // after a stall one tick uses several inputs, so the hero can still be on the way
    expect(Math.abs(me(state, ada).x - from)).toBeGreaterThan(1);
  });
  stop();
  const { state } = last(ben, "playing")!;
  expect(me(state, ada).heading).toEqual({ x: from > 0 ? -1 : 1, y: 0 });
});

test("ticks come 30 times a second", async () => {
  const { clients } = await land("Ada");
  const [ada] = clients as [Client];
  await begin(clients);
  const first = last(ada, "playing")!.state.tick;
  const from = Date.now();
  await until(() => expect(last(ada, "playing")!.state.tick).toBeGreaterThan(first + 150));
  const rate = (last(ada, "playing")!.state.tick - first) / ((Date.now() - from) / 1000);
  // A stall on a busy computer can only slow it down.
  expect(rate).toBeGreaterThan(TICK_RATE * 0.7);
  expect(rate).toBeLessThan(TICK_RATE * 1.1);
});

test("a bot takes over after a second of silence, and hands the hero back", async () => {
  const { clients } = await land("Ada", "Ben");
  const [ada, ben] = clients as [Client, Client];
  await begin(clients);
  const stopBen = hold(ben, 0);
  const stop = hold(ada, 1);
  await until(() => expect(last(ada, "playing")!.used[0]).toBeGreaterThan(5));
  stop();
  // At first the hero keeps going the same way.
  const { tick } = last(ben, "playing")!.state;
  await until(() => expect(last(ben, "playing")!.state.tick).toBeGreaterThan(tick + 60));
  const headings = all(ben, "playing").map((r) => ({ after: r.state.tick - tick, ...me(r.state, ada).heading }));
  expect(headings.filter((h) => h.after > 2 && h.after < 25).every((h) => h.x === 1 && h.y === 0)).toBe(true);
  expect(headings.filter((h) => h.after > 35).some((h) => h.x !== 1)).toBe(true);

  const back = hold(ada, 0, 1);
  await until(() => expect(me(last(ben, "playing")!.state, ada).heading).toEqual({ x: 0, y: 1 }));
  back();
  stopBen();
});

test("inputs that arrive late together are used at once, and a dash among them still happens", async () => {
  const { clients } = await land("Ada");
  const [ada] = clients as [Client];
  await begin(clients);
  const { tick } = last(ada, "playing")!.state;
  await until(() => expect(last(ada, "playing")!.state.tick).toBeGreaterThan(tick + 5));
  for (const seq of [1, 2, 3, 4]) {
    ada.send({ type: "input", seq, x: 0, y: 1, dash: seq === 2, strike: false });
  }
  await until(() => expect(last(ada, "playing")!.used[0]).toBeGreaterThan(0));
  const at = all(ada, "playing").findIndex((r) => r.used[0]! > 0);
  const [before, first] = all(ada, "playing").slice(at - 1);
  // until then it says how many ticks it had to play without her
  expect(before!.silent[0]).toBeGreaterThan(3);
  // the first tick uses all four. After a stall the same update has more ticks, which had nothing left to use.
  const ticksAfter = first!.state.tick - before!.state.tick - 1;
  expect(first).toMatchObject({ used: [4, 0, 0, 0], silent: [ticksAfter, 0, 0, 0] });
  expect(me(first!.state, ada).dashFrom).toBeGreaterThan(me(before!.state, ada).dashFrom);
});

test("when only bots are left the rest happens at once, and the match gets the ranking", async () => {
  const { clients } = await land("Ada", "Ben");
  const [ada, ben] = clients as [Client, Client];
  await begin(clients);
  ben.send({ type: "leave" });
  // Ada stands still until out, however long that takes, and then nobody waits for the bots.
  const stop = hold(ada, 0);
  await until(() => expect(last(ada, "over")).toBeDefined(), 9);
  stop();
  const { places } = last(ada, "over")!;
  expect(new Set(places.map((p) => p.seat))).toEqual(new Set([0, 1, 2, 3]));
  expect(all(ada, "playing").filter((r) => isOut(me(r.state, ada))).length).toBeLessThan(2);
  // the last thing she sees is her own end. One update can hold up to 8 ticks after a stall.
  const mine = places.find((p) => p.seat === 0)!;
  expect(last(ada, "playing")!.state.tick).toBeLessThan(mine.seconds * TICK_RATE + 9);

  await until(() => expect(ada.now.type).toBe("played"));
  const { events, match, clock } = ada.played.at(-1)!;
  expect(events[0]).toEqual({ kind: "minigameEnded", id: "hound", ranking: places.map((p) => p.seat) });
  expect(match.phase.kind).toBe("roll");
  expect(clock.opensIn).toBeGreaterThanOrEqual(eventMs(events[0]!));
}, 15_000);

test("a reload in the middle lands back in the same round with the same hearts", async () => {
  const { code, clients } = await land("Ada", "Ben");
  const [ada, ben] = clients as [Client, Client];
  await begin(clients);
  await until(() => expect(last(ben, "playing")!.state.tick).toBeGreaterThan(30));
  ada.close();
  const back = await Client.join(code, "Ada", ada.token);
  await until(() => expect(last(back, "playing")).toBeDefined());
  expect(last(back, "ready")).toBeUndefined();
  expect(last(back, "playing")!.state.tick).toBeGreaterThan(30);
  const stop = hold(back, 0, 1);
  await until(() => expect(me(last(ben, "playing")!.state, ada).heading).toEqual({ x: 0, y: 1 }));
  stop();
});

test("a restart in the middle starts the round again from the Ready screen", async () => {
  const { code, clients } = await land("Ada", "Ben");
  const [ada, ben] = clients as [Client, Client];
  await begin(clients);
  await crash(code);
  const back = await Client.join(code, "Ada", ada.token);
  await until(() => expect(last(back, "ready")).toMatchObject({ ready: [] }));
  const benBack = await Client.join(code, "Ben", ben.token);
  await until(() => expect(last(benBack, "ready")).toBeDefined());
  await begin([back, benBack]);
  expect(last(back, "playing")!.state.tick).toBeLessThan(60);
});

test("a round lost while everyone was away is played after all", async () => {
  const { code, clients } = await land("Ada");
  await begin(clients);
  await crash(code);
  await nextAlarm(code);
  await nextAlarm(code);
  await until(async () => expect((await savedPlaying(code)).match.played).toEqual(["hound"]));
});

test("a round lost after everyone dropped waits for someone to come back, then starts again", async () => {
  const { code, clients } = await land("Ada");
  const [ada] = clients as [Client];
  await begin(clients);
  ada.close();
  await dropSaved(code);
  await crash(code);
  await nextAlarm(code);
  expect(await savedPlaying(code)).toMatchObject({ step: 0, paused: true });

  const back = await Client.join(code, "Ada", ada.token);
  await nextAlarm(code);
  await until(() => expect(last(back, "ready")).toMatchObject({ ready: [] }));
  await begin([back]);
});

test("if everyone drops, bots finish the round and the match pauses", async () => {
  const { code, clients } = await land("Ada");
  const [ada] = clients as [Client];
  await begin(clients);
  ada.close();
  await dropSaved(code);
  await nextAlarm(code);
  await until(async () => expect((await savedPlaying(code)).match.played).toEqual(["hound"]));
  expect(await savedPlaying(code)).toMatchObject({ step: 1, paused: true });

  const back = await Client.join(code, "Ada", ada.token);
  await until(() => expect(back.start).toMatchObject({ step: 1, clock: { closesIn: PACE.choice } }));
});

test("ending the match ends the round", async () => {
  const { clients } = await land("Ada");
  const [ada] = clients as [Client];
  await begin(clients);
  ada.send({ type: "toLobby" });
  await until(() => expect(ada.room!.playing).toBe(false));
  const count = ada.rounds.length;
  await scheduler.wait(50);
  expect(ada.rounds.length).toBe(count);
});

test("a push harder than the keys allow is refused", async () => {
  const { clients } = await land("Ada");
  const [ada] = clients as [Client];
  ada.sendRaw('{"type":"input","seq":1,"x":1e999,"y":0,"dash":false,"strike":false}');
  await until(() => expect(ada.closed).toBe(4003));
});
