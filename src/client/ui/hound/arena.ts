import { effect } from "@preact/signals";
import { useEffect, useLayoutEffect, useState } from "preact/hooks";
import { SEATS } from "../../../shared/heroes.ts";
import type { Board } from "../../board/board.ts";
import type { Arena } from "../../hound/arena.ts";
import { who } from "../../match/people.ts";
import { send } from "../../net/connection.ts";
import { mySeat, round } from "../../net/room.ts";
import { retry } from "../../scene/loading.ts";
import { resultsOpen } from "./told.ts";

/**
 * Builds the arena while the board is still on screen, and swaps the two when `on` changes. False until there is one,
 * which is never in a browser that cannot draw 3D.
 */
export function useArena(board: Board | null, on: boolean): boolean {
  const me = mySeat.value;
  const [arena, setArena] = useState<Arena | null>(null);

  useEffect(() => {
    if (!board || me === null) return;
    let left = false;
    let made: Arena | null = null;
    const build = async (): Promise<void> => {
      const code = await retry(() => import("../../hound/arena.ts"));
      if (left) return;
      const { screen } = board;
      made = new code.Arena(screen, screen.parent, me, (input) => send({ type: "input", ...input }));
      setArena(made);
    };
    build().catch((error: unknown) => console.error("The arena did not load", error));
    return () => {
      left = true;
      setArena(null);
      made?.dispose();
    };
  }, [board, me]);

  // not as a prop, because a component can skip a message when two arrive together
  useEffect(() => (arena ? effect(() => arena.receive(round.value)) : undefined), [arena]);
  useEffect(() => (arena ? effect(() => arena.setNames(SEATS.map(who))) : undefined), [arena]);
  useEffect(() => (arena ? effect(() => arena.letCheer(resultsOpen.value)) : undefined), [arena]);

  useLayoutEffect(() => {
    if (!board || !arena || !on) return;
    board.screen.show(arena);
    return () => board.screen.show(board);
  }, [board, arena, on]);
  return arena !== null;
}
