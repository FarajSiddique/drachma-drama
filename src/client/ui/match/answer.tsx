import { useEffect, useLayoutEffect, useState } from "preact/hooks";
import type { Action } from "../../../shared/board/actions.ts";
import { actor, type MatchState, type Trade } from "../../../shared/board/match.ts";
import { turned } from "../../../shared/board/trade.ts";
import type { Seat } from "../../../shared/heroes.ts";
import type { RoomView } from "../../../shared/protocol.ts";
import { cardFor, type Card } from "../../match/cards.ts";
import { isMe } from "../../match/people.ts";
import { open, pick } from "../../match/playback.ts";
import { partners } from "../../match/trades.ts";
import { act, setBuilding } from "../../net/connection.ts";
import { ChoiceCard } from "./choice-card.tsx";
import { TradeBuilder, TradeCard } from "./trade.tsx";

/** What is being waited for, as far as this screen has shown it. */
export interface Choosing {
  seat: Seat;
  mine: boolean;
  /** Null for a roll, which has a button instead, and for a trade, which has its own card. */
  card: Card | null;
  /** Null for a bot, which answers in a moment. */
  closesAt: number | null;
}
export function choosing(match: MatchState, view: RoomView): Choosing | null {
  const seat = actor(match);
  if (seat === null || (!open.value && !pick.value)) return null;
  const player = view.players[seat];
  // Nobody answers a trade for a player who dropped, so that clock runs on.
  const timed = player && (!player.covered || match.phase.kind === "trade");
  return {
    seat,
    mine: isMe(seat) && open.value !== null,
    card: cardFor(match, seat),
    closesAt: open.value && timed ? open.value.closesAt : null,
  };
}

const NOTHING = { spaces: [], money: 0 };

/** The card or button for the current choice, the player's own or the rival's they are watching. */
export function Answer({ choice, match, view }: { choice: Choosing; match: MatchState; view: RoomView }) {
  const { seat, mine, card, closesAt } = choice;
  const { phase } = match;
  const [draft, build] = useDraft(view);
  const [partner] = partners(match, view, seat);
  const mayOffer = phase.kind === "roll" && !phase.offered && partner !== undefined;
  const startOffer = (): void => {
    if (mayOffer) build({ from: seat, to: partner, give: NOTHING, take: NOTHING });
  };
  const myRoll = mine && phase.kind === "roll" && !draft;
  useKeys(myRoll, mine ? card : null, { T: myRoll ? startOffer : null, Escape: draft && (() => build(null)) });
  useTitle(mine);
  if (mine && draft) {
    const counter = phase.kind === "trade";
    return (
      <TradeBuilder
        {...{ match, view, counter }}
        start={draft}
        onCancel={() => build(null)}
        onSend={({ to, give, take }) =>
          act(counter ? { kind: "counter", give, take } : { kind: "offer", to, give, take })
        }
      />
    );
  }
  if (myRoll) {
    return (
      <div class="turn-buttons">
        <button type="button" class="big roll" onClick={() => act({ kind: "roll" })}>
          Roll <kbd>Space</kbd>
        </button>
        <button type="button" class="big roll plain" disabled={!mayOffer} onClick={startOffer}>
          Trade <kbd>T</kbd>
        </button>
      </div>
    );
  }
  const picked = pick.value?.action ?? null;
  if (phase.kind === "trade") {
    const { trade } = phase;
    return (
      <TradeCard {...{ match, trade, mine, picked, closesAt }} onPick={act} onCounter={() => build(turned(trade))} />
    );
  }
  if (!card) return null;
  return (
    <ChoiceCard {...{ card, match, seat, picked, closesAt }} key={`${match.round} ${match.phase.kind}`} onPick={act} />
  );
}

/** The trade being built. After a lost connection this can be a later choice than the one it was for, which drops it. */
function useDraft(view: RoomView): [Trade | null, (trade: Trade | null) => void] {
  const step = open.value?.step;
  const [draft, setDraft] = useState<{ step: number | undefined; trade: Trade } | null>(null);
  const build = (trade: Trade | null): void => {
    setDraft(trade && { step, trade });
    if (!trade) setBuilding(false);
  };
  const current = draft && draft.step === step ? draft.trade : null;
  const unannounced = current !== null && view.building !== step;
  // the room forgets it when this player's connection drops
  useEffect(() => {
    if (unannounced) setBuilding(true);
  }, [unannounced]);
  return [current, build];
}

/** Space rolls, and a number picks that option. `others` are keys that do something besides answering. */
function useKeys(myRoll: boolean, card: Card | null, others: Record<string, (() => void) | null>): void {
  // before the button shows, so a key pressed at once is not lost on a slow computer
  useLayoutEffect(() => {
    const actionFor = (key: string): Action | undefined => {
      if (myRoll) return key === " " || key === "Enter" ? { kind: "roll" } : undefined;
      // Shrines are picked one by one, so a number cannot answer that card.
      return card && card.owed === undefined ? card.options.find((_, i) => key === String(i + 1))?.action : undefined;
    };
    const press = (e: KeyboardEvent): void => {
      const modified = e.repeat || e.metaKey || e.ctrlKey || e.altKey;
      if (modified || document.querySelector("dialog[open]")) return;
      // A focused button already answers to Space and Enter.
      const action = document.querySelector("button:focus-visible") ? undefined : actionFor(e.key);
      const other = others[e.key.length === 1 ? e.key.toUpperCase() : e.key];
      if (!action && !other) return;
      e.preventDefault();
      if (action) act(action);
      else other?.();
    };
    addEventListener("keydown", press);
    return () => removeEventListener("keydown", press);
  });
}

/** So a player in another tab can see it is up to them. */
function useTitle(myTurn: boolean): void {
  useEffect(() => {
    const before = document.title;
    if (myTurn) document.title = "Your turn";
    return () => {
      document.title = before;
    };
  }, [myTurn]);
}
