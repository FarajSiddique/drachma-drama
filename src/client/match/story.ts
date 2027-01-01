import type { MatchEvent, PaidFor } from "../../shared/board/events.ts";
import { shrineAt, type MatchState } from "../../shared/board/match.ts";
import { templeCost } from "../../shared/board/spaces.ts";
import type { Seat } from "../../shared/heroes.ts";
import { NAMES } from "../../shared/names.ts";
import type { Choice } from "../../shared/protocol.ts";
import { possessive } from "./people.ts";

/** A sentence for the feed. A seat number becomes that player's name, or "you". */
export interface Line {
  parts: readonly (string | { seat: Seat })[];
}

/** Text and players, taking turns: line`${seat} rolled 8`. */
function line(text: TemplateStringsArray, ...values: (string | number | { seat: Seat })[]): Line {
  const parts = text.flatMap((t, i) => {
    const value = values[i];
    return value === undefined ? [t] : [t, typeof value === "number" ? String(value) : value];
  });
  return { parts: parts.filter((p) => p !== "") };
}
const at = (seat: Seat): { seat: Seat } => ({ seat });

export const shrineName = (match: MatchState, space: number): string =>
  `${possessive(NAMES.boards[match.board].gods[shrineAt(match, space).side] ?? "")} shrine`;

export function choiceLine({ seat, action, by }: Choice, { phase, ...match }: MatchState): Line | null {
  const trade = tradeLine({ seat, action, by }, phase);
  if (trade) return trade;
  if (by === "clock") return line`Time ran out, so a bot chose for ${at(seat)}`;
  if (action.kind !== "pass") return null;
  if (phase.kind === "buy") {
    return line`${at(seat)} left ${shrineName({ phase, ...match }, phase.space)} unclaimed`;
  }
  return line`${at(seat)} did not raise a temple`;
}

function tradeLine({ seat, action, by }: Choice, phase: MatchState["phase"]): Line | null {
  if (action.kind === "offer") return line`${at(seat)} offered ${at(action.to)} a trade`;
  if (phase.kind !== "trade") return null;
  const { from } = phase.trade;
  if (by === "clock") return line`${at(seat)} did not answer ${at(from)} in time`;
  if (action.kind === "counter") return line`${at(seat)} asked ${at(from)} for a different trade`;
  return action.kind === "accept"
    ? line`${at(seat)} accepted the trade with ${at(from)}`
    : line`${at(seat)} declined the trade with ${at(from)}`;
}

type Kind = MatchEvent["kind"];
type Teller<K extends Kind> = (event: Extract<MatchEvent, { kind: K }>, match: MatchState) => Line | null;
const nothing = (): null => null;

const LINES: { [K in Kind]: Teller<K> } = {
  turn: nothing,
  moved: nothing,
  waiting: nothing,
  rolled: ({ seat, dice, bonus }) => {
    const total = dice[0] + dice[1] + bonus;
    return bonus > 0 ? line`${at(seat)} rolled ${total} with ${NAMES.boons.swift}` : line`${at(seat)} rolled ${total}`;
  },
  swapped: (e) => line`${at(e.seat)} traded places with ${at(e.with)}`,
  paid: ({ from, to, amount, why }) => {
    if (HAS_OWN_LINE.has(why)) return null;
    if (from === null) return to === null ? null : receivedLine(to, amount, why);
    if (to === null) return line`${at(from)} paid ${amount}`;
    if (why === "thief") return line`${at(to)} robbed ${at(from)} of ${amount}`;
    return line`${at(from)} paid ${at(to)} ${amount}`;
  },
  claimed: ({ seat, space }, match) =>
    line`${at(seat)} claimed ${shrineName(match, space)} for ${shrineAt(match, space).price}`,
  raised: ({ seat, space }, match) =>
    line`${at(seat)} raised ${shrineName(match, space)} into a temple for ${templeCost(shrineAt(match, space))}`,
  handedOver: ({ from, to, space }, match) =>
    to === null
      ? line`${at(from)} gave up ${shrineName(match, space)}`
      : line`${at(from)} handed ${shrineName(match, space)} to ${at(to)}`,
  fate: ({ seat, card }) => line`${at(seat)} drew ${NAMES.fates[card]}`,
  boonGained: ({ seat, boon }) => line`${at(seat)} took ${NAMES.boons[boon]}`,
  boonUsed: ({ seat, boon }) => (boon === "ward" ? line`${at(seat)} used ${NAMES.boons.ward} and paid nothing` : null),
  duel: ({ winner, owner, challenger }) =>
    line`${at(winner)} beat ${at(winner === owner ? challenger : owner)} in a duel`,
  eliminated: ({ seat }) => line`${at(seat)} went out and became a shade`,
  minigameEnded: ({ ranking: [first], id }) =>
    first === undefined ? null : line`${at(first)} won ${NAMES.minigames[id]}`,
};
/** Payments that come with another event, which says it better. */
const HAS_OWN_LINE: ReadonlySet<PaidFor> = new Set(["shrine", "temple", "boon", "minigame"]);

function receivedLine(to: Seat, amount: number, why: PaidFor): Line {
  if (why === "gate") return line`${at(to)} reached the gate and collected ${amount}`;
  if (why === "gift") return line`${at(to)} received the prize of ${amount}`;
  return line`${at(to)} received ${amount}`;
}

/** Null for events that say nothing new, because another line or the board already does. */
export function eventLine(event: MatchEvent, match: MatchState): Line | null {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- LINES is keyed by the event's own kind
  return (LINES[event.kind] as Teller<Kind>)(event, match);
}
