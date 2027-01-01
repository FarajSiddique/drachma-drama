import { ECONOMY } from "../../../shared/board/economy.ts";
import { eventMs, PACE } from "../../../shared/board/pace.ts";
import type { MatchState } from "../../../shared/board/match.ts";
import { HEROES, type Seat } from "../../../shared/heroes.ts";
import type { HoundPlace } from "../../../shared/minigames/hound/state.ts";
import { isMe, list, nameOf, who, whom } from "../../match/people.ts";
import type { Playing } from "../../match/playback.ts";
import { round } from "../../net/room.ts";
import { Face } from "../match/icon.tsx";
import { useReached } from "../match/reached.ts";

/** The arena stays clear for a second first. */
const HOLD_MS = 1000;

/** Who came where. It closes by itself as the fire comes to take the arena away. */
export function HoundResults({ match, playing }: { match: MatchState; playing: Playing }) {
  const total = eventMs(playing.event);
  const opened = useReached(playing, HOLD_MS / total);
  const closed = useReached(playing, PACE.minigameResults / total);
  const places = round.value?.kind === "over" ? round.value.places : [];
  const [first] = places;
  if (!opened || closed || !first) return null;
  return (
    <div class="card verdict" role="region" aria-label="Results" style={{ "--c": HEROES[first.seat].color }}>
      <h2>{isMe(first.seat) ? "You win" : `${nameOf(first.seat)} wins`}</h2>
      <ol class="places">
        {places.map(({ seat, hearts, seconds }, i) => (
          <li key={seat} style={{ "--c": HEROES[seat].color }}>
            <em>{i + 1}</em>
            <Face seat={seat} />
            <b>{who(seat)}</b>
            <span>{hearts > 0 ? "♥".repeat(hearts) : `Out after ${Math.round(seconds)} s`}</span>
            <strong>{prize(match, seat, i)}</strong>
          </li>
        ))}
      </ol>
      <CoinFlip places={places} />
    </div>
  );
}

function prize(match: MatchState, seat: Seat, place: number): string {
  if (match.shades.includes(seat)) return place === 0 ? "Gives it away" : "Shade";
  return `+${ECONOMY.minigamePrizes[place] ?? 0}`;
}

function CoinFlip({ places }: { places: readonly HoundPlace[] }) {
  const tied = places.filter((p) => p.tied);
  // two pairs can tie, each for places of their own
  const ties = [...Map.groupBy(tied, (p) => `${p.seconds} ${p.hearts}`).values()];
  return ties.map((tie) => (
    <p key={tie[0]?.seat}>
      {list(tie.map(({ seat }, i) => (i === 0 ? who(seat) : whom(seat))))} tied, so a coin flip settled it.
    </p>
  ));
}
