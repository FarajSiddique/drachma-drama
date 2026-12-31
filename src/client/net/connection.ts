import ReconnectingWebSocket from "partysocket/ws";
import type { Action } from "../../shared/board/actions.ts";
import { CLOSE, type ClientMessage, type ServerMessage } from "../../shared/protocol.ts";
import { jumpTo, open, playNext } from "../match/playback.ts";
import { read, write } from "../storage.ts";
import { mySeat, room, round, status } from "./room.ts";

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
    receive(JSON.parse(String(event.data)) as ServerMessage, tokenKey);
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
  room.value = mySeat.value = round.value = null;
  jumpTo(null);
}

function receive(message: ServerMessage, tokenKey: string): void {
  switch (message.type) {
    case "seated":
      write(tokenKey, message.token);
      mySeat.value = message.seat;
      break;
    case "room":
      room.value = message.room;
      status.value = "open";
      if (!message.room.playing) {
        round.value = null;
        jumpTo(null);
      }
      break;
    case "match":
      round.value = null;
      jumpTo(message);
      break;
    case "played":
      playNext(message, mySeat.value);
      break;
    case "round":
      // Until the arena is drawn there is nothing to get ready for. Bots play, because no input is sent.
      if (message.round.kind === "ready" && round.value?.kind !== "ready") send({ type: "ready" });
      round.value = message.round;
      break;
  }
}

/** False while offline. Not kept for later, because the room may have moved on by then. */
export function send(message: ClientMessage): boolean {
  if (socket?.readyState !== WebSocket.OPEN) return false;
  socket.send(JSON.stringify(message));
  return true;
}

/** Answers the choice on this player's screen, and closes it. */
export function act(action: Action): void {
  const choice = open.value;
  if (choice && send({ type: "act", step: choice.step, action })) open.value = null;
}
