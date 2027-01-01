import { useState } from "preact/hooks";
import type { Action } from "../../../shared/board/actions.ts";
import { ECONOMY } from "../../../shared/board/economy.ts";
import {
  rivals,
  shrineAt,
  shrinesOf,
  type MatchState,
  type Trade,
  type TradeSide,
} from "../../../shared/board/match.ts";
import { PACE } from "../../../shared/board/pace.ts";
import { shrineWorth } from "../../../shared/board/spaces.ts";
import { tradeFits } from "../../../shared/board/trade.ts";
import { HEROES, type Seat } from "../../../shared/heroes.ts";
import { NAMES } from "../../../shared/names.ts";
import type { RoomView } from "../../../shared/protocol.ts";
import { godOf } from "../../match/cards.ts";
import { isMe, nameOf, who, whom, whose } from "../../match/people.ts";
import { canAnswer, outcome } from "../../match/trades.ts";
import { Clock } from "./clock.tsx";
import { Face, Icon } from "./icon.tsx";
import "./trade.css";

interface CardProps {
  match: MatchState;
  trade: Trade;
  /** What the other player just answered, shown before it happens. */
  picked: Action | null;
  mine: boolean;
  closesAt: number | null;
  onPick: (action: Action) => void;
  onCounter: () => void;
}

/** An offer waiting for an answer. Only the player it was made to can click it, but everyone sees all of it. */
export function TradeCard({ match, trade, picked, mine, closesAt, onPick, onCounter }: CardProps) {
  const { from, to, give, take } = trade;
  const isCounter = from !== match.turn;
  const toMe = isMe(to);
  return (
    <section
      class={mine ? "card trade" : "card trade watching"}
      style={{ "--c": HEROES[from].color, "--h": HEROES[to].color }}
      aria-label="Trade"
    >
      {!mine && (
        <p class="who">
          <Face seat={to} />
          {picked ? `${who(to)} answered` : `${nameOf(to)} is deciding`}
          {closesAt !== null && <Clock closesAt={closesAt} total={PACE.answer} />}
        </p>
      )}
      <h2>{picked ? answerText(to, picked) : cardTitle(trade, isCounter)}</h2>
      <div class="sides">
        <Goods match={match} side={give} title={toMe ? "You get" : gives(from)} seat={toMe ? to : from} />
        <Goods match={match} side={take} title={gives(to)} seat={toMe ? from : to} />
      </div>
      <Changes match={match} trade={trade} />
      {mine && (
        <div class="answers">
          <button type="button" class="big plain" onClick={() => onPick({ kind: "decline" })}>
            Decline
          </button>
          {!isCounter && (
            <button type="button" class="big plain" onClick={onCounter}>
              Counter
            </button>
          )}
          <button type="button" class="big" onClick={() => onPick({ kind: "accept" })}>
            Accept
          </button>
        </div>
      )}
    </section>
  );
}

const gives = (seat: Seat): string => (isMe(seat) ? "You give" : `${nameOf(seat)} gives`);
const verb = (seat: Seat, word: string): string => `${who(seat)} ${isMe(seat) ? word : `${word}s`}`;
const cardTitle = ({ from, to }: Trade, isCounter: boolean): string =>
  isCounter ? `${verb(from, "counter")} ${whose(to)} offer` : `${verb(from, "offer")} ${whom(to)} a trade`;

function answerText(seat: Seat, { kind }: Action): string {
  if (kind === "accept") return `${who(seat)} accepted`;
  return kind === "counter" ? `${who(seat)} wants something else` : `${who(seat)} declined`;
}

function Goods({ match, side, title, seat }: { match: MatchState; side: TradeSide; title: string; seat: Seat }) {
  const { spaces, money } = side;
  return (
    <div style={{ "--h": HEROES[seat].color }}>
      <h3>{title}</h3>
      {spaces.length > 0 && (
        <ul class={shrineClass(spaces)}>
          {spaces.map((space) => (
            <li key={space} class="option lit" style={{ "--o": godOf(match, space).color }}>
              <Shrine match={match} space={space} />
            </li>
          ))}
        </ul>
      )}
      {(money > 0 || spaces.length === 0) && (
        <p class="sum-of-money">
          {money > 0 ? <b>{money}</b> : "Nothing"} {money > 0 && NAMES.money.many}
        </p>
      )}
    </div>
  );
}

/** Two short columns when there are too many for one. */
const shrineClass = (spaces: readonly number[]): string => (spaces.length > 3 ? "options many" : "options");

function Shrine({ match, space }: { match: MatchState; space: number }) {
  const shrine = shrineAt(match, space);
  return (
    <>
      <Icon glyph={godOf(match, space).glyph} />
      <b>{NAMES.boards[match.board].gods[shrine.side]}</b>
      {shrine.level === 2 && <em>Temple</em>}
      <span>{shrineWorth(shrine)}</span>
    </>
  );
}

