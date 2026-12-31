import { evictDurableObject, runDurableObjectAlarm } from "cloudflare:test";
import { exports } from "cloudflare:workers";
import { parse } from "valibot";
import { expect, test, vi } from "vitest";
import {
  CLOSE,
  CreatedRoom,
  isRoomCode,
  type ClientMessage,
  type RoomView,
  type ServerMessage,
} from "../../src/shared/protocol.ts";

const url = (path: string): string => `https://game.test/api/rooms${path}`;

async function createRoom(): Promise<string> {
  const response = await exports.default.fetch(url(""), { method: "POST" });
  expect(response.status).toBe(201);
  return parse(CreatedRoom, await response.json()).code;
}

class Client {
  room: RoomView | null = null;
  seat: number | null = null;
  token = "";
  closed: number | null = null;
  private readonly socket: WebSocket;
  private constructor(socket: WebSocket) {
    this.socket = socket;
    socket.addEventListener("message", (event) => {
      const message = JSON.parse(event.data as string) as ServerMessage;
      if (message.type === "room") this.room = message.room;
      else [this.seat, this.token] = [message.seat, message.token];
    });
    socket.addEventListener("close", (event) => {
      this.closed = event.code;
    });
    socket.accept();
  }
  static async open(code: string): Promise<Client> {
    const response = await exports.default.fetch(url(`/${code}/socket`), { headers: { Upgrade: "websocket" } });
    expect(response.status).toBe(101);
    return new Client(response.webSocket!);
  }
  static async join(code: string, name: string, token?: string): Promise<Client> {
    const client = await Client.open(code);
    client.send({ type: "join", name, ...(token && { token }) });
    await vi.waitFor(() => expect(client.room ?? client.closed).not.toBeNull());
    return client;
  }
  send(message: ClientMessage): void {
    this.sendRaw(JSON.stringify(message));
  }
  sendRaw(raw: string): void {
    this.socket.send(raw);
  }
  close(): void {
    this.socket.close(1000);
  }
}
const names = (client: Client): (string | null)[] => client.room!.players.map((p) => p?.name ?? null);

test("creates a room that can be looked up, and rejects unknown ones", async () => {
  const code = await createRoom();
  expect(isRoomCode(code)).toBe(true);
  const found = await exports.default.fetch(url(`/${code}`));
  expect(await found.json()).toEqual({ code, board: "styx", host: null, players: [null, null, null, null] });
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

test("only the host picks the board", async () => {
  const code = await createRoom();
  const [host, guest] = [await Client.join(code, "Ada"), await Client.join(code, "Ben")];
  guest.send({ type: "pickBoard", board: "sea" });
  host.send({ type: "pickBoard", board: "olympus" });
  await vi.waitFor(() => expect(guest.room!.board).toBe("olympus"));
  guest.send({ type: "pickBoard", board: "sea" });
  guest.send({ type: "pickHero", seat: 3 });
  await vi.waitFor(() => expect(names(host)).toEqual(["Ada", null, null, "Ben"]));
  expect(host.room!.board).toBe("olympus");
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
  await vi.waitFor(() => expect(ben.room!.players[0]).toEqual({ name: "Ada", connected: false }));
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
  ada.send({ type: "pickBoard", board: "sea" });
  await vi.waitFor(() => expect(ada.room!.board).toBe("sea"));
  await evictDurableObject(exports.Room.getByName(code));
  const ben = await Client.join(code, "Ben");
  expect(ben.seat).toBe(1);
  expect(ben.room).toMatchObject({
    board: "sea",
    host: 0,
    players: [{ name: "Ada", connected: true }, { name: "Ben" }, null, null],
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
  expect(await runDurableObjectAlarm(room)).toBe(true);
  expect((await exports.default.fetch(url(`/${code}`))).status).toBe(404);
});
