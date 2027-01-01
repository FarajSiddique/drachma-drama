import { DurableObject } from "cloudflare:workers";
import { tradingBot } from "../shared/board/bot-trade.ts";
import { botAction } from "../shared/board/bot.ts";
import { actor } from "../shared/board/match.ts";
import { PACE, playedMs } from "../shared/board/pace.ts";
import { createMatch, finishMinigame, play, type Played } from "../shared/board/rules.ts";
import { PLAYABLE_BOARDS } from "../shared/boards/boards.ts";
import { SEATS, type Seat } from "../shared/heroes.ts";
import {
  CLOSE,
  parseClientMessage,
  type Choice,
  type ClientMessage,
  type Moment,
  type RoomView,
  type ServerMessage,
} from "../shared/protocol.ts";
import { Round } from "./round.ts";
import {
  closesAt,
  IDLE_MS,
  nextAlarm,
  nextMove,
  restartClock,
  ROUND_MS,
  withCovers,
  type Player,
  type Playing,
  type Saved,
} from "./saved.ts";

type Message<T extends ClientMessage["type"]> = Extract<ClientMessage, { type: T }>;

/**
 * One game room. Everything that matters is in `saved` and written to storage on every change, because a deploy or
 * hibernation can drop memory at any time. A socket's attachment holds the seat it plays, or null before it joins.
 */
export class Room extends DurableObject {
  private saved: Saved | undefined = this.ctx.storage.kv.get<Saved>("room");
  /** The minigame being played. Only in memory, so a restart starts it again. */
  private round: Round | null = null;

