import { DurableObject } from "cloudflare:workers";
import type { BoardId } from "../shared/boards/boards.ts";
import { SEATS, type Seat } from "../shared/heroes.ts";
import {
  CLOSE,
  parseClientMessage,
  type ClientMessage,
  type RoomView,
  type ServerMessage,
} from "../shared/protocol.ts";

/** A room with nobody connected for this long is deleted. */
const IDLE_MS = 6 * 60 * 60 * 1000;

interface Player {
  name: string;
  /** Proves who owns the seat. Never sent to anyone else. */
  token: string;
}
interface Saved {
  code: string;
  board: BoardId;
  host: Seat | null;
  players: (Player | null)[];
}

/**
 * One game room. Everything that matters is in `saved` and written to storage on every change, because a deploy or
 * hibernation can drop memory at any time. A socket's attachment holds the seat it plays, or null before it joins.
 */
export class Room extends DurableObject {
  private saved: Saved | undefined = this.ctx.storage.kv.get<Saved>("room");

  /** False if the code is already taken. */
  async create(code: string): Promise<boolean> {
    if (this.saved) return false;
    this.save({ code, board: "styx", host: null, players: [null, null, null, null] });
    await this.ctx.storage.setAlarm(Date.now() + IDLE_MS);
    return true;
  }

  view(): RoomView | null {
    const room = this.saved;
    if (!room) return null;
    return {
      code: room.code,
      board: room.board,
      host: room.host,
      players: SEATS.map((seat) => {
        const player = room.players[seat];
        return player ? { name: player.name, connected: this.socketOf(seat) !== undefined } : null;
      }),
    };
  }

  override async fetch(): Promise<Response> {
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment(null);
    return new Response(null, { status: 101, webSocket: client });
  }

  override webSocketMessage(socket: WebSocket, raw: string | ArrayBuffer): void {
    const room = this.saved;
    // Reported here because a browser cannot read why an upgrade failed, or a close sent during one.
    if (!room) return socket.close(CLOSE.missing, "No such room");
    const message = parseClientMessage(raw);
    if (!message) return socket.close(CLOSE.invalid, "Invalid message");
    const seat = seatOf(socket);
    if (message.type === "join") {
      if (seat === null) this.join(socket, room, message);
      return;
    }
    if (seat === null) return socket.close(CLOSE.invalid, "Join first");
    if (message.type === "pickBoard") {
      if (seat === room.host) this.save({ ...room, board: message.board });
    } else this.pickHero(socket, room, seat, message.seat);
    this.broadcast();
  }

  override webSocketClose(socket: WebSocket): void {
    const seat = seatOf(socket);
    socket.serializeAttachment(null);
    const room = this.saved;
    if (!room || seat === null) return;
    if (room.host === seat) {
      this.save({ ...room, host: SEATS.find((s) => this.socketOf(s) !== undefined) ?? seat });
    }
    this.broadcast();
  }

  override async alarm(): Promise<void> {
    if (this.ctx.getWebSockets().length > 0) return this.ctx.storage.setAlarm(Date.now() + IDLE_MS);
    this.saved = undefined;
    await this.ctx.storage.deleteAll();
  }

  private join(socket: WebSocket, room: Saved, { name, token }: Extract<ClientMessage, { type: "join" }>): void {
    const own = token === undefined ? undefined : SEATS.find((s) => room.players[s]?.token === token);
    // In the lobby, a newcomer may take over the seat of someone who left.
    const seat = own ?? SEATS.find((s) => !room.players[s]) ?? SEATS.find((s) => this.socketOf(s) === undefined);
    if (seat === undefined) return socket.close(CLOSE.full, "Room is full");

    const old = this.socketOf(seat);
    old?.serializeAttachment(null);
    old?.close(CLOSE.replaced, "Joined from another tab");

    const returning = own === undefined ? null : room.players[own];
    const player: Player = { name, token: returning?.token ?? crypto.randomUUID() };
    socket.serializeAttachment(seat);
    const hostHere = room.host !== null && this.socketOf(room.host) !== undefined;
    this.save({ ...room, host: hostHere ? room.host : seat, players: room.players.with(seat, player) });
    send(socket, { type: "seated", seat, token: player.token });
    this.broadcast();
  }

  /** Heroes belong to seats, so picking one moves the player to that seat. */
  private pickHero(socket: WebSocket, room: Saved, from: Seat, to: Seat): void {
    if (from === to || this.socketOf(to) !== undefined) return;
    const player = room.players[from];
    if (!player) return;
    socket.serializeAttachment(to);
    this.save({
      ...room,
      host: room.host === from ? to : room.host,
      players: room.players.with(to, player).with(from, room.players[to] ?? null),
    });
    send(socket, { type: "seated", seat: to, token: player.token });
  }

  private socketOf(seat: Seat): WebSocket | undefined {
    return this.ctx.getWebSockets().find((s) => s.readyState === WebSocket.OPEN && seatOf(s) === seat);
  }

  private save(room: Saved): void {
    this.ctx.storage.kv.put("room", room);
    this.saved = room;
  }

  private broadcast(): void {
    const room = this.view();
    if (!room) return;
    for (const socket of this.ctx.getWebSockets()) {
      if (socket.readyState === WebSocket.OPEN && seatOf(socket) !== null) send(socket, { type: "room", room });
    }
  }
}

// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- only this file writes attachments
const seatOf = (socket: WebSocket): Seat | null => socket.deserializeAttachment() as Seat | null;
const send = (socket: WebSocket, message: ServerMessage): void => socket.send(JSON.stringify(message));
