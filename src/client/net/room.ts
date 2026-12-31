import { signal } from "@preact/signals";
import type { Seat } from "../../shared/heroes.ts";
import type { CLOSE, RoomView, RoundView } from "../../shared/protocol.ts";

export type Status = "connecting" | "open" | keyof typeof CLOSE;

export const status = signal<Status>("connecting");
export const room = signal<RoomView | null>(null);
export const mySeat = signal<Seat | null>(null);
/** The minigame being played. */
export const round = signal<RoundView | null>(null);