  /** False if the code is already taken. */
  async create(code: string): Promise<boolean> {
    if (this.saved) return false;
    const players = SEATS.map(() => null);
    this.save({ code, board: "styx", host: null, players, playing: null, emptyFrom: Date.now() });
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
        if (!player) return null;
        const covered = room.playing !== null && player.away?.covered === true;
        return { name: player.name, connected: this.isHere(seat), covered };
      }),
      playing: room.playing !== null,
      building: room.playing?.building ? room.playing.step : null,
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
    } else if (seat === null) socket.close(CLOSE.invalid, "Join first");
    else if (message.type === "input") this.currentRound(room)?.press(seat, message);
    else if (message.type === "ready") this.currentRound(room)?.setReady(seat);
    else if (message.type === "act") this.act(socket, room, seat, message);
    else if (message.type === "building") this.setBuilding(room, seat, message);
    else if (message.type === "leave") this.leave(socket, room, seat);
    else this.setUp(socket, room, seat, message);
  }

  override webSocketClose(socket: WebSocket): void {
    const room = this.saved;
    const seat = seatOf(socket);
    socket.serializeAttachment(null);
    if (room && seat !== null) this.left(room, seat);
  }

  override async alarm(): Promise<void> {
    const now = Date.now();
    if (!this.saved) return;
    const { emptyFrom } = this.saved;
    if (emptyFrom !== null && emptyFrom + IDLE_MS <= now) {
      this.saved = undefined;
      return this.ctx.storage.deleteAll();
    }
    this.refresh(this.saved, now);
    this.broadcastRoom();
    const { saved } = this;
    const { playing } = saved;
    const move = playing && nextMove(saved, playing);
    if (!playing || !move || move.at > now) return;

    const { match } = playing;
    const seat = actor(match);
    const ownSeat = seat !== null && saved.players[seat] === null;
    const action = ownSeat ? tradingBot(match, Math.random, this.traders(saved)) : botAction(match, Math.random);
    if (seat === null || action === null) this.startRound(saved, playing, now);
    else this.advance(saved, playing, play(match, seat, action, Math.random), { seat, action, by: move.by });
  }

  private join(socket: WebSocket, room: Saved, { name, token }: Message<"join">): void {
    const own = token === undefined ? undefined : SEATS.find((s) => room.players[s]?.token === token);
    if (room.playing && own === undefined) return socket.close(CLOSE.started, "The match has started");
    const seat = own ?? this.freeSeat(room);
    if (seat === undefined) return socket.close(CLOSE.full, "Room is full");

    const old = this.socketOf(seat);
    old?.serializeAttachment(null);
    old?.close(CLOSE.replaced, "Joined from another tab");

    const player: Player = { name, token: own === undefined || !token ? crypto.randomUUID() : token, away: null };
    const host = room.host !== null && this.isHere(room.host) ? room.host : seat;
    socket.serializeAttachment(seat);
    const now = Date.now();
    const playing = room.playing && this.resumed(withoutDraft(room.playing, seat), now);
    const saved = this.refresh({ ...room, host, playing, players: room.players.with(seat, player) }, now);
    send(socket, { type: "seated", seat, token: player.token });
    this.broadcastRoom();
    if (saved.playing) this.showMatch(socket, saved, seat, moment(saved.playing, now));
  }

  /** Someone is back. A round that is still running carries on, but a match that stopped gets a full clock. */
  private resumed(playing: Playing, now: number): Playing {
    return playing.paused && !this.round ? restartClock(playing, now) : playing;
  }

  private showMatch(socket: WebSocket, room: Saved, seat: Seat, present: Moment): void {
    send(socket, { type: "match", ...present });
    const round = this.currentRound(room);
    round?.joined(seat);
    if (round) send(socket, { type: "round", round: round.view() });
  }

  /** The round being played, started again from the Ready screen if a restart lost it. */
  private currentRound(room: Saved): Round | null {
    const { playing } = room;
    const lost = !this.round && playing?.match.phase.kind === "minigame" && playing.retryAt !== null;
    if (lost) this.startRound(room, playing, Date.now());
    return this.round;
  }

  private startRound(room: Saved, playing: Playing, now: number): void {
    this.save({ ...room, playing: { ...playing, retryAt: now + ROUND_MS } });
    this.round ??= new Round({
      isHere: (seat) => this.isHere(seat),
      hasPlayer: (seat) => {
        const player = this.saved?.players[seat];
        return player ? !player.away?.covered : false;
      },
      show: (round) => this.broadcast({ type: "round", round }),
      finish: (places) => this.finishRound(places.map((p) => p.seat)),
    });
  }

  private finishRound(ranking: readonly Seat[]): void {
    this.round = null;
    const { saved } = this;
    if (!saved?.playing) return;
    this.advance(saved, saved.playing, finishMinigame(saved.playing.match, ranking, Math.random), null);
  }

  /** In the lobby, a newcomer may take over the seat of someone who left. */
  private freeSeat(room: Saved): Seat | undefined {
    return SEATS.find((s) => !room.players[s]) ?? SEATS.find((s) => !this.isHere(s));
  }

  /** Everything done from the lobby, and going back to it. */
  private setUp(
    socket: WebSocket,
    room: Saved,
    seat: Seat,
    message: Message<"pickHero" | "pickBoard" | "start" | "toLobby">,
  ): void {
    if (message.type === "pickHero") {
      if (!room.playing) this.pickHero(socket, room, seat, message.seat);
    } else if (seat !== room.host) return;
    else if (message.type === "toLobby") {
      this.round?.stop();
      this.round = null;
      this.save({ ...room, playing: null });
    } else if (room.playing) return;
    else if (message.type === "start") return this.start(room);
    else if (PLAYABLE_BOARDS.includes(message.board)) this.save({ ...room, board: message.board });
    this.broadcastRoom();
  }

  /** Heroes belong to seats, so picking one moves the player to that seat. */
  private pickHero(socket: WebSocket, room: Saved, from: Seat, to: Seat): void {
    if (from === to || this.isHere(to)) return;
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

  private start(room: Saved): void {
    const now = Date.now();
    const match = createMatch(room.board, Math.random);
    const playing = { match, step: 0, opensAt: now + PACE.start, retryAt: null, building: false, paused: false };
    const players = room.players.map((p) => p && { ...p, away: null });
    this.refresh({ ...room, players, playing }, now);
    this.broadcastRoom();
    this.broadcast({ type: "match", ...moment(playing, now) });
  }

  private act(socket: WebSocket, room: Saved, seat: Seat, { step, action }: Message<"act">): void {
    const { playing } = room;
    if (!playing || step !== playing.step) return;
    const gone = action.kind === "offer" && !this.traders(room).includes(action.to);
    const played = gone ? null : play(playing.match, seat, action, Math.random);
    if (played) this.advance(room, playing, played, { seat, action, by: "player" });
    // Their screen offered something the rules refuse, so show them where the match really is.
    else send(socket, { type: "match", ...moment(playing, Date.now()) });
  }

  /** Who can be sent an offer: bots with a seat of their own, and players who are here to answer it. */
  private traders(room: Saved): Seat[] {
    return SEATS.filter((s) => !room.players[s] || this.isHere(s));
  }

  private setBuilding(room: Saved, seat: Seat, { step, on }: Message<"building">): void {
    const { playing } = room;
    if (!playing || step !== playing.step || actor(playing.match) !== seat || on === playing.building) return;
    this.save({ ...room, playing: { ...playing, building: on } });
    this.broadcastRoom();
  }

  /** Saves what happened, then tells everyone. The next choice opens once their screens have shown it. */
  private advance(room: Saved, before: Playing, played: Played | null, choice: Choice | null): void {
    if (!played) throw new Error(`The rules refused ${JSON.stringify(choice)} in ${before.match.phase.kind}`);
    const now = Date.now();
    const { match, events } = played;
    const opensAt = Math.max(now, before.opensAt) + playedMs(choice?.action ?? null, events);
    const playing = restartClock({ ...before, match, step: before.step + 1 }, opensAt);
    // Bots can finish a round after everyone has gone, and then the match has to pause.
    this.refresh({ ...room, playing }, now);
    this.broadcast({ type: "played", choice, events, ...moment(playing, now) });
  }

  private leave(socket: WebSocket, room: Saved, seat: Seat): void {
    const player = room.players[seat];
    socket.serializeAttachment(null);
    socket.close(1000, "Left");
    if (!player) return;
    this.left(
      { ...room, players: room.players.with(seat, { ...player, away: { from: Date.now(), covered: true } }) },
      seat,
    );
  }

  private left(room: Saved, seat: Seat): void {
    const next = SEATS.find((s) => this.isHere(s));
    const host = room.host === seat ? (next ?? seat) : room.host;
    const playing = room.playing && withoutDraft(room.playing, seat);
    this.refresh({ ...room, host, playing }, Date.now());
    this.broadcastRoom();
    this.round?.left();
  }

  /** Saves the room with who is here right now. After a restart, a player may be gone without a close event. */
  private refresh(room: Saved, now: number): Saved {
    const anyone = SEATS.some((s) => this.isHere(s));
    const emptyFrom = anyone ? null : (room.emptyFrom ?? now);
    return this.save(withCovers({ ...room, emptyFrom }, now, (s) => this.isHere(s)));
  }

  private save(room: Saved): Saved {
    this.ctx.storage.kv.put("room", room);
    this.saved = room;
    void this.ctx.storage.setAlarm(nextAlarm(room, Date.now()));
    return room;
  }

  private isHere(seat: Seat): boolean {
    return this.socketOf(seat) !== undefined;
  }

  private socketOf(seat: Seat): WebSocket | undefined {
    return this.ctx.getWebSockets().find((s) => s.readyState === WebSocket.OPEN && seatOf(s) === seat);
  }

  private broadcastRoom(): void {
    const room = this.view();
    if (room) this.broadcast({ type: "room", room });
  }

  private broadcast(message: ServerMessage): void {
    const text = write(message);
    for (const seat of SEATS) this.socketOf(seat)?.send(text);
  }
}

/** The trade this player was building is gone with their page. */
const withoutDraft = (playing: Playing, seat: Seat): Playing =>
  actor(playing.match) === seat ? { ...playing, building: false } : playing;

function moment(playing: Playing, now: number): Moment {
  const { match, step, opensAt } = playing;
  return {
    match,
    step,
    clock: { opensIn: Math.max(0, opensAt - now), closesIn: Math.max(0, closesAt(playing) - now) },
  };
}

// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- only this file writes attachments
const seatOf = (socket: WebSocket): Seat | null => socket.deserializeAttachment() as Seat | null;
const send = (socket: WebSocket, message: ServerMessage): void => socket.send(write(message));
/** Rounding halves the size of a round, which goes out 30 times a second. Nothing else has decimals. */
const write = (message: ServerMessage): string =>
  JSON.stringify(message, (_, value: unknown) => (typeof value === "number" ? Math.round(value * 1000) / 1000 : value));
