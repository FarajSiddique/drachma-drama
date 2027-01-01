import { useState } from "preact/hooks";
import type { Action } from "../../../shared/board/actions.ts";
import type { MatchState } from "../../../shared/board/match.ts";
import { choiceMs } from "../../../shared/board/pace.ts";
import { settlesDebt } from "../../../shared/board/rules.ts";
import { HEROES, type Seat } from "../../../shared/heroes.ts";
import type { Card, Option } from "../../match/cards.ts";
import { isMe, nameOf } from "../../match/people.ts";
import { Clock } from "./clock.tsx";
import { Face, Icon } from "./icon.tsx";

interface Props {
  card: Card;
  match: MatchState;
  seat: Seat;
  /** What was just picked by someone else, lit up before it happens. */
  picked: Action | null;
  closesAt: number | null;
  onPick: (action: Action) => void;
}

/** The real card for whoever is choosing. Everyone else sees the same one, smaller, and cannot click it. */
export function ChoiceCard({ card, match, seat, picked, closesAt, onPick }: Props) {
  const mine = isMe(seat);
  const [chosen, setChosen] = useState<readonly number[]>([]);
  const lit = (o: Option): boolean => {
    if (picked === null) return o.space !== undefined && chosen.includes(o.space);
    if (picked.kind === "handOver") return o.space !== undefined && picked.spaces.includes(o.space);
    return JSON.stringify(picked) === JSON.stringify(o.action);
  };
  const click = ({ space, action }: Option): void => {
    if (space === undefined) onPick(action);
    else setChosen(chosen.includes(space) ? chosen.filter((s) => s !== space) : [...chosen, space]);
  };
  const wide = card.options.length > 5;

  return (
    <section
      class={["card", !mine && "watching", wide && "wide"].filter(Boolean).join(" ")}
      style={{ "--c": card.color, "--h": HEROES[seat].color }}
      aria-label={card.title}
    >
      {mine ? (
        <div class="sigil">
          <Icon glyph={card.glyph} />
        </div>
      ) : (
        <p class="who">
          <Face seat={seat} />
          {picked ? `${nameOf(seat)} has chosen` : `${nameOf(seat)} is choosing`}
          {closesAt !== null && <Clock closesAt={closesAt} total={choiceMs(match.phase)} />}
        </p>
      )}
      <h2>{card.title}</h2>
      <p>{card.text}</p>
      {card.facts.length > 0 && (
        <dl>
          {card.facts.map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}
      <div class="options">
        {card.options.map((o) => (
          <button
            key={JSON.stringify(o.action)}
            type="button"
            class={lit(o) ? "option lit" : "option"}
            disabled={!mine || picked !== null}
            aria-pressed={o.space === undefined ? undefined : lit(o)}
            style={{ "--o": o.color }}
            onClick={() => click(o)}
          >
            {o.glyph && <Icon glyph={o.glyph} />}
            <b>{o.label}</b>
            {o.tag && <em>{o.tag}</em>}
            <span>{o.hint}</span>
          </button>
        ))}
      </div>
      {mine && picked === null && card.owed !== undefined && (
        <HandOver
          owed={card.owed}
          options={card.options.filter(lit)}
          settles={settlesDebt(match, chosen)}
          onDone={() => onPick({ kind: "handOver", spaces: [...chosen] })}
        />
      )}
    </section>
  );
}

interface HandOverProps {
  owed: number;
  options: readonly Option[];
  settles: boolean;
  onDone: () => void;
}
function HandOver({ owed, options, settles, onDone }: HandOverProps) {
  const total = options.reduce((sum, o) => sum + Number(o.hint), 0);
  // The rules refuse gifts to the creditor, so say why the button is off.
  const extra = total >= owed && !settles;
  return (
    <>
      <p class="sum">
        <span>{extra ? "More than you need to give" : "Handing over"}</span>
        <span>
          {total} of {owed}
        </span>
      </p>
      <button type="button" class="big" disabled={!settles} onClick={onDone}>
        {options.length === 1 ? "Hand over 1 shrine" : `Hand over ${options.length} shrines`}
      </button>
    </>
  );
}
