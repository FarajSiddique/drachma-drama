import { DurableObject } from "cloudflare:workers";
import { TICK_RATE } from "../../src/shared/minigames/minigame.ts";
import { ROOM_CODE_LENGTH, ROOM_CODE_LETTERS, isRoomCode } from "../../src/shared/protocol.ts";
import { PLACES, parse, type Dot, type PlayerReport, type RoomReport, type ToClient } from "./protocol.ts";

const TICK_MS = 1000 / TICK_RATE;
const SPEED = 0.45;
/** Protects the free daily allowance from a tab left open. */
const MAX_LIFE_MS = 45 * 60 * 1000;

interface Player {
  socket: WebSocket;
  dot: Dot;
  dx: number;
  dy: number;
}

/**
 * Four dots moved by the server 30 times a second.
 *
 * On Cloudflare, Date.now() inside a timer is the time the timer was due, not the time it ran. So the room cannot see
 * its own stalls, and only the players' measurements count.
 */
export class TimingRoom extends DurableObject {
  private players: (Player | null)[] = [null, null, null, null];
  private reports: Record<string, PlayerReport> = {};
  private readonly startedAt = Date.now();
  private colo = "unknown";
  private ticks = 0;
  private nextTick = 0;
  private running = false;

  async create(): Promise<string> {
    const trace = await (await fetch("https://cloudflare.com/cdn-cgi/trace")).text();
    this.colo = /^colo=(\w+)$/m.exec(trace)?.[1] ?? "unknown";
    this.ctx.storage.kv.put("created", true);
    return this.colo;
  }

  report(): RoomReport | null {
    const saved = this.ctx.storage.kv.get<RoomReport>("report");
    if (this.ticks === 0 && saved) return saved;
    return this.ctx.storage.kv.get("created") ? this.current() : null;
  }

  /** Same kind of socket as the real room, so the timings carry over. */
  override async fetch(): Promise<Response> {
    if (!this.ctx.storage.kv.get("created")) return error(404, "No such room");
    const seat = this.players.indexOf(null);
    if (seat === -1) return error(409, "Room is full");
    const { 0: client, 1: socket } = new WebSocketPair();
    this.ctx.acceptWebSocket(socket);
    this.seat(socket, seat);
    return new Response(null, { status: 101, webSocket: client });
  }

  override webSocketMessage(socket: WebSocket, raw: string | ArrayBuffer): void {
    const seat = this.players.findIndex((p) => p?.socket === socket);
    const player = this.players[seat];
    // Only happens if Cloudflare restarted the room and memory was lost, which the measurement should show as a drop.
    if (!player) return socket.close(4005, "The room restarted");
    const message = parse(raw);
    if (!message) return socket.close(4003, "Invalid message");
    if (message.type === "ping") return send(socket, { type: "pong", at: message.at });
    if (message.type === "report") {
      const { type: _, ...report } = message;
      this.reports[seat] = report;
      return;
    }
    player.dot.seq = message.seq;
    player.dx = message.x;
    player.dy = message.y;
  }

  override webSocketClose(socket: WebSocket): void {
    const seat = this.players.findIndex((p) => p?.socket === socket);
    if (seat === -1) return;
    this.players[seat] = null;
    // Saved only here: a write holds back outgoing messages until it lands, which would spoil the timings.
    if (this.players.every((p) => p === null)) this.ctx.storage.kv.put("report", this.current());
  }

  override webSocketError(socket: WebSocket): void {
    this.webSocketClose(socket);
  }

  private seat(socket: WebSocket, seat: number): void {
    this.players[seat] = { socket, dot: { x: 0.2 + seat * 0.2, y: 0.5, seq: 0 }, dx: 0, dy: 0 };
    send(socket, { type: "seat", seat });
    if (!this.running) {
      this.running = true;
      this.nextTick = Date.now();
      this.tick();
    }
  }

  private readonly tick = (): void => {
    const now = Date.now();
    if (now - this.startedAt > MAX_LIFE_MS) for (const p of this.players) p?.socket.close(4004, "Test is over");
    if (this.players.every((p) => p === null)) {
      this.running = false;
      return;
    }
    this.ticks++;
    // Catch up after a short delay, but do not replay a long one.
    if (now - this.nextTick > 250) this.nextTick = now;
    for (; this.nextTick <= now; this.nextTick += TICK_MS) this.step();

    const snapshot: ToClient = {
      type: "snapshot",
      at: now,
      dots: this.players.map((p) => p?.dot ?? { x: 0, y: 0, seq: -1 }),
    };
    for (const p of this.players) if (p) send(p.socket, snapshot);
    // Whole milliseconds, rounded up. A wait below 1 ms leaves the clock where it was, and the loop would spin forever.
    setTimeout(this.tick, Math.ceil(this.nextTick - now));
  };

  private step(): void {
    for (const p of this.players) {
      if (!p) continue;
      const distance = (SPEED * TICK_MS) / 1000 / (Math.hypot(p.dx, p.dy) || 1);
      p.dot.x = Math.min(0.97, Math.max(0.03, p.dot.x + p.dx * distance));
      p.dot.y = Math.min(0.95, Math.max(0.05, p.dot.y + p.dy * distance));
    }
  }

  private current(): RoomReport {
    return {
      colo: this.colo,
      startedAt: this.startedAt,
      ticks: this.ticks,
      players: this.reports,
    };
  }
}

function send(socket: WebSocket, message: ToClient): void {
  if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
}

const error = (status: number, message: string): Response => Response.json({ error: message }, { status });

/**
 * POST /api/rooms?place=near    create a room
 * GET  /api/rooms/:code         read its timings
 * GET  /api/rooms/:code/socket  take a seat over a WebSocket
 */
export default {
  async fetch(request, _env, ctx) {
    const url = new URL(request.url);
    const [, rooms, code, action] = url.pathname.split("/").filter(Boolean);
    if (rooms !== "rooms") return error(404, "Not found");
    if (code === undefined) {
      if (request.method !== "POST") return error(405, "Use POST to create a room");
      const place = PLACES.find((p) => p === (url.searchParams.get("place") ?? "near"));
      if (!place) return error(400, `place must be one of ${PLACES.join(", ")}`);
      const bytes = crypto.getRandomValues(new Uint8Array(ROOM_CODE_LENGTH));
      const fresh = Array.from(bytes, (b) => ROOM_CODE_LETTERS[b % ROOM_CODE_LETTERS.length]).join("");
      const room = ctx.exports.TimingRoom.getByName(fresh, place === "near" ? {} : { locationHint: place });
      return Response.json({ code: fresh, colo: await room.create() }, { status: 201 });
    }
    if (!isRoomCode(code)) return error(404, "No such room");
    const room = ctx.exports.TimingRoom.getByName(code);
    if (action === "socket") {
      if (request.headers.get("Upgrade") !== "websocket") return error(426, "Expected a WebSocket");
      return room.fetch(request);
    }
    const report = await room.report();
    return report ? Response.json(report) : error(404, "No such room");
  },
} satisfies ExportedHandler;
