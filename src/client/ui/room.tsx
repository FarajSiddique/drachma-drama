import { useEffect } from "preact/hooks";
import { shown } from "../match/playback.ts";
import { connect, disconnect } from "../net/connection.ts";
import { room, status, type Status } from "../net/room.ts";
import { Lobby } from "./lobby.tsx";
import { Match } from "./match/match.tsx";

const STOPPED: Partial<Record<Status, string>> = {
  full: "This room already has four players.",
  replaced: "You joined this room from another tab.",
  invalid: "The server did not understand this page. Reload to get the latest version.",
  missing: "This room does not exist, or it has expired.",
  started: "This match has already started. Ask the host for a seat in the next one.",
};

/** Keeps the connection for as long as this room is on screen. */
export function Room({ code, name, onLeave }: { code: string; name: string; onLeave: () => void }) {
  useEffect(() => {
    connect(code, name);
    return disconnect;
  }, [code, name]);

  const stopped = STOPPED[status.value];
  const view = room.value;
  const match = shown.value;
  if (stopped || !view || (view.playing && !match)) {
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
  return (
    <>
      {match ? <Match match={match} view={view} onLeave={onLeave} /> : <Lobby view={view} />}
      {status.value === "connecting" && (
        <p class="offline" role="status">
          Connection lost. Reconnecting.
        </p>
      )}
    </>
  );
}
