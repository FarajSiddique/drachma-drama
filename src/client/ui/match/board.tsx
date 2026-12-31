import { useEffect, useState } from "preact/hooks";
import type { MatchEvent } from "../../../shared/board/events.ts";
import type { MatchState } from "../../../shared/board/match.ts";
import { SPACE_COUNT } from "../../../shared/board/spaces.ts";
import { HEROES, SEATS, type Seat } from "../../../shared/heroes.ts";
import { godOf } from "../../match/cards.ts";
import { SPACE_MARKS } from "../../match/icons.ts";
import { Face, Icon } from "./icon.tsx";

interface Props {
  match: MatchState;
  playing: { event: MatchEvent; ms: number } | null;
  onHover: (space: number | null) => void;
}

/** A flat stand-in until the 3D board is ready. It only has to say where everything is. */
export function Board({ match, playing, onHover }: Props) {
  const walked = useWalk(playing);
  return (
    <ol class="flat-board" onPointerLeave={() => onHover(null)}>
      {match.spaces.map((space, i) => {
        const shrine = space.kind === "shrine" ? space : null;
        const { glyph, color } = space.kind === "shrine" ? godOf(match, i) : SPACE_MARKS[space.kind];
        const owner = shrine?.owner ?? null;
        const classes = ["space", owner !== null && "owned", shrine?.level === 2 && "temple"];
        return (
          <li
            key={i}
            class={classes.filter(Boolean).join(" ")}
            style={{ ...cell(i), "--c": color, "--own": owner === null ? undefined : HEROES[owner].color }}
            onPointerEnter={() => onHover(i)}
          >
            <Icon glyph={glyph} />
            {shrine && <span>{shrine.price}</span>}
          </li>
        );
      })}
      {SEATS.map((seat) => {
        const at = match.players[seat].at + (walked?.seat === seat ? walked.steps : 0);
        return (
          <li
            key={`hero ${seat}`}
            class={match.shades.includes(seat) ? "token shade" : "token"}
            style={{ ...cell(at % SPACE_COUNT), "--c": HEROES[seat].color }}
            data-seat={seat}
          >
            <Face seat={seat} />
          </li>
        );
      })}
    </ol>
  );
}

/** How far the hero who is walking has come. */
function useWalk(playing: Props["playing"]): { seat: Seat; steps: number } | null {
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
  return event && { seat: event.seat, steps };
}

/** Around the edge of a 7 by 7 grid, from the bottom left corner. */
function cell(space: number): { gridColumn: number; gridRow: number } {
  const along = space % 6;
  const at: Record<number, [number, number]> = {
    0: [1 + along, 7],
    1: [7, 7 - along],
    2: [7 - along, 1],
    3: [1, 1 + along],
  };
  const [gridColumn, gridRow] = at[Math.floor(space / 6)] ?? [1, 7];
  return { gridColumn, gridRow };
}
