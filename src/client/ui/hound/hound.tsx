import { computed } from "@preact/signals";
import { useEffect, useState } from "preact/hooks";
import type { MatchState } from "../../../shared/board/match.ts";
import { HEROES, SEATS } from "../../../shared/heroes.ts";
import { HOUND } from "../../../shared/minigames/hound/tuning.ts";
import { TICK_RATE } from "../../../shared/minigames/minigame.ts";
import type { RoomView } from "../../../shared/protocol.ts";
import { isMe, who } from "../../match/people.ts";
import { stage, type Playing } from "../../match/playback.ts";
import { round, status } from "../../net/room.ts";
import { Face } from "../match/icon.tsx";
import { tag } from "../match/players.tsx";
import "./hound.css";
import { HoundResults } from "./results.tsx";
import { Ready } from "./ready.tsx";
import { heartsOf, inArena, ordinal, placeOf } from "./standing.ts";
import { told } from "./told.ts";

/** A round arrives 30 times a second. Each of these only changes when what it shows does. */
export const roundIsOn = computed(() => inArena(round.value, stage.value));
const kind = computed(() => round.value?.kind ?? null);
const secondsLeft = computed(() => {
  const now = round.value;
  return now?.kind === "playing" ? Math.max(0, Math.ceil(HOUND.duration - now.state.tick / TICK_RATE)) : HOUND.duration;
});
const justBegun = computed(() => round.value?.kind === "playing" && round.value.state.tick < TICK_RATE);
const standing = SEATS.map((seat) => ({
  seat,
  hearts: computed(() => heartsOf(told.value, seat)),
  place: computed(() => placeOf(told.value, seat)),
  isReady: computed(() => round.value?.kind === "ready" && round.value.ready.includes(seat)),
}));
type Standing = (typeof standing)[number];

interface Props {
  match: MatchState;
  view: RoomView;
  playing: Playing | null;
  /** False while the arena loads, and in a browser that cannot draw it. */
  drawn: boolean;
}

/** Everything over the arena. The floor stays clear while the round is on. */
export function HoundRound({ match, view, playing, drawn }: Props) {
  const now = kind.value;
  // the match has moved on, so the next minigame must not open on the end of this one
  useEffect(
    () => () => {
      if (round.value?.kind === "over") round.value = null;
    },
    [],
  );
  return (
    <>
      <ul class="fighters" aria-label="Players">
        {standing.slice(0, 2).map((one) => (
          <FighterCard key={one.seat} {...one} view={view} />
        ))}
        <li class="timer" role="timer" aria-label={`${secondsLeft.value} seconds left`}>
          {now !== "over" && secondsLeft.value}
        </li>
        {standing.slice(2).map((one) => (
          <FighterCard key={one.seat} {...one} view={view} />
        ))}
      </ul>
      {now === "ready" && <Ready view={view} />}
      {now === "countdown" && <Countdown />}
      {justBegun.value && <p class="count fight">Fight</p>}
      {now === "playing" && <Notice drawn={drawn} />}
      {playing?.event.kind === "minigameEnded" && <HoundResults match={match} playing={playing} />}
    </>
  );
}

function FighterCard({ seat, hearts, place, isReady, view }: Standing & { view: RoomView }) {
  const classes = ["plate", "fighter", isMe(seat) && "mine", hearts.value === 0 && "gone"];
  return (
    <li class={classes.filter(Boolean).join(" ")} style={{ "--c": HEROES[seat].color }}>
      <Face seat={seat} />
      <b>
        {who(seat)}
        <small>{tag(view, seat)}</small>
      </b>
      {isReady.value ? <span>Ready</span> : <Hearts left={hearts.value} place={place.value} />}
    </li>
  );
}

function Hearts({ left, place }: { left: number; place: number | null }) {
  if (left === 0 && place !== null) return <span>{ordinal(place)} place</span>;
  return (
    <span class="hearts" role="img" aria-label={`${left} of ${HOUND.hearts} hearts`}>
      {"♥".repeat(left)}
      <i>{"♥".repeat(HOUND.hearts - left)}</i>
    </span>
  );
}

function Countdown() {
  const [endsAt] = useState(() => performance.now() + (round.value?.kind === "countdown" ? round.value.startsIn : 0));
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(performance.now()), 50);
    return () => clearInterval(timer);
  }, []);
  const left = Math.max(1, Math.ceil((endsAt - now) / 1000));
  return (
    <p class="count" key={left} role="status">
      {left}
    </p>
  );
}

/** After this long without an update, the room has a bot play. */
const LOST_MS = 1000;
function Notice({ drawn }: { drawn: boolean }) {
  const [lost, setLost] = useState(false);
  useEffect(() => {
    let timer = 0;
    const stop = round.subscribe(() => {
      clearTimeout(timer);
      setLost(false);
      timer = window.setTimeout(() => setLost(true), LOST_MS);
    });
    return () => {
      stop();
      clearTimeout(timer);
    };
  }, []);
  // a dropped connection has its own bar
  if (lost && status.value === "open") return <p class="notice-bar">Reconnecting. A bot plays for you.</p>;
  return drawn ? null : <p class="notice-bar">A bot plays for you, because this browser is not showing the arena.</p>;
}
