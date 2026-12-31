import type { MatchEvent } from "../../../shared/board/events.ts";
import type { MatchState } from "../../../shared/board/match.ts";
import { ECONOMY } from "../../../shared/board/economy.ts";
import { HEROES, SEATS } from "../../../shared/heroes.ts";
import { NAMES } from "../../../shared/names.ts";
import { FATE_TEXT } from "../../match/cards.ts";
import { SPACE_MARKS } from "../../match/icons.ts";
import { isMe, who } from "../../match/people.ts";
import { round } from "../../net/room.ts";
import { Die, Face, Icon } from "./icon.tsx";

/** The big moments, shown to everyone in the middle of the board. Nothing here needs an answer. */
export function Spotlight({ event, match }: { event: MatchEvent | null; match: MatchState }) {
  if (event === null) return match.phase.kind === "minigame" ? <Intro name={NAMES.minigames[match.phase.id]} /> : null;
  switch (event.kind) {
    case "rolled":
      return (
        <div class="spotlight dice">
          {event.dice.map((d, i) => (
            <Die key={i} value={d} />
          ))}
          {event.bonus > 0 && <b>+{event.bonus}</b>}
        </div>
      );
    case "fate":
      return (
        <div class="spotlight card" style={{ "--c": SPACE_MARKS.fate.color }}>
          <div class="sigil">
            <Icon glyph="fates" />
          </div>
          <h2>{NAMES.fates[event.card]}</h2>
          <p>{FATE_TEXT[event.card]}</p>
        </div>
      );
    case "duel":
      return <Duel duel={event} />;
    case "eliminated":
      return (
        <div class="spotlight card" style={{ "--c": "#8dffb0" }}>
          <Face seat={event.seat} />
          <h2>{who(event.seat)} went out</h2>
          <p>
            {isMe(event.seat)
              ? "You are a shade now. You cannot win, but you still play minigames, and choose who gets your prize."
              : "They are a shade now. They cannot win, but they still play minigames."}
          </p>
        </div>
      );
    case "minigameEnded":
      return (
        <div class="spotlight card" style={{ "--c": "#fff1d8" }}>
          <h2>{NAMES.minigames[event.id]}</h2>
          <ol class="places">
            {event.ranking.map((seat, place) => (
              <li key={seat} style={{ "--c": HEROES[seat].color }}>
                <em>{place + 1}</em>
                <Face seat={seat} />
                <b>{who(seat)}</b>
                <strong>
                  {match.shades.includes(seat)
                    ? place === 0
                      ? "Gives it away"
                      : "Shade"
                    : `+${ECONOMY.minigamePrizes[place] ?? 0}`}
                </strong>
              </li>
            ))}
          </ol>
        </div>
      );
    default:
      return null;
  }
}

const Intro = ({ name }: { name: string }) => (
  <div class="spotlight card" style={{ "--c": "#fff1d8" }}>
    <div class="sigil">
      <Icon glyph="wreath" />
    </div>
    <h2>{name}</h2>
    <Hearts />
  </div>
);

/** Stands in for the arena until it is drawn. */
function Hearts() {
  const now = round.value;
  if (now?.kind !== "countdown" && now?.kind !== "playing") return <p>Everyone plays.</p>;
  return (
    <>
      <p>Bots play this one for everyone, until the arena is drawn.</p>
      <ol class="places">
        {SEATS.map((seat) => (
          <li key={seat} style={{ "--c": HEROES[seat].color }}>
            <em />
            <Face seat={seat} />
            <b>{who(seat)}</b>
            <strong>{"♥".repeat(now.state.fighters[seat].hearts) || "Out"}</strong>
          </li>
        ))}
      </ol>
    </>
  );
}

function Duel({ duel }: { duel: Extract<MatchEvent, { kind: "duel" }> }) {
  const last = duel.rolls.at(-1) ?? [1, 1];
  const ties = duel.rolls.length - 1;
  const sides = [
    { seat: duel.challenger, die: last[0], bonus: duel.bonus[0] },
    { seat: duel.owner, die: last[1], bonus: duel.bonus[1] },
  ];
  return (
    <div class="spotlight card" style={{ "--c": HEROES[duel.winner].color }}>
      <div class="duel">
        {sides.map(({ seat, die, bonus }) => (
          <figure key={seat} class={seat === duel.winner ? "won" : ""}>
            <Face seat={seat} />
            <Die value={die} />
            <figcaption>
              {who(seat)}
              {bonus > 0 && ` +${bonus}`}
            </figcaption>
          </figure>
        ))}
      </div>
      <h2>{isMe(duel.winner) ? "You win the duel" : `${who(duel.winner)} wins the duel`}</h2>
      {ties > 0 && <p>{ties === 1 ? "After a tie" : `After ${ties} ties`}</p>}
    </div>
  );
}
