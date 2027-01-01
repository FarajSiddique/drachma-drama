import { useState } from "preact/hooks";
import { ECONOMY } from "../../../shared/board/economy.ts";
import { actor, type MatchState } from "../../../shared/board/match.ts";
import { HEROES, type Seat } from "../../../shared/heroes.ts";
import type { RoomView } from "../../../shared/protocol.ts";
import type { Board } from "../../board/board.ts";
import type { ViewName } from "../../board/camera.ts";
import { isMe, nameOf, possessive, who, whom } from "../../match/people.ts";
import { feed, open, stage } from "../../match/playback.ts";
import { send } from "../../net/connection.ts";
import { mySeat } from "../../net/room.ts";
import { useArena } from "../hound/arena.ts";
import { HoundRound, roundIsOn } from "../hound/hound.tsx";
import { Answer, choosing, type Choosing } from "./answer.tsx";
import { Ask } from "./ask.tsx";
import { MatchBoard } from "./board.tsx";
import "./match.css";
import { Players } from "./players.tsx";
import { Results } from "./results.tsx";
import { Spotlight } from "./spotlight.tsx";

const toLobby = (): void => void send({ type: "toLobby" });

export function Match({ match, view, onLeave }: { match: MatchState; view: RoomView; onLeave: () => void }) {
  const { phase } = match;
  const [camera, setCamera] = useState<ViewName>("close");
  const host = view.host === mySeat.value;
  const standings = phase.kind === "over" && open.value ? phase.standings : null;
  const [board, setBoard] = useState<Board | null>(null);
  const inArena = phase.kind === "minigame" && roundIsOn.value;
  const drawn = useArena(board, inArena);

  return (
    <main class={inArena ? "match in-arena" : "match"}>
      <h1 class="sr-only">Room {view.code}</h1>
      <MatchBoard match={match} playing={stage.value} view={camera} hidden={inArena} onBoard={setBoard} />
      <Menu
        host={host && !standings}
        camera={inArena ? null : camera}
        onCamera={setCamera}
        onEnd={toLobby}
        onLeave={onLeave}
      />
      {inArena ? (
        <HoundRound match={match} view={view} playing={stage.value} drawn={drawn} />
      ) : (
        <Turn {...{ match, view, standings }} onLobby={host ? toLobby : null} />
      )}
    </main>
  );
}

interface TurnProps {
  match: MatchState;
  view: RoomView;
  /** Everyone from first place to last, once the match is over. */
  standings: readonly Seat[] | null;
  onLobby: (() => void) | null;
}
/** Everything around the board: who is playing, what is happening, and the choice to make. */
function Turn({ match, view, standings, onLobby }: TurnProps) {
  const choice = choosing(match, view);
  return (
    <>
      <Players match={match} view={view} active={standings ? null : highlighted(match)} choice={choice} />
      <header class="top">
        <p>
          Round {match.round} of {ECONOMY.rounds}
        </p>
        <h2 aria-live="polite">{banner(match, choice, view.building === open.value?.step)}</h2>
      </header>
      <Feed />
      {standings ? (
        <Results match={match} standings={standings} onLobby={onLobby} />
      ) : (
        <Spotlight event={stage.value?.event ?? null} match={match} />
      )}
      {choice && <Answer choice={choice} match={match} view={view} />}
    </>
  );
}

const Feed = () => (
  <ul class="feed" aria-label="What just happened">
    {feed.value.map(({ id, parts }) => (
      <li key={id}>
        {parts.map((part, i) =>
          typeof part === "string" ? (
            part
          ) : (
            <b key={part.seat} style={{ color: HEROES[part.seat].color }}>
              {i === 0 ? who(part.seat) : whom(part.seat)}
            </b>
          ),
        )}
      </li>
    ))}
  </ul>
);

/** Whoever has to act, but a trade stays the business of the player whose turn it is. */
const highlighted = (match: MatchState): Seat =>
  match.phase.kind === "trade" ? match.turn : (actor(match) ?? match.turn);

function banner(match: MatchState, choice: Choosing | null, building: boolean): string {
  if (match.phase.kind === "over") return "The match is over";
  const trade = match.phase.kind === "trade" && choice !== null;
  // an answered trade is still the phase while the shrines change hands
  const seat = match.phase.kind === "trade" && !trade ? match.turn : actor(match);
  if (seat === null) return "Minigame";
  if (isMe(seat)) return trade ? "Your answer" : "Your turn";
  if (building) return `${nameOf(seat)} is building ${trade ? "a counter" : "an offer"}`;
  return choice && match.phase.kind !== "roll" ? `${nameOf(seat)} is deciding` : `${possessive(nameOf(seat))} turn`;
}

/** A click must not leave a button focused, or Space would press it again instead of rolling. Tab still reaches it. */
const unfocused = (e: MouseEvent): void => e.preventDefault();

interface MenuProps {
  host: boolean;
  /** Null where there is only one view. */
  camera: ViewName | null;
  onCamera: (camera: ViewName) => void;
  onEnd: () => void;
  onLeave: () => void;
}
function Menu({ host, camera, onCamera, onEnd, onLeave }: MenuProps) {
  const [asking, setAsking] = useState<"leave" | "end" | null>(null);
  const close = (): void => setAsking(null);
  return (
    <nav class="menu" aria-label="Match">
      {camera && (
        <button
          type="button"
          onMouseDown={unfocused}
          aria-pressed={camera === "whole"}
          onClick={() => onCamera(camera === "whole" ? "close" : "whole")}
        >
          Whole board
        </button>
      )}
      {host && (
        <button type="button" onMouseDown={unfocused} onClick={() => setAsking("end")}>
          End match
        </button>
      )}
      <button type="button" onMouseDown={unfocused} onClick={() => setAsking("leave")}>
        Leave
      </button>
      {asking === "leave" && (
        <Ask
          title="Leave the match?"
          text="A bot takes over your seat. Open the same link in this browser to get it back."
          yes="Leave"
          onNo={close}
          onYes={() => {
            send({ type: "leave" });
            onLeave();
          }}
        />
      )}
      {asking === "end" && (
        <Ask
          title="End the match for everyone?"
          text="Nobody wins, and everyone goes back to the lobby."
          yes="End match"
          onNo={close}
          onYes={onEnd}
        />
      )}
    </nav>
  );
}
