import { useEffect, useState } from "preact/hooks";
import { BOARD_IDS } from "../../shared/boards/boards.ts";
import { HEROES, SEATS } from "../../shared/heroes.ts";
import { NAMES } from "../../shared/names.ts";
import { preloadBoard } from "../board/view.tsx";
import { connect, disconnect, mySeat, room, send, status, type Status } from "../net/connection.ts";

const STOPPED: Partial<Record<Status, string>> = {
  full: "This room already has four players.",
  replaced: "You joined this room from another tab.",
  invalid: "The server did not understand this page. Reload to get the latest version.",
  missing: "This room does not exist, or it has expired.",
};

export function Lobby({ code, name, onLeave }: { code: string; name: string; onLeave: () => void }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    connect(code, name);
    return disconnect;
  }, [code, name]);

  useEffect(preloadBoard, []);

  const stopped = STOPPED[status.value];
  const view = room.value;
  if (stopped || !view) {
    return (
      <main class="notice">
        <p role="status">{stopped ?? "Joining the room"}</p>
        {stopped && (
          <button type="button" onClick={onLeave}>
            Back to start
          </button>
        )}
      </main>
    );
  }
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
        <button type="button" onClick={() => void invite()}>
          {copied ? "Link copied" : "Copy invite link"}
        </button>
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
              onChange={() => send({ type: "pickBoard", board: id })}
            />
            <img src={`/boards/${id}.webp`} alt="" />
            <span>{NAMES.boards[id].name}</span>
          </label>
        ))}
      </fieldset>
      {status.value === "connecting" && (
        <p class="offline" role="status">
          Connection lost. Reconnecting.
        </p>
      )}
    </main>
  );
}
