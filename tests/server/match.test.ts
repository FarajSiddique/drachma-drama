import { evictDurableObject } from "cloudflare:test";
import { exports } from "cloudflare:workers";
import { beforeEach, expect, test, vi } from "vitest";
import { botAction } from "../../src/shared/board/bot.ts";
import { applyEvent } from "../../src/shared/board/events.ts";
import { actor, type MatchState } from "../../src/shared/board/match.ts";
import { PACE, playedMs } from "../../src/shared/board/pace.ts";
import { CLOSE } from "../../src/shared/protocol.ts";
import { seeded } from "../shared/play.ts";
import { Client, controlTime, createRoom, nextAlarm, setSpeed, skip } from "./client.ts";

beforeEach(() => {
  controlTime();
  vi.spyOn(Math, "random").mockImplementation(seeded(3));
});

/** Everyone joins and the first one starts. Waits until it is someone's turn who is really here. */
async function start(...people: string[]): Promise<{ code: string; clients: Client[] }> {
  const code = await createRoom();
  const clients: Client[] = [];
  for (const name of people) clients.push(await Client.join(code, name));
  clients[0]!.send({ type: "start" });
  await vi.waitFor(() => expect(clients.every((c) => c.start)).toBe(true));
  return { code, clients };
}
const theirTurn = (client: Client): boolean => actor(client.now.match) === client.seat;
/** Lets bots play until this player has a choice to make. */
async function untilTurnOf(client: Client, code: string): Promise<void> {
  while (!theirTurn(client)) await playOn(client, code);
}
/** Waits for the room to do the next thing by itself. */
async function playOn(client: Client, code: string): Promise<number> {
  const { step } = client.now;
  let waited = 0;
  while (client.now.step === step) {
    waited += await nextAlarm(code);
    if (client.now.match.phase.kind === "minigame") await sitOut(client, step);
    await scheduler.wait(1);
  }
  return waited;
}
/** Bots play the whole minigame, because this player presses nothing. */
async function sitOut(client: Client, step: number): Promise<void> {
  client.send({ type: "ready" });
  setSpeed(100);
  await vi.waitFor(() => expect(client.now.step).toBe(step + 1), { timeout: 5000, interval: 5 });
  setSpeed(1);
}
/** Makes a sensible choice and waits for the room to play it. */
async function answer(client: Client): Promise<void> {
  const { step, match } = client.now;
  client.act(botAction(match, Math.random)!);
  await vi.waitFor(() => expect(client.now.step).toBe(step + 1));
}
const replayed = ({ start: from, played }: Client): MatchState =>
  played.flatMap((p) => p.events).reduce(applyEvent, from!.match);

test("one person and three bots play a whole match, through a restart, and start another", async () => {
  const { code, clients } = await start("Ada");
  const ada = clients[0]!;
  expect(ada.room).toMatchObject({ playing: true, players: [{ name: "Ada" }, null, null, null] });
  let restarted = false;
  while (ada.now.match.phase.kind !== "over") {
    if (!theirTurn(ada)) await playOn(ada, code);
    else {
      await answer(ada);
    }
    if (ada.now.match.round === 5 && !restarted) {
      await evictDurableObject(exports.Room.getByName(code));
      restarted = true;
    }
  }
  expect(restarted).toBe(true);
  expect(replayed(ada)).toEqual(ada.now.match);
  expect(new Set(ada.played.map((p) => p.choice?.by))).toEqual(new Set(["player", "bot", undefined]));

  ada.send({ type: "toLobby" });
  await vi.waitFor(() => expect(ada.room!.playing).toBe(false));
  const ben = await Client.join(code, "Ben");
  expect(ben.seat).toBe(1);
  ada.send({ type: "start" });
  await vi.waitFor(() => expect(ben.start?.match.round).toBe(1));
}, 30_000);

test("four people see the same match, and only the right one can act, once", async () => {
  const { clients } = await start("Ada", "Ben", "Cleo", "Dev");
  const first = clients.find(theirTurn)!;
  const rival = clients.find((c) => c !== first)!;
  rival.act({ kind: "roll" });
  first.act({ kind: "roll" });
  first.act({ kind: "roll" }, 0);
  await vi.waitFor(() => expect(clients.map((c) => c.played.length)).toEqual([1, 1, 1, 1]));
  for (const client of clients) {
    expect(client.now).toMatchObject({ step: 1, choice: { seat: first.seat, action: { kind: "roll" }, by: "player" } });
    expect(client.now.match).toEqual(first.now.match);
  }
});

