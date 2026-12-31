import * as v from "valibot";

/** Where a room can be asked to live. "near" means close to whoever creates it, which is what the game will do. */
export const PLACES = ["near", "enam", "wnam", "weur", "apac"] as const;
export type Place = (typeof PLACES)[number];

const count = v.pipe(v.number(), v.finite(), v.minValue(0));
const summary = v.object({
  count,
  p50: count,
  p95: count,
  p99: count,
  max: count,
  over50: count,
  over100: count,
  over250: count,
});

const Message = v.variant("type", [
  v.object({ type: v.literal("input"), seq: count, x: v.picklist([-1, 0, 1]), y: v.picklist([-1, 0, 1]) }),
  v.object({ type: v.literal("ping"), at: count }),
  v.object({ type: v.literal("report"), ping: summary, input: summary, gaps: summary }),
]);
export type ToServer = v.InferOutput<typeof Message>;
export type PlayerReport = Omit<Extract<ToServer, { type: "report" }>, "type">;

export interface Dot {
  x: number;
  y: number;
  /** Last input the server has used, or -1 for an empty seat. */
  seq: number;
}
export type ToClient =
  { type: "seat"; seat: number } | { type: "pong"; at: number } | { type: "snapshot"; at: number; dots: Dot[] };

export interface RoomReport {
  /** Cloudflare data center the room runs in. */
  colo: string;
  /** Changes if Cloudflare restarts the room, which also clears `ticks`. */
  startedAt: number;
  ticks: number;
  /** What each browser measured, by seat. */
  players: Record<string, PlayerReport>;
}

export function parse(raw: string | ArrayBuffer): ToServer | null {
  if (typeof raw !== "string" || raw.length > 2000) return null;
  try {
    const result = v.safeParse(Message, JSON.parse(raw));
    return result.success ? result.output : null;
  } catch {
    return null;
  }
}
