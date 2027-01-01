import { evictDurableObject, runDurableObjectAlarm } from "cloudflare:test";
import { exports } from "cloudflare:workers";
import { beforeEach, expect, test, vi } from "vitest";
import { createRoom as tryToCreate } from "../../src/server/create-room.ts";
import { CLOSE, isRoomCode } from "../../src/shared/protocol.ts";
import { Client, controlTime, createRoom, nextAlarm, url } from "./client.ts";

beforeEach(controlTime);

const names = (client: Client): (string | null)[] => client.room!.players.map((p) => p?.name ?? null);

test("creates a room that can be looked up, and rejects unknown ones", async () => {
  const code = await createRoom();
  expect(isRoomCode(code)).toBe(true);
  const found = await exports.default.fetch(url(`/${code}`));
  expect(await found.json()).toEqual({
    code,
    board: "styx",
    host: null,
    players: [null, null, null, null],
    playing: false,
    building: null,
  });
  expect((await exports.default.fetch(url("/BBBBB"))).status).toBe(404);
  expect((await exports.default.fetch(url("/nope"))).status).toBe(404);
  expect((await Client.join("BBBBB", "Ada")).closed).toBe(CLOSE.missing);
});

test("seats four players and turns away a fifth", async () => {
  const code = await createRoom();
  const players: Client[] = [];
  for (const name of ["Ada", "Ben", "Cleo", "Dev"]) players.push(await Client.join(code, name));
  expect(players.map((p) => p.seat)).toEqual([0, 1, 2, 3]);
  await vi.waitFor(() => expect(names(players[0]!)).toEqual(["Ada", "Ben", "Cleo", "Dev"]));
  expect(JSON.stringify(players[0]!.room)).not.toContain(players[1]!.token);
  expect((await Client.join(code, "Eve")).closed).toBe(CLOSE.full);
});

test("creating a room survives Cloudflare failing, with a new code each time", async () => {
  const codes: string[] = [];
  const flaky = async (code: string): Promise<boolean> => {
    codes.push(code);
    if (codes.length < 3) throw new Error("internal error; reference = 0");
    return true;
  };
  vi.spyOn(console, "warn").mockReturnValue();
  expect(await tryToCreate(flaky)).toBe(codes[2]);
  expect(new Set(codes).size).toBe(3);
  expect(await tryToCreate(async () => false)).toBeNull();
});

test("a board that is not built yet cannot be picked", async () => {
  const code = await createRoom();
  const ada = await Client.join(code, "Ada");
  ada.send({ type: "pickBoard", board: "sea" });
  ada.send({ type: "pickHero", seat: 2 });
  await vi.waitFor(() => expect(names(ada)).toEqual([null, null, "Ada", null]));
  expect(ada.room!.board).toBe("styx");
});

test("a player cannot take a hero someone else is using", async () => {
  const code = await createRoom();
  const [ada, ben] = [await Client.join(code, "Ada"), await Client.join(code, "Ben")];
  ben.send({ type: "pickHero", seat: 0 });
  ben.send({ type: "pickHero", seat: 2 });
  await vi.waitFor(() => expect(names(ada)).toEqual(["Ada", null, "Ben", null]));
});

test("a dropped player gets the same seat back, and the host role moves on", async () => {
  const code = await createRoom();
  const [ada, ben] = [await Client.join(code, "Ada"), await Client.join(code, "Ben")];
  ada.close();
  await vi.waitFor(() => expect(ben.room!.players[0]).toMatchObject({ name: "Ada", connected: false }));
  expect(ben.room!.host).toBe(1);
  const back = await Client.join(code, "Ada", ada.token);
  expect(back.seat).toBe(0);
  expect(back.room!.host).toBe(1);
  const again = await Client.join(code, "Ada", ada.token);
  expect(again.seat).toBe(0);
  await vi.waitFor(() => expect(back.closed).toBe(CLOSE.replaced));
  expect(again.room!.players[0]!.connected).toBe(true);
});

test("the room survives losing its memory", async () => {
  const code = await createRoom();
  const ada = await Client.join(code, "Ada");
  ada.send({ type: "pickHero", seat: 2 });
  await vi.waitFor(() => expect(ada.seat).toBe(2));
  await evictDurableObject(exports.Room.getByName(code));
  const ben = await Client.join(code, "Ben");
  expect(ben.seat).toBe(0);
  expect(ben.room).toMatchObject({
    host: 2,
    players: [{ name: "Ben" }, null, { name: "Ada", connected: true }, null],
  });
});

test("drops clients that send nonsense or skip joining", async () => {
  const code = await createRoom();
  for (const raw of [
    "{",
    '{"type":"join","name":"   "}',
    '{"type":"pickHero","seat":9}',
    '{"type":"pickHero","seat":1}',
  ]) {
    const client = await Client.open(code);
    client.sendRaw(raw);
    await vi.waitFor(() => expect(client.closed).toBe(CLOSE.invalid));
  }
});

test("an abandoned room is deleted, a busy one is not", async () => {
  const code = await createRoom();
  const ada = await Client.join(code, "Ada");
  const room = exports.Room.getByName(code);
  expect(await runDurableObjectAlarm(room)).toBe(true);
  expect((await exports.default.fetch(url(`/${code}`))).status).toBe(200);
  ada.close();
  await vi.waitFor(async () => expect((await room.view())!.players[0]!.connected).toBe(false));
  await runDurableObjectAlarm(room);
  expect((await exports.default.fetch(url(`/${code}`))).status).toBe(200);
  expect(await nextAlarm(code)).toBeGreaterThan(5 * 60 * 60 * 1000);
  expect((await exports.default.fetch(url(`/${code}`))).status).toBe(404);
});
