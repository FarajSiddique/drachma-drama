import { useEffect, useState } from "preact/hooks";
import type { MatchEvent } from "../../../shared/board/events.ts";
import type { FateId, MatchState, Phase } from "../../../shared/board/match.ts";
import { ECONOMY } from "../../../shared/board/economy.ts";
import { eventMs, PACE } from "../../../shared/board/pace.ts";
import { HEROES, SEATS, type Seat } from "../../../shared/heroes.ts";
import { NAMES } from "../../../shared/names.ts";
import { FATE_TEXT } from "../../match/cards.ts";
import { countedBy, finalCount } from "../../match/count.ts";
import { SPACE_MARKS } from "../../match/icons.ts";
import { isMe, nameOf, who } from "../../match/people.ts";
import type { Playing } from "../../match/playback.ts";
import { toldAt } from "../../match/timing.ts";
import { round } from "../../net/room.ts";
import { Die, Face, Icon } from "./icon.tsx";

type DuelEvent = Extract<MatchEvent, { kind: "duel" }>;
type Ended = Extract<MatchEvent, { kind: "minigameEnded" }>;

interface Props {
  playing: Playing | null;
  match: MatchState;
  /** Whether the board shows it too. Without 3D, these cards are all there is to see. */
  drawn: boolean;
}

/** The big moments, shown to everyone in the middle of the board. Nothing here needs an answer. */
export function Spotlight({ playing, match, drawn }: Props) {
  const told = useReached(playing, playing ? toldAt(playing.event) : 0);
  if (!playing) return match.phase.kind === "minigame" ? <Intro name={NAMES.minigames[match.phase.id]} /> : null;
  const { event } = playing;
  switch (event.kind) {
    case "fate":
      return <Fate card={event.card} />;
    case "minigameEnded":
      return <Prizes event={event} match={match} playing={playing} />;
    case "waiting":
      return <Next phase={event.phase} {...{ playing, match, told }} />;
    case "rolled":
      return drawn ? null : <Dice roll={event} />;
    case "duel":
      if (!drawn) return <Duel duel={event} told={told} />;
      return told ? <Caption title={duelResult(event)} color={HEROES[event.winner].color} /> : null;
    case "eliminated":
      if (!drawn) return <Out seat={event.seat} />;
      return told ? <Caption title={outTitle(event.seat)} text={shadeText(event.seat)} color={SHADE} /> : null;
    default:
      return null;
  }
}

/** True once this much of what is playing has been shown, from 0 to 1. */
function useReached(playing: Playing | null, share: number): boolean {
  const [reached, setReached] = useState<Playing | null>(null);
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => setReached(playing), playing.startedAt + playing.ms * share - performance.now());
    return () => clearTimeout(timer);
  }, [playing, share]);
  return playing !== null && reached === playing;
}

const Dice = ({ roll: { dice, bonus } }: { roll: Extract<MatchEvent, { kind: "rolled" }> }) => (
  <div class="spotlight dice">
    {dice.map((d, i) => (
      <Die key={i} value={d} />
    ))}
    {bonus > 0 && <b>+{bonus}</b>}
  </div>
);

const Fate = ({ card }: { card: FateId }) => (
  <div class="spotlight card" style={{ "--c": SPACE_MARKS.fate.color }}>
    <div class="sigil">
      <Icon glyph="fates" />
    </div>
    <h2>{NAMES.fates[card]}</h2>
    <p>{FATE_TEXT[card]}</p>
  </div>
);

const SHADE = "#8dffb0";
const Out = ({ seat }: { seat: Seat }) => (
  <div class="spotlight card" style={{ "--c": SHADE }}>
    <Face seat={seat} />
    <h2>{outTitle(seat)}</h2>
    <p>{shadeText(seat)}</p>
  </div>
);
const outTitle = (seat: Seat): string => `${who(seat)} went out`;

/** Below the action, so the board stays in view. */
const Caption = ({ title, text, color }: { title: string; text?: string; color: string }) => (
  <div class="spotlight caption" style={{ "--c": color }}>
    <h2>{title}</h2>
    {text && <p>{text}</p>}
  </div>
);

const shadeText = (seat: Seat): string =>
  isMe(seat)
    ? "You are a shade now. You cannot win, but you still play minigames, and choose who gets your prize."
    : "They are a shade now. They cannot win, but they still play minigames.";
const duelResult = ({ winner }: DuelEvent): string =>
  isMe(winner) ? "You win the duel" : `${who(winner)} wins the duel`;

/** On the way into a minigame, or to the end of the match. */
function Next({ phase, playing, match, told }: { phase: Phase; playing: Playing; match: MatchState; told: boolean }) {
  if (phase.kind === "minigame") return told ? <Caption title={NAMES.minigames[phase.id]} color="#ffb13c" /> : null;
  if (phase.kind !== "over") return null;
  const [winner] = phase.standings;
  if (told && winner !== undefined) {
    return <Caption title={isMe(winner) ? "You win" : `${nameOf(winner)} wins`} color={HEROES[winner].color} />;
  }
  return phase.by === "rounds" ? <Count match={match} standings={phase.standings} playing={playing} /> : null;
}

const COUNTING = PACE.count / (PACE.count + PACE.winner);

/** Everyone's money and shrines adding up, from last place to first. */
function Count({ match, standings, playing }: { match: MatchState; standings: readonly Seat[]; playing: Playing }) {
  const [u, setU] = useState(0);
  useEffect(() => {
    const tick = (): void => setU((performance.now() - playing.startedAt) / playing.ms / COUNTING);
    const timer = setInterval(tick, 50);
    return () => clearInterval(timer);
  }, [playing]);
  return (
    <ol class="spotlight count" aria-label="Final count">
      {finalCount(match, standings).map((tally) => {
        const { seat, from, to } = tally;
        return (
          <li key={seat} class={u < from ? "later" : u < to ? "now" : ""} style={{ "--c": HEROES[seat].color }}>
            <Face seat={seat} />
            <b>{who(seat)}</b>
            <strong>{countedBy(tally, u)}</strong>
          </li>
        );
      })}
    </ol>
  );
}

/** Closes as the fire comes to take the arena away. */
function Prizes({ event, match, playing }: { event: Ended; match: MatchState; playing: Playing }) {
  const closed = useReached(playing, PACE.minigameResults / eventMs(event));
  if (closed) return null;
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

/** For browsers without 3D. It keeps quiet about who wins until `told`. */
function Duel({ duel, told }: { duel: DuelEvent; told: boolean }) {
  const last = duel.rolls.at(-1) ?? [1, 1];
  const ties = duel.rolls.length - 1;
  const sides = [
    { seat: duel.challenger, die: last[0], bonus: duel.bonus[0] },
    { seat: duel.owner, die: last[1], bonus: duel.bonus[1] },
  ];
  return (
    <div class="spotlight card" style={{ "--c": told ? HEROES[duel.winner].color : undefined }}>
      <div class="duel">
        {sides.map(({ seat, die, bonus }) => (
          <figure key={seat} class={told && seat !== duel.winner ? "lost" : ""}>
            <Face seat={seat} />
            <Die value={die} />
            <figcaption>
              {who(seat)}
              {bonus > 0 && ` +${bonus}`}
            </figcaption>
          </figure>
        ))}
      </div>
      <h2>{told ? duelResult(duel) : "A duel"}</h2>
      {ties > 0 && <p>{ties === 1 ? "After a tie" : `After ${ties} ties`}</p>}
    </div>
  );
}
