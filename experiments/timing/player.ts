import { TICK_RATE } from "../../src/shared/minigames/minigame.ts";
import { Gaps } from "./gaps.ts";
import type { ToClient, ToServer } from "./protocol.ts";

type Snapshot = Extract<ToClient, { type: "snapshot" }>;

/** A wait of more than 100 ms between two snapshots. */
export interface Hitch {
  from: number;
  to: number;
}

/** One connection to a timing room. Runs in the browser page and in measure.ts. */
export class PlayerLink {
  /** Message to the server and straight back. */
  readonly ping = new Gaps();
  /** Sending an input until a snapshot that includes it arrives. This is the lag a player would feel. */
  readonly input = new Gaps();
  /** Time between snapshots arriving. */
  readonly gaps = new Gaps();
  readonly hitches: Hitch[] = [];
  seat = -1;
  snapshot: Snapshot | null = null;
  closed: { code: number; reason: string } | null = null;

  private readonly socket: WebSocket;
  private readonly sent = new Map<number, number>();
  private seq = 0;
  private last = 0;
  private ticks = 0;
  private readonly timer: ReturnType<typeof setInterval>;

  /** `paused` skips timing while a tab is hidden, because browsers slow those down. */
  constructor(url: string, steer: () => [number, number], paused: () => boolean = () => false) {
    this.socket = new WebSocket(url);
    this.socket.addEventListener("message", (event) => this.receive(JSON.parse(event.data as string), paused()));
    this.socket.addEventListener("close", ({ code, reason }) => {
      this.closed = { code, reason };
      clearInterval(this.timer);
    });
    this.timer = setInterval(() => {
      if (this.seat === -1) return;
      const [x, y] = steer();
      this.sent.set(++this.seq, performance.now());
      this.send({ type: "input", seq: this.seq, x: Math.sign(x) as -1 | 0 | 1, y: Math.sign(y) as -1 | 0 | 1 });
      if (++this.ticks % TICK_RATE === 0) this.send({ type: "ping", at: performance.now() });
      if (this.ticks % (TICK_RATE * 3) === 0) this.report();
    }, 1000 / TICK_RATE);
  }

  report(): void {
    this.send({
      type: "report",
      ping: this.ping.summary(),
      input: this.input.summary(),
      gaps: this.gaps.summary(),
    });
  }

  close(): void {
    this.socket.close();
  }

  private receive(message: ToClient, paused: boolean): void {
    const now = performance.now();
    if (message.type === "seat") this.seat = message.seat;
    else if (message.type === "pong") {
      if (!paused) this.ping.add(now - message.at);
    } else {
      this.snapshot = message;
      const seq = message.dots[this.seat]?.seq ?? 0;
      const sent = this.sent.get(seq);
      for (const key of this.sent.keys()) if (key <= seq) this.sent.delete(key);
      if (paused) {
        this.last = 0;
        return;
      }
      if (sent !== undefined) this.input.add(now - sent);
      if (this.last) {
        const gap = now - this.last;
        this.gaps.add(gap);
        if (gap > 100) this.hitches.push({ from: this.last, to: now });
      }
      this.last = now;
    }
  }

  private send(message: ToServer): void {
    if (this.socket.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(message));
  }
}
