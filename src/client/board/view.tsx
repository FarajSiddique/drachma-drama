import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import type { MatchState } from "../../shared/board/match.ts";
import type { Seat } from "../../shared/heroes.ts";
import { NAMES } from "../../shared/names.ts";
import type { Playing } from "../match/playback.ts";
import { loadModels, progress, retry } from "../scene/loading.ts";
import type { Board } from "./board.ts";
import type { ViewName } from "./camera.ts";
import type { Covered } from "./fit.ts";

const loadCode = () => retry(() => import("./open.ts"));

/** Starts the downloads early. If one fails, `BoardView` is the one to say so. */
export function preloadBoard(): void {
  Promise.all([loadCode(), loadModels()]).catch((error: unknown) => console.warn("The board did not preload", error));
}

function draws3d(): boolean {
  const gl = document.createElement("canvas").getContext("webgl2");
  if (!gl) return false;
  // the glow and the outlines are drawn in colors brighter than white, which some old graphics cards cannot do
  const bright = gl.getExtension("EXT_color_buffer_float") ?? gl.getExtension("EXT_color_buffer_half_float");
  // browsers allow only a few of these, so give it straight back
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  return bright !== null;
}

interface Props {
  match: MatchState;
  /** What is happening to it right now. */
  playing?: Playing | null;
  /** The seat on this screen, or null for someone watching. */
  you: Seat | null;
  view: ViewName;
  /** How much the interface covers. The whole-board view fits in what is left. */
  covered: Covered;
  /** A space number, or null when the pointer is on none. */
  onHover?: (space: number | null) => void;
  /** Hands over the board once it draws. Null when it is gone again. */
  onBoard?: (board: Board | null) => void;
  /** Whether there is a picture. False while the graphics card has stopped, though the board is still there. */
  onDraws?: (draws: boolean) => void;
}
type Status = "loading" | "ready" | "failed" | "unsupported" | "lost";

/** The board, filling its parent. Until it is ready it shows a still picture and how far the download is. */
export function BoardView({ match, playing = null, you, view, covered, onHover, onBoard, onDraws }: Props) {
  const parentRef = useRef<HTMLDivElement>(null);
  const latestRef = useRef({ match, onHover, onBoard });
  useLayoutEffect(() => {
    latestRef.current = { match, onHover, onBoard };
  });
  const [board, setBoard] = useState<Board | null>(null);
  const [status, setStatus] = useState<Status>("loading");

  useEffect(() => {
    let close: (() => void) | null = null;
    let left = false;
    const open = async (): Promise<Status> => {
      if (!draws3d()) return "unsupported";
      const [{ openBoard }] = await Promise.all([loadCode(), loadModels()]);
      if (left || !parentRef.current) return "loading";
      const opened = openBoard(parentRef.current, latestRef.current.match, you);
      if (!opened) return "unsupported";
      close = opened.close;
      const canvas = opened.board.screen.renderer.domElement;
      // the graphics card can drop the picture, for example when it restarts, and usually gives it back
      canvas.addEventListener("webglcontextlost", () => !left && setStatus("lost"));
      canvas.addEventListener("webglcontextrestored", () => !left && setStatus("ready"));
      opened.board.onHover = (space) => latestRef.current.onHover?.(space);
      setBoard(opened.board);
      latestRef.current.onBoard?.(opened.board);
      return "ready";
    };
    open().then(setStatus, (error: unknown) => {
      console.error("The board did not load", error);
      setStatus("failed");
    });
    return () => {
      left = true;
      if (!close) return;
      latestRef.current.onBoard?.(null);
      setBoard(null);
      close();
    };
  }, [you]);

  useEffect(() => onDraws?.(status === "ready"), [status, onDraws]);
  useEffect(() => board?.show(match, playing), [board, match, playing]);
  useEffect(() => board?.look(view, covered), [board, view, covered]);

  return (
    <div
      ref={parentRef}
      class="board"
      role={status === "ready" ? "img" : undefined}
      aria-label={NAMES.boards[match.board].name}
    >
      {status !== "ready" && (
        <div class="board-wait" style={{ backgroundImage: `url(/boards/${match.board}.webp)` }}>
          <Wait status={status} />
        </div>
      )}
    </div>
  );
}

function Wait({ status }: { status: Exclude<Status, "ready"> }) {
  if (status === "loading") {
    return (
      <label>
        Loading the board
        <progress value={progress.value} />
      </label>
    );
  }
  if (status === "unsupported") {
    return (
      <p role="alert">
        This browser cannot draw the 3D board. Try the latest Chrome, Edge, Firefox or Safari, and check that hardware
        acceleration is on.
      </p>
    );
  }
  return (
    <div role="alert">
      <p>
        {status === "lost"
          ? "The graphics card stopped drawing the board. If it does not come back, reload. Your seat is kept."
          : "The board did not download. Check your connection, then reload. Your seat is kept."}
      </p>
      <button type="button" class="primary" onClick={() => location.reload()}>
        Reload
      </button>
    </div>
  );
}
