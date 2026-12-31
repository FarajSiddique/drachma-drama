import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { applyEvent, type MatchEvent } from "../../../shared/board/events.ts";
import type { MatchState } from "../../../shared/board/match.ts";
import type { Board } from "../../board/board.ts";
import type { ViewName } from "../../board/camera.ts";
import type { Covered } from "../../board/fit.ts";
import { BoardView } from "../../board/view.tsx";
import { mySeat } from "../../net/room.ts";
import { SpaceTip } from "./space-tip.tsx";

interface Props {
  match: MatchState;
  playing: { event: MatchEvent; ms: number } | null;
  view: ViewName;
  /** Something else is drawn in its place, such as a minigame. */
  hidden: boolean;
  onBoard: (board: Board | null) => void;
}

/** The board behind everything else, and what the mouse is over. */
export function MatchBoard({ match, playing, view, hidden, onBoard }: Props) {
  const freeRef = useRef<HTMLDivElement>(null);
  const covered = useCovered(freeRef);
  const [space, setSpace] = useState<number | null>(null);
  const [{ x, y }, setMouse] = useState({ x: 0, y: 0 });
  return (
    <div class="behind" onPointerMove={(e) => setMouse({ x: e.clientX, y: e.clientY })}>
      <BoardView
        match={useWalk(match, playing)}
        you={mySeat.value}
        view={view}
        covered={covered}
        onHover={setSpace}
        onBoard={onBoard}
      />
      <div ref={freeRef} class="free" />
      {space !== null && !hidden && <SpaceTip match={match} space={space} x={x} y={y} />}
    </div>
  );
}

/** How far the area that match.css keeps free is from each edge of the window. */
function useCovered(freeRef: { current: HTMLDivElement | null }): Covered {
  const [covered, setCovered] = useState<Covered>({ top: 0, right: 0, bottom: 0, left: 0 });
  useLayoutEffect(() => {
    const free = freeRef.current;
    if (!free) return;
    const measure = (): void => {
      const { top, right, bottom, left } = free.getBoundingClientRect();
      setCovered({ top, right: innerWidth - right, bottom: innerHeight - bottom, left });
    };
    measure();
    const sizes = new ResizeObserver(measure);
    sizes.observe(free);
    return () => sizes.disconnect();
  }, [freeRef]);
  return covered;
}

/** The match with whoever is walking moved on one space at a time. */
function useWalk(match: MatchState, playing: Props["playing"]): MatchState {
  const [steps, setSteps] = useState(0);
  const event = playing?.event.kind === "moved" ? playing.event : null;
  const stepMs = event && playing ? playing.ms / event.steps : 0;
  useEffect(() => {
    if (!event) return;
    setSteps(1);
    const timer = setInterval(() => setSteps((n) => Math.min(event.steps, n + 1)), stepMs);
    return () => {
      clearInterval(timer);
      setSteps(0);
    };
  }, [event, stepMs]);
  return useMemo(() => (event ? applyEvent(match, { ...event, steps }) : match), [match, event, steps]);
}
