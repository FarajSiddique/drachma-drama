import { runDurableObjectAlarm, runInDurableObject } from "cloudflare:test";
import { exports } from "cloudflare:workers";
import { parse } from "valibot";
import { expect, vi } from "vitest";
import type { Action } from "../../src/shared/board/actions.ts";
import { TICK_RATE } from "../../src/shared/minigames/minigame.ts";
import {
  CreatedRoom,
  type ClientMessage,
  type RoomView,
  type RoundView,
  type ServerMessage,
} from "../../src/shared/protocol.ts";

export const url = (path: string): string => `https://game.test/api/rooms${path}`;

export async function createRoom(): Promise<string> {
  const response = await exports.default.fetch(url(""), { method: "POST" });
  expect(response.status).toBe(201);
  return parse(CreatedRoom, await response.json()).code;
}

type Match = Extract<ServerMessage, { type: "match" }>;
type Played = Extract<ServerMessage, { type: "played" }>;

export class Client {
  room: RoomView | null = null;
  seat: number | null = null;
  token = "";
  closed: number | null = null;
  /** The snapshot from joining or starting, then everything played since. */
  start: Match | null = null;
  played: Played[] = [];
  /** Everything sent about minigames. */
  rounds: RoundView[] = [];
  private readonly socket: WebSocket;
  private readonly test = test;
  private constructor(socket: WebSocket) {
    this.socket = socket;
    socket.addEventListener("message", (event) => {
      const message = JSON.parse(event.data as string) as ServerMessage;
      if (message.type === "room") this.room = message.room;
      else if (message.type === "seated") [this.seat, this.token] = [message.seat, message.token];
      else if (message.type === "played") this.played.push(message);
      else if (message.type === "round") this.rounds.push(message.round);
      else [this.start, this.played] = [message, []];
      // rooms from earlier tests play on, and must not take time from this one
      if (SLOW && this.test === test) stall(delayAfter(message));
    });
    socket.addEventListener("close", (event) => {
      this.closed = event.code;
    });
    socket.accept();
  }
  static async open(code: string): Promise<Client> {
    const response = await exports.default.fetch(url(`/${code}/socket`), { headers: { Upgrade: "websocket" } });
    expect(response.status).toBe(101);
    const { webSocket } = response;
    if (!webSocket) throw new Error("No socket");
    return new Client(webSocket);
  }
  static async join(code: string, name: string, token?: string): Promise<Client> {
    const client = await Client.open(code);
    client.send({ type: "join", name, ...(token && { token }) });
    await vi.waitFor(() => expect(client.room ?? client.closed).not.toBeNull());
    return client;
  }
  /** The latest thing this player was told about the match. */
  get now(): Match | Played {
    const latest = this.played.at(-1) ?? this.start;
    if (!latest) throw new Error("No match yet");
    return latest;
  }
  send(message: ClientMessage): void {
    this.sendRaw(JSON.stringify(message));
  }
  sendRaw(raw: string): void {
    this.socket.send(raw);
  }
  act(action: Action, step = this.now.step): void {
    this.send({ type: "act", step, action });
  }
  close(): void {
    this.socket.close(1000);
  }
}

const SLOW = Boolean(import.meta.env["SLOW"]);
const realNow = Date.now.bind(Date);
const realTimeout = globalThis.setTimeout.bind(globalThis);
/** The room's clock read `game` when the real one read `real`, and runs `rate` times as fast since. */
let clock = { real: 0, game: 0, rate: 1 };
/** Goes up with every test that controls time. */
let test = 0;
const gameNow = (): number => clock.game + (realNow() - clock.real) * clock.rate;
/** Call before each test that uses `skip` or `nextAlarm`. */
export function controlTime(): void {
  test++;
  clock = { real: realNow(), game: realNow(), rate: 1 };
  vi.spyOn(Date, "now").mockImplementation(gameNow);
  vi.spyOn(globalThis, "setTimeout").mockImplementation(((run: () => void, ms = 0) =>
    realTimeout(run, ms / clock.rate)) as typeof setTimeout);
}
/**
 * Runs the room's clock and timers this many times faster, so a minigame takes seconds. Every tick still happens.
 * A slow computer's delays grow as much, so measure how long the room waits at normal speed.
 */
export function setSpeed(rate: number): void {
  clock = { real: realNow(), game: gameNow(), rate };
}
/** How long this message says the room will wait, in game time. */
function announcedWait(message: ServerMessage): number {
  if ("clock" in message) return message.clock.closesIn;
  return message.type === "round" && "startsIn" in message.round ? message.round.startsIn : 0;
}
/**
 * For `npm run test:slow`. By the time a test hears about a wait, some of it has passed. Losing a share of it,
 * and not a fixed time, means a delay at the end never makes up for the one at the start.
 * During a round, every update makes the next one late enough to hold at least two ticks.
 */
function delayAfter(message: ServerMessage): number {
  if (message.type !== "round" || message.round.kind !== "playing") return announcedWait(message) * 0.15;
  const { tick } = message.round.state;
  // everyone in the room gets the same update, and one delay is enough
  if (tick === delayedAt) return 0;
  delayedAt = tick;
  return 2000 / TICK_RATE;
}
let delayedAt = 0;
/** Stops the test and the room together, for this much game time. */
function stall(ms: number): void {
  if (clock.rate === 1) return;
  const until = realNow() + ms / clock.rate;
  while (realNow() < until);
}
/** Moves the clock forward. Timers already set still wait as long as they were going to. */
export function jump(ms: number): void {
  clock.game += ms;
}
/** Moves the clock forward and wakes the room, as its alarm would. */
export async function skip(code: string, ms: number): Promise<void> {
  jump(ms);
  await runDurableObjectAlarm(exports.Room.getByName(code));
}
/** Moves the clock to whatever the room is waiting for. Returns how long that was. */
export async function nextAlarm(code: string): Promise<number> {
  const at = await runInDurableObject(exports.Room.getByName(code), (_, state) => state.storage.getAlarm());
  const wait = Math.max(0, (at ?? 0) - Date.now());
  await skip(code, wait);
  return wait;
}