test("only the host can start or end a match, and nobody new can join one", async () => {
  const code = await createRoom();
  const [ada, ben] = [await Client.join(code, "Ada"), await Client.join(code, "Ben")];
  ben.send({ type: "start" });
  ben.send({ type: "pickHero", seat: 2 });
  await vi.waitFor(() => expect(ben.seat).toBe(2));
  expect(ada.room!.playing).toBe(false);
  ada.send({ type: "start" });
  await vi.waitFor(() => expect(ben.start).not.toBeNull());
  expect((await Client.join(code, "Eve")).closed).toBe(CLOSE.started);

  ben.send({ type: "toLobby" });
  const again = await Client.join(code, "Ben", ben.token);
  expect(again.room!.playing).toBe(true);
  ada.send({ type: "toLobby" });
  await vi.waitFor(() => expect(again.room!.playing).toBe(false));
});

test("the next choice waits until the last one has been shown", async () => {
  const { code, clients } = await start("Ada");
  const ada = clients[0]!;
  await untilTurnOf(ada, code);
  ada.act({ kind: "roll" });
  await vi.waitFor(() => expect(ada.played.at(-1)?.choice?.by).toBe("player"));
  const { events, clock } = ada.played.at(-1)!;
  expect(clock.opensIn).toBeGreaterThanOrEqual(playedMs({ kind: "roll" }, events));
  expect(clock.closesIn - clock.opensIn).toBe(PACE.choice);
});

test("a player who does nothing for 45 seconds has one choice made for them", async () => {
  const { code, clients } = await start("Ada");
  await untilTurnOf(clients[0]!, code);
  // A minigame at 100 times the speed may have just ended, so what Ada was told is already old. Joining again asks anew.
  const ada = await Client.join(code, "Ada", clients[0]!.token);
  await vi.waitFor(() => expect(ada.start).not.toBeNull());
  const { closesIn } = ada.now.clock;
  expect(await playOn(ada, code)).toBeGreaterThan(closesIn - 1000);
  expect(ada.now).toMatchObject({ choice: { seat: 0, by: "clock" } });
  expect(ada.room!.players[0]).toEqual({ name: "Ada", connected: true, covered: false });
});

test("a bot covers a dropped player after 10 seconds, until they return", async () => {
  const { code, clients } = await start("Ada", "Ben");
  const [ada, ben] = clients as [Client, Client];
  ben.close();
  await vi.waitFor(() => expect(ada.room!.players[1]).toEqual({ name: "Ben", connected: false, covered: false }));
  await skip(code, PACE.cover);
  await vi.waitFor(() => expect(ada.room!.players[1]!.covered).toBe(true));
  while (ada.now.type !== "played" || ada.now.choice?.seat !== 1) await playOn(ada, code);
  expect(ada.now.choice.by).toBe("bot");

  const back = await Client.join(code, "Ben", ben.token);
  await vi.waitFor(() => expect(back.start?.match).toEqual(ada.now.match));
  expect(back.room!.players[1]).toEqual({ name: "Ben", connected: true, covered: false });
});

test("leaving hands the seat to a bot at once, and the host role moves on", async () => {
  const { clients } = await start("Ada", "Ben");
  const [ada, ben] = clients as [Client, Client];
  ada.send({ type: "leave" });
  await vi.waitFor(() => expect(ben.room!.players[0]).toEqual({ name: "Ada", connected: false, covered: true }));
  expect(ben.room!.host).toBe(1);
});

test("the match pauses when everyone is gone, and resumes with a full clock", async () => {
  const { code, clients } = await start("Ada", "Ben");
  const [ada, ben] = clients as [Client, Client];
  await untilTurnOf(ada, code);
  const { step } = ada.now;
  ada.close();
  ben.close();
  const room = exports.Room.getByName(code);
  await vi.waitFor(async () => expect((await room.view())!.players.some((p) => p?.connected)).toBe(false));
  await skip(code, PACE.cover);
  await skip(code, 60 * 60 * 1000);

  const back = await Client.join(code, "Ada", ada.token);
  await vi.waitFor(() => expect(back.start).toMatchObject({ step, clock: { opensIn: 0, closesIn: PACE.choice } }));
});

test("the clock carries on after a restart that cuts every connection", async () => {
  const { code, clients } = await start("Ada", "Ben");
  const [ada, ben] = clients as [Client, Client];
  await evictDurableObject(exports.Room.getByName(code), { webSockets: "close" });
  const [adaBack, benBack] = [await Client.join(code, "Ada", ada.token), await Client.join(code, "Ben", ben.token)];
  await vi.waitFor(() => expect(benBack.start).not.toBeNull());
  expect(adaBack.now.clock.closesIn).toBeLessThanOrEqual(PACE.start + PACE.choice);
  await playOn(benBack, code);
  expect(benBack.now.step).toBe(1);
});
