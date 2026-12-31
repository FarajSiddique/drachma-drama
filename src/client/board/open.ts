import type { MatchState } from "../../shared/board/match.ts";
import type { Seat } from "../../shared/heroes.ts";
import { Screen } from "../scene/screen.ts";
import { Board } from "./board.ts";

export interface OpenBoard {
  readonly board: Board;
  /** Frees everything it put on the graphics card and the page. */
  readonly close: () => void;
}

/** Puts a board on the page. The models must be loaded. Null means the browser cannot draw 3D. */
export function openBoard(parent: HTMLElement, match: MatchState, you: Seat | null): OpenBoard | null {
  let screen: Screen;
  try {
    screen = new Screen(parent);
  } catch (error) {
    console.error("This browser cannot draw 3D", error);
    return null;
  }
  try {
    const board = new Board(screen, parent, match, you);
    screen.show(board);
    return {
      board,
      close: () => {
        board.dispose();
        screen.dispose();
      },
    };
  } catch (error) {
    // nobody else can close a board that never opened
    screen.dispose();
    throw error;
  }
}