function Changes({ match, trade }: { match: MatchState; trade: Trade }) {
  const { sets, tolls, worths } = outcome(match, trade);
  return (
    <>
      <div class="changes">
        {sets.map(({ side, text }) => (
          <p key={text} class="set" style={{ "--s": sideColor(match, side) }}>
            {text}
          </p>
        ))}
        {tolls.length > 0 && (
          <table class="tolls">
            <thead>
              <tr>
                <th>Toll</th>
                <th>Now</th>
                <th>After</th>
              </tr>
            </thead>
            <tbody>
              {tolls.map(({ space, owner, now, after }) => (
                <tr key={space}>
                  <th>
                    <Icon {...godOf(match, space)} /> {NAMES.boards[match.board].gods[shrineAt(match, space).side]}{" "}
                    <small>{owner}</small>
                  </th>
                  <td>{now}</td>
                  <td class={after > now ? "up" : after < now ? "down" : ""}>{after}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <p class="worths">
        {worths.map(({ seat, now, after }) => (
          <span key={seat}>
            {isMe(seat) ? "Your" : whose(seat)} worth{" "}
            <b>
              {now} → {after}
            </b>
          </span>
        ))}
      </p>
    </>
  );
}
const sideColor = (match: MatchState, side: number): string =>
  godOf(
    match,
    match.spaces.findIndex((s) => s.kind === "shrine" && s.side === side),
  ).color;

interface BuilderProps {
  match: MatchState;
  view: RoomView;
  /** What it opens with. A counter starts as the offer it answers. */
  start: Trade;
  counter: boolean;
  onSend: (trade: Trade) => void;
  onCancel: () => void;
}

const NOTHING: TradeSide = { spaces: [], money: 0 };

export function TradeBuilder({ match, view, start, counter, onSend, onCancel }: BuilderProps) {
  const [trade, setTrade] = useState(start);
  const { from, to, give, take } = trade;
  const fits = tradeFits(match, trade);
  // a counter waits for a player who dropped
  const here = counter || canAnswer(view, to);
  return (
    <section class="card trade" style={{ "--c": "#ffd46a" }} aria-label={counter ? "Counter" : "Offer a trade"}>
      <h2>{counter ? `Counter ${whose(to)} offer` : "Offer a trade"}</h2>
      {!counter && (
        <div class="rivals">
          {rivals(match, from).map((seat) => (
            <button
              key={seat}
              type="button"
              class={seat === to ? "option lit" : "option"}
              disabled={!canAnswer(view, seat)}
              aria-pressed={seat === to}
              style={{ "--o": HEROES[seat].color }}
              onClick={() => setTrade({ ...trade, to: seat, take: NOTHING })}
            >
              <Face seat={seat} />
              <b>{nameOf(seat)}</b>
              <span>{canAnswer(view, seat) ? match.players[seat].money : "Away"}</span>
            </button>
          ))}
        </div>
      )}
      <div class="sides">
        <Picker match={match} seat={from} side={give} onChange={(side) => setTrade({ ...trade, give: side })} />
        <Picker key={to} match={match} seat={to} side={take} onChange={(side) => setTrade({ ...trade, take: side })} />
      </div>
      {fits ? (
        <Changes match={match} trade={trade} />
      ) : (
        <p class="hint">Pick shrines, money or both, on either side.</p>
      )}
      <div class="answers">
        <button type="button" class="big plain" onClick={onCancel}>
          {counter ? "Back" : "Cancel"}
        </button>
        <button type="button" class="big send" disabled={!fits || !here} onClick={() => onSend(trade)}>
          {here ? `Send to ${nameOf(to)}` : `${nameOf(to)} is away`}
        </button>
      </div>
    </section>
  );
}

interface PickerProps {
  match: MatchState;
  seat: Seat;
  side: TradeSide;
  onChange: (side: TradeSide) => void;
}
function Picker({ match, seat, side, onChange }: PickerProps) {
  const { spaces, money } = side;
  const owned = shrinesOf(match, seat);
  const most = match.players[seat].money;
  const setMoney = (to: number): void => onChange({ spaces, money: Math.min(most, Math.max(0, to)) });
  const toggle = (space: number): void =>
    onChange({ spaces: spaces.includes(space) ? spaces.filter((s) => s !== space) : [...spaces, space], money });
  const step = ECONOMY.tradeStep;
  return (
    <div role="group" aria-label={gives(seat)} style={{ "--h": HEROES[seat].color }}>
      <h3>{gives(seat)}</h3>
      <div class={shrineClass(owned)}>
        {owned.map((space) => (
          <button
            key={space}
            type="button"
            class={spaces.includes(space) ? "option lit" : "option"}
            aria-pressed={spaces.includes(space)}
            style={{ "--o": godOf(match, space).color }}
            onClick={() => toggle(space)}
          >
            <Shrine match={match} space={space} />
          </button>
        ))}
        {owned.length === 0 && <p class="hint">No shrines</p>}
      </div>
      <div class="money-picker">
        <span>Money</span>
        <button type="button" aria-label={`${step} less`} disabled={money === 0} onClick={() => setMoney(money - step)}>
          −
        </button>
        <b>{money}</b>
        <button
          type="button"
          aria-label={`${step} more`}
          disabled={money >= most}
          onClick={() => setMoney(money + step)}
        >
          +
        </button>
        <small>of {most}</small>
        <input
          type="range"
          aria-label="Money"
          min={0}
          max={most}
          step={step}
          value={money}
          disabled={most === 0}
          onInput={(e) => setMoney(e.currentTarget.valueAsNumber)}
        />
      </div>
    </div>
  );
}
