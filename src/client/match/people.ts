import { HEROES, type Seat } from "../../shared/heroes.ts";
import { NAMES } from "../../shared/names.ts";
import { mySeat, room } from "../net/room.ts";

/** A bot in an empty seat goes by its hero's name. */
export const nameOf = (seat: Seat): string =>
  (room.value?.players[seat] ?? null)?.name ?? NAMES.heroes[HEROES[seat].id].name;

export const isMe = (seat: Seat): boolean => seat === mySeat.value;
/** To start a sentence. */
export const who = (seat: Seat): string => (isMe(seat) ? "You" : nameOf(seat));
/** Anywhere else in one. */
export const whom = (seat: Seat): string => (isMe(seat) ? "you" : nameOf(seat));

export const possessive = (name: string): string => (name.endsWith("s") ? `${name}'` : `${name}'s`);
export const whose = (seat: Seat): string => (isMe(seat) ? "your" : possessive(nameOf(seat)));

export const portrait = (seat: Seat): string => `/heroes/${HEROES[seat].id}.webp`;

/** "Ada", "Ada and Ben" or "Ada, Ben and Cleo". */
export const list = (names: readonly string[]): string =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
