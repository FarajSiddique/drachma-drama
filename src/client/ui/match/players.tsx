import { shrinesOf, shrineAt, worth, type MatchState } from "../../../shared/board/match.ts";
import { choiceMs } from "../../../shared/board/pace.ts";
import { shrineWorth } from "../../../shared/board/spaces.ts";
import { HEROES, SEATS, type Seat } from "../../../shared/heroes.ts";
import { NAMES } from "../../../shared/names.ts";
import type { RoomView } from "../../../shared/protocol.ts";
import { godOf } from "../../match/cards.ts";
import { BOON_MARKS } from "../../match/icons.ts";
import { who } from "../../match/people.ts";
import { shrineName } from "../../match/story.ts";
import type { Choosing } from "./answer.tsx";
import { Clock } from "./clock.tsx";
import { Face, Icon } from "./icon.tsx";

interface Props {
  match: MatchState;
  view: RoomView;
  /** Whose turn it is, or null once the match is over. */
  active: Seat | null;
  /** During a trade, whoever has to choose can be a rival of `active`. */
  choice: Choosing | null;
}

export function Players({ match, view, active, choice }: Props) {
  return (
    <ul class="players" aria-label="Players">
      {SEATS.map((seat) => {
        const { money, boons } = match.players[seat];
        const shade = match.shades.includes(seat);
        const classes = ["plate", "player-card", seat === active && "turn", shade && "shade"];
        return (
          <li key={seat} class={classes.filter(Boolean).join(" ")} style={{ "--c": HEROES[seat].color }}>
            <Face seat={seat} />
            <b>
              {who(seat)}
              <small>{tag(view, seat)}</small>
            </b>
            <span class="money">{shade ? "Shade" : money}</span>
            <span class="pips">
              {shrinesOf(match, seat).map((space) => (
                <i
                  key={space}
                  class={shrineAt(match, space).level === 2 ? "temple" : ""}
                  style={{ "--g": godOf(match, space).color }}
                />
              ))}
            </span>
            {boons.length > 0 && (
              <span class="held">
                {boons.map((b) => (
                  <Icon key={b} {...BOON_MARKS[b]} />
                ))}
              </span>
            )}
            {seat === choice?.seat && choice.closesAt !== null && (
              <Clock closesAt={choice.closesAt} total={choiceMs(match.phase)} />
            )}
            <Holdings match={match} seat={seat} />
          </li>
        );
      })}
    </ul>
  );
}

/** Who is really playing a hero, when it is not simply that person. */
export function tag(view: RoomView, seat: Seat): string {
  const player = view.players[seat];
  if (!player) return "bot";
  if (player.covered) return "bot playing";
  return player.connected ? "" : "away";
}

/** Shown while the mouse is over a player. */
function Holdings({ match, seat }: { match: MatchState; seat: Seat }) {
  const shrines = shrinesOf(match, seat);
  return (
    <div class="plate tip holdings">
      <dl>
        <div>
          <dt>Money</dt>
          <dd>{match.players[seat].money}</dd>
        </div>
        {shrines.map((space) => (
          <div key={space}>
            <dt style={{ color: godOf(match, space).color }}>
              {shrineName(match, space)}
              {shrineAt(match, space).level === 2 && ", temple"}
            </dt>
            <dd>{shrineWorth(shrineAt(match, space))}</dd>
          </div>
        ))}
        <div class="total">
          <dt>Worth in total</dt>
          <dd>{worth(match, seat)}</dd>
        </div>
      </dl>
      {match.players[seat].boons.length > 0 && (
        <p>Holds {match.players[seat].boons.map((b) => NAMES.boons[b]).join(" and ")}</p>
      )}
    </div>
  );
}
