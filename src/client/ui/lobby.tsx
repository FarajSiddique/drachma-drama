import { useEffect, useState } from "preact/hooks";
import { BOARD_IDS, PLAYABLE_BOARDS } from "../../shared/boards/boards.ts";
import { HEROES, SEATS } from "../../shared/heroes.ts";
import { NAMES } from "../../shared/names.ts";
import type { RoomView } from "../../shared/protocol.ts";
import { preloadBoard } from "../board/view.tsx";
import { send } from "../net/connection.ts";
import { mySeat } from "../net/room.ts";

export function Lobby({ view }: { view: RoomView }) {
  const [copied, setCopied] = useState(false);
  useEffect(preloadBoard, []);
  const host = view.host === mySeat.value;
  const invite = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(location.href);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <main class="lobby" style={{ backgroundImage: `url(/boards/${view.board}.webp)` }}>
      <header>
        <div>
          <h1>Room {view.code}</h1>
          <p>{NAMES.boards[view.board].name}. Empty seats are played by bots.</p>
        </div>
        <div class="actions">
          <button type="button" onClick={() => void invite()}>
            {copied ? "Link copied" : "Copy invite link"}
          </button>
          {host ? (
            <button type="button" class="primary" onClick={() => send({ type: "start" })}>
              Start the match
            </button>
          ) : (
            <p>The host starts the match</p>
          )}
        </div>
      </header>

      <ul class="heroes" aria-label="Heroes">
        {SEATS.map((seat) => {
          const hero = HEROES[seat];
          const { name: heroName, title } = NAMES.heroes[hero.id];
          const player = view.players[seat];
          const mine = seat === mySeat.value;
          return (
            <li key={hero.id} style={{ "--hero": hero.color, "--hero-dark": hero.dark }}>
              <button
                type="button"
                class={mine ? "hero mine" : "hero"}
                disabled={mine || player?.connected}
                aria-label={`Play as ${heroName}`}
                onClick={() => send({ type: "pickHero", seat })}
              >
                <img src={`/heroes/${hero.id}.webp`} alt="" />
                <strong>{heroName}</strong>
                <span>{title}</span>
              </button>
              <p class="player">
                {player ? player.name : "Bot"}
                <small>
                  {[mine && "you", seat === view.host && "host", player && !player.connected && "away"]
                    .filter(Boolean)
                    .join(", ")}
                </small>
              </p>
            </li>
          );
        })}
      </ul>

      <fieldset class="boards" disabled={!host}>
        <legend>{host ? "Pick the board" : "The host picks the board"}</legend>
        {BOARD_IDS.map((id) => (
          <label key={id}>
            <input
              type="radio"
              name="board"
              checked={view.board === id}
              disabled={!PLAYABLE_BOARDS.includes(id)}
              onChange={() => send({ type: "pickBoard", board: id })}
            />
            <img src={`/boards/${id}.webp`} alt="" />
            <span>
              {NAMES.boards[id].name}
              {!PLAYABLE_BOARDS.includes(id) && <small>Coming soon</small>}
            </span>
          </label>
        ))}
      </fieldset>
    </main>
  );
}
