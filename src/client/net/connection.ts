import { signal } from "@preact/signals";
import ReconnectingWebSocket from "partysocket/ws";
import type { Seat } from "../../shared/heroes.ts";
import { CLOSE, type ClientMessage, type RoomView, type ServerMessage } from "../../shared/protocol.ts";
import { read, write } from "../storage.ts";

export type Status = "connecting" | "open" | "full" | "replaced" | "invalid" | "missing";

export const status = signal<Status>("connecting");
export const room = signal<RoomView | null>(null);
export const mySeat = signal<Seat | null>(null);

let socket: ReconnectingWebSocket | null = null;

/** Joins a room and keeps rejoining the same seat until `disconnect`, or until the server says to stop. */
export function connect(code: string, name: string): void {
  disconnect();
  const url = `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/rooms/${code}/socket`;
  const ws = new ReconnectingWebSocket(url, [], { minReconnectionDelay: 500, maxReconnectionDelay: 5000 });
  socket = ws;
  const tokenKey = `seat:${code}`;
  ws.addEventListener("open", () => {
    ws.send(JSON.stringify({ type: "join", name, token: read(tokenKey) } satisfies ClientMessage));
  });
  ws.addEventListener("message", (event) => {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- our own server wrote it, from this same type
    const message = JSON.parse(String(event.data)) as ServerMessage;
    if (message.type === "seated") {
      write(tokenKey, message.token);
      mySeat.value = message.seat;
    } else {
      room.value = message.room;
      status.value = "open";
    }
  });
  ws.addEventListener("close", (event) => {
    if (socket !== ws) return;
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- CLOSE is a constant, so its keys are known
    const final = (Object.keys(CLOSE) as (keyof typeof CLOSE)[]).find((reason) => CLOSE[reason] === event.code);
    status.value = final ?? "connecting";
    if (final) ws.close();
  });
}

export function disconnect(): void {
  const ws = socket;
  socket = null;
  ws?.close();
  status.value = "connecting";
  room.value = mySeat.value = null;
}

/** Dropped while offline: by the time it could arrive, the room may have moved on. */
export function send(message: ClientMessage): void {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
}
