import { ECONOMY } from "../../shared/board/economy.ts";
import { rivals, worth, type MatchState, type Trade } from "../../shared/board/match.ts";
import { inFullSet, toll, type Shrine } from "../../shared/board/spaces.ts";
import { afterTrade } from "../../shared/board/trade.ts";
import type { Seat } from "../../shared/heroes.ts";
import { NAMES } from "../../shared/names.ts";
import type { RoomView } from "../../shared/protocol.ts";
import { isMe, who, whose } from "./people.ts";

/** What a trade does to a shrine: a new owner, a new toll, or both. */
export interface TollChange {
  space: number;
  owner: string;
  now: number;
  after: number;
}
export interface Outcome {
  /** Full sets made, broken up or passed on. */
  sets: readonly { side: number; text: string }[];
  tolls: readonly TollChange[];
  /** Everything each player has, money and property. */
  worths: readonly { seat: Seat; now: number; after: number }[];
}

/** Everything both players should know before they agree. */
export function outcome(match: MatchState, trade: Trade): Outcome {
  const next = afterTrade(match, trade);
  const pairs = match.spaces.flatMap((now, space) => {
    const after = next.spaces[space];
    return now.kind === "shrine" && after?.kind === "shrine" ? [{ space, now, after }] : [];
  });
  const tolls = pairs
    .map(({ space, now, after }) => ({
      space,
      owner: ownerText(now, after),
      now: toll(now, match.spaces, match.round),
      after: toll(after, next.spaces, match.round),
    }))
    .filter((t, i) => t.now !== t.after || pairs[i]?.now.owner !== pairs[i]?.after.owner);

  const sets = new Map<number, string>();
  for (const { now, after } of pairs) {
    const god = NAMES.boards[match.board].gods[now.side] ?? "";
    const before = inFullSet(now, match.spaces) ? now.owner : null;
    const holder = inFullSet(after, next.spaces) ? after.owner : null;
    if (before !== holder) sets.set(now.side, setText(god, before, holder));
  }
  const worths = [trade.from, trade.to].map((seat) => ({ seat, now: worth(match, seat), after: worth(next, seat) }));
  return {
    sets: [...sets].map(([side, text]) => ({ side, text })),
    tolls,
    worths: worths.toSorted((a, b) => Number(isMe(b.seat)) - Number(isMe(a.seat))),
  };
}

const RISE = Math.round((ECONOMY.fullSetToll - 1) * 100);
const does = (seat: Seat, word: string): string => `${who(seat)} ${isMe(seat) ? word : `${word}s`}`;

function setText(god: string, before: Seat | null, after: Seat | null): string {
  if (after === null) {
    return before === null ? "" : `${does(before, "break")} up ${god}, so its tolls lose their extra ${RISE}%`;
  }
  if (before === null) return `${does(after, "complete")} ${god}, so its tolls rise by ${RISE}%`;
  return `${does(after, "take")} all of ${god}, and its tolls stay the same`;
}

function ownerText(now: Shrine, after: Shrine): string {
  if (now.owner === null || after.owner === null) return "";
  return now.owner === after.owner ? owned(now.owner) : `${owned(now.owner)} to ${owned(after.owner)}`;
}
/** "yours" stands alone, while a name needs its 's. */
const owned = (seat: Seat): string => (isMe(seat) ? "yours" : whose(seat));

/** The server refuses an offer to someone who is not there to answer it. */
export const canAnswer = (view: RoomView, seat: Seat): boolean => view.players[seat]?.connected ?? true;

export const partners = (match: MatchState, view: RoomView, me: Seat): Seat[] =>
  rivals(match, me).filter((seat) => canAnswer(view, seat));
