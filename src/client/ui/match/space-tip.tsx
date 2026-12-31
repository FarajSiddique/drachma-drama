import { ECONOMY } from "../../../shared/board/economy.ts";
import type { MatchState } from "../../../shared/board/match.ts";
import type { SpaceKind } from "../../../shared/board/spaces.ts";
import { godOf, tolls } from "../../match/cards.ts";
import { SPACE_MARKS } from "../../match/icons.ts";
import { who } from "../../match/people.ts";
import { shrineName } from "../../match/story.ts";

const ABOUT: Record<Exclude<SpaceKind, "shrine">, readonly [string, string]> = {
  gate: ["The gate", `Reach it to collect ${ECONOMY.passGate}.`],
  fate: ["The Fates", "Draw a card, good or bad."],
  boon: ["A boon", "Pick a gift from the gods."],
  thief: ["Thieves' crossing", `Rob a rival of up to ${ECONOMY.thief}.`],
  minigame: ["Minigame", `Everyone plays. First place wins ${ECONOMY.minigamePrizes[0]}.`],
};

const flip = (at: number, size: number): string => (at > size * 0.7 ? "calc(-100% - 36px)" : "0px");

/** Right of and below the mouse, or on the other side near the edges of the window, where it would be cut off. */
function beside(x: number, y: number): { left: string; top: string; translate: string } {
  return { left: `${x + 18}px`, top: `${y + 18}px`, translate: `${flip(x, innerWidth)} ${flip(y, innerHeight)}` };
}

/** What the space under the mouse is, next to the mouse. */
export function SpaceTip({ match, space, x, y }: { match: MatchState; space: number; x: number; y: number }) {
  const found = match.spaces[space];
  if (!found) return null;
  const place = beside(x, y);
  if (found.kind !== "shrine") {
    const [title, text] = ABOUT[found.kind];
    return (
      <div class="plate tip" style={{ ...place, "--c": SPACE_MARKS[found.kind].color }}>
        <h3>{title}</h3>
        <p>{text}</p>
      </div>
    );
  }
  const toll = tolls(match, space, found.owner ?? match.turn);
  return (
    <div class="plate tip" style={{ ...place, "--c": godOf(match, space).color }}>
      <h3>{shrineName(match, space)}</h3>
      <dl>
        <div>
          <dt>Owner</dt>
          <dd>{found.owner === null ? "Nobody" : who(found.owner)}</dd>
        </div>
        <div>
          <dt>Price</dt>
          <dd>{found.price}</dd>
        </div>
        <div>
          <dt>{found.owner === null ? "Toll if claimed" : "Toll now"}</dt>
          <dd>{toll.now}</dd>
        </div>
        {found.level === 1 && (
          <div>
            <dt>As a temple</dt>
            <dd>{toll.temple}</dd>
          </div>
        )}
      </dl>
    </div>
  );
}
