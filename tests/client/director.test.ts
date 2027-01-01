import "./canvas.ts";
import { PerspectiveCamera } from "three";
import { beforeAll, expect, test } from "vitest";
import { Cast, type Jolts } from "../../src/client/board/cast.ts";
import { Director } from "../../src/client/board/director.ts";
import { place } from "../../src/client/board/places.ts";
import type { Voice } from "../../src/client/board/words.ts";
import { countedBy, finalCount } from "../../src/client/match/count.ts";
import { applyEvent, type MatchEvent } from "../../src/shared/board/events.ts";
import { worth, type MatchState } from "../../src/shared/board/match.ts";
import { eventMs } from "../../src/shared/board/pace.ts";
import { SEATS } from "../../src/shared/heroes.ts";
import { playBots, seeded } from "../shared/play.ts";
import { loadModels } from "./models.ts";

beforeAll(loadModels);

const QUIET: Voice = { say: () => {}, label: () => {} };
const STILL: Jolts = { shake: () => {}, flash: () => {} };

type Duel = Extract<MatchEvent, { kind: "duel" }>;

/** Few enough that a slow computer would draw as many. */
const PICTURES = 15;
/** Too small to see as a jump. A space is about 3 wide. */
const NEAR = 0.15;

/** Plays an event as the board does, and says who would jump when the next one starts. */
function jumps(cast: Cast, director: Director, before: MatchState, event: MatchEvent): string[] {
  const ms = eventMs(event);
  director.play({ event, startedAt: 0, ms }, before);
  for (let i = 0; i <= PICTURES; i++) {
    director.frame(ms / PICTURES / 1000, (i / PICTURES) * ms);
    cast.frame(ms / PICTURES / 1000);
  }
  const after = applyEvent(before, event);
  return SEATS.flatMap((seat) => {
    const { at } = place(after, seat);
    const [x, y, z] = cast.at(seat);
    const off = Math.hypot(x - at[0], y - at[1], z - at[2]);
    return off < NEAR ? [] : [`${event.kind}: seat ${seat} is ${off.toFixed(2)} away`];
  });
}

/** Whether someone who is not in the duel stands where it happens. */
const isWatched = ({ players, shades }: MatchState, { challenger, owner }: Duel): boolean =>
  SEATS.some((s) => s !== challenger && s !== owner && !shades.includes(s) && players[s].at === players[challenger].at);

test("every animation of a whole match ends where the next one starts", () => {
  const seen = new Set<string>();
  const problems: string[] = [];
  for (const seed of [1, 2, 3, 13]) {
    const { start, steps } = playBots(seeded(seed));
    const cast = new Cast(start, new PerspectiveCamera(), QUIET, STILL);
    const director = new Director(cast);
    let match = start;
    for (const seat of SEATS) cast.move(seat, place(start, seat));
    for (const event of steps.flat()) {
      if (eventMs(event) > 0) {
        seen.add(event.kind === "paid" ? event.why : event.kind);
        if (event.kind === "duel" && isWatched(match, event)) seen.add("watched duel");
        problems.push(...jumps(cast, director, match, event));
      }
      match = applyEvent(match, event);
      // as the board does when an event lands
      for (const seat of SEATS) cast.hero(seat).root.position.set(...place(match, seat).at);
      match.spaces.forEach((space, i) => cast.spaces[i]?.show(space));
    }
  }
  expect(problems).toEqual([]);
  expect([...seen]).toEqual(
    expect.arrayContaining([
      "moved",
      "claimed",
      "duel",
      "watched duel",
      "eliminated",
      "handedOver",
      "thief",
      "swapped",
      "waiting",
    ]),
  );
}, 60_000);

test("the final count adds up to what decided the match, from last place to first", () => {
  const { end } = playBots(seeded(5));
  if (end.phase.kind !== "over") throw new Error("The match is not over");
  const tallies = finalCount(end, end.phase.standings);
  expect(tallies.map((t) => t.seat).toReversed()).toEqual(
    end.phase.standings.filter((seat) => !end.shades.includes(seat)),
  );
  for (const tally of tallies) {
    expect(countedBy(tally, tally.from - 0.001)).toBe(0);
    expect(countedBy(tally, tally.from)).toBe(end.players[tally.seat].money);
    expect(countedBy(tally, tally.to)).toBe(worth(end, tally.seat));
  }
});
