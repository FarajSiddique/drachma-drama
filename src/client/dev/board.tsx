/**
 * Every kind of board state, for checking the drawing by eye and in tests. Only the dev server serves this page: the
 * build starts from index.html, and nothing there imports it.
 *
 * Options in the address: sample, view, you, scene (plays one at once), bare (no stand-in for the interface).
 */
import "@fontsource/caesar-dressing/latin-400.css";
import "@fontsource/spectral/latin-400.css";
import "@fontsource/spectral/latin-600.css";
import "../style.css";
import "./board.css";
import { render } from "preact";
import { useEffect, useState } from "preact/hooks";
import { applyEvent, type MatchEvent } from "../../shared/board/events.ts";
import type { MatchState } from "../../shared/board/match.ts";
import { eventMs } from "../../shared/board/pace.ts";
import { SEATS } from "../../shared/heroes.ts";
import type { Board } from "../board/board.ts";
import type { ViewName } from "../board/camera.ts";
import { BoardView } from "../board/view.tsx";
import type { Playing } from "../match/playback.ts";
import { SCENE_NAMES, SCENES, type SceneName } from "./scenes.ts";
import { SAMPLES, SAMPLE_NAMES } from "./samples.ts";

declare global {
  interface Window {
    /** For tests. */
    board: Board | null;
    playScene: (name: SceneName | null) => void;
  }
}

const options = new URLSearchParams(location.search);
function option<X extends string>(name: string, allowed: readonly X[], fallback: X): X {
  return allowed.find((x) => x === options.get(name)) ?? fallback;
}

const bare = options.has("bare");
const NONE = { top: 0, right: 0, bottom: 0, left: 0 };
/** About what the players, the banner and the roll button cover. */
const COVERED = bare ? NONE : { top: 70, right: 0, bottom: 90, left: 270 };
const you = SEATS.find((s) => String(s) === options.get("you")) ?? 2;

const keep = (board: Board | null): void => {
  window.board = board;
};

/** Plays a scene's events one after another, as a match would. */
function useScene(name: SceneName | null, ready: boolean): { match: MatchState | null; playing: Playing | null } {
  const [now, setNow] = useState<{ match: MatchState | null; playing: Playing | null }>({ match: null, playing: null });
  useEffect(() => {
    if (!name || !ready) return;
    let timer = 0;
    const [{ match, events }] = [SCENES[name]];
    const play = (before: MatchState, left: readonly MatchEvent[]): void => {
      const [event, ...rest] = left;
      const playing = event ? { event, startedAt: performance.now(), ms: eventMs(event) } : null;
      setNow({ match: before, playing });
      if (event && playing) timer = window.setTimeout(() => play(applyEvent(before, event), rest), playing.ms);
    };
    play(match, events);
    return () => {
      clearTimeout(timer);
      setNow({ match: null, playing: null });
    };
  }, [name, ready]);
  return now;
}

function Page() {
  const [sample, setSample] = useState(option("sample", SAMPLE_NAMES, "start"));
  const [view, setView] = useState<ViewName>(option("view", ["close", "whole"], "close"));
  const [space, setSpace] = useState<number | null>(null);
  const [open, setOpen] = useState(true);
  const [ready, setReady] = useState(false);
  const [scene, setScene] = useState<SceneName | null>(SCENE_NAMES.find((x) => x === options.get("scene")) ?? null);
  useEffect(() => {
    window.playScene = setScene;
  }, []);
  const { match, playing } = useScene(scene, ready);
  return (
    <main class="samples">
      {open && (
        <BoardView
          match={match ?? SAMPLES[sample]}
          playing={playing}
          you={you}
          view={view}
          covered={COVERED}
          onHover={setSpace}
          onBoard={(board) => {
            keep(board);
            setReady(board !== null);
          }}
        />
      )}
      {!bare && (
        <nav>
          {SAMPLE_NAMES.map((name) => (
            <button key={name} type="button" aria-pressed={name === sample} onClick={() => setSample(name)}>
              {name}
            </button>
          ))}
          <button type="button" onClick={() => setView(view === "whole" ? "close" : "whole")}>
            {view === "whole" ? "Close view" : "Whole board"}
          </button>
          <button type="button" onClick={() => setOpen(!open)}>
            {open ? "Unmount" : "Mount"}
          </button>
          <select
            aria-label="Scene"
            value={scene ?? ""}
            onChange={({ currentTarget: { value } }) => setScene(SCENE_NAMES.find((x) => x === value) ?? null)}
          >
            <option value="">No scene</option>
            {SCENE_NAMES.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
          <output>{space === null ? "No space" : `Space ${space}`}</output>
        </nav>
      )}
    </main>
  );
}

const root = document.getElementById("app");
if (!root) throw new Error("board.html has no #app");
render(<Page />, root);
