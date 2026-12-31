/**
 * Every kind of board state, for checking the drawing by eye and in tests. Only the dev server serves this page: the
 * build starts from index.html, and nothing there imports it.
 *
 * Options in the address: sample, view, you, move, bare (no stand-in for the interface).
 */
import "@fontsource/caesar-dressing/latin-400.css";
import "@fontsource/spectral/latin-400.css";
import "../style.css";
import "./board.css";
import { render } from "preact";
import { useState } from "preact/hooks";
import { SEATS } from "../../shared/heroes.ts";
import type { Board } from "../board/board.ts";
import type { ViewName } from "../board/camera.ts";
import { BoardView } from "../board/view.tsx";
import { MOVES } from "../scene/poses.ts";
import { SAMPLES, SAMPLE_NAMES } from "./samples.ts";

declare global {
  interface Window {
    /** For tests. */
    board: Board | null;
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
const move = option("move", MOVES, "idle");

function animate(board: Board | null): void {
  window.board = board;
  if (!board || move === "idle") return;
  board.onFrame = (dt, time) => {
    for (const seat of SEATS) board.pose(seat, move, dt, time % 1);
  };
}

function Page() {
  const [sample, setSample] = useState(option("sample", SAMPLE_NAMES, "start"));
  const [view, setView] = useState<ViewName>(option("view", ["close", "whole"], "close"));
  const [space, setSpace] = useState<number | null>(null);
  const [open, setOpen] = useState(true);
  return (
    <main class="samples">
      {open && (
        <BoardView
          match={SAMPLES[sample]}
          you={you}
          view={view}
          covered={COVERED}
          onHover={setSpace}
          onBoard={animate}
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
          <output>{space === null ? "No space" : `Space ${space}`}</output>
        </nav>
      )}
    </main>
  );
}

const root = document.getElementById("app");
if (!root) throw new Error("board.html has no #app");
render(<Page />, root);
