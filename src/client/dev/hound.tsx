/**
 * A round of Hound's minigame against bots, with no room and no match around it. Only the dev server serves this page.
 *
 * Options in the address: you (seat), lag (ms each way), jitter (ms), freeze (ms without a message, every 5 seconds),
 * ready (stays on the Ready screen), seed.
 */
import "@fontsource/caesar-dressing/latin-400.css";
import "@fontsource/spectral/latin-400.css";
import "../style.css";
import "../ui/match/match.css";
import { effect } from "@preact/signals";
import { render } from "preact";
import { useState } from "preact/hooks";
import { SEATS } from "../../shared/heroes.ts";
import { eventMs } from "../../shared/board/pace.ts";
import type { PlayerView, RoomView } from "../../shared/protocol.ts";
import type { Board } from "../board/board.ts";
import { BoardView } from "../board/view.tsx";
import { Arena } from "../hound/arena.ts";
import { who } from "../match/people.ts";
import { stage } from "../match/playback.ts";
import { mySeat, room, round, status } from "../net/room.ts";
import { HoundRound } from "../ui/hound/hound.tsx";
import { resultsOpen } from "../ui/hound/told.ts";
import { Practice } from "./practice.ts";
import { SAMPLES } from "./samples.ts";

declare global {
  interface Window {
    /** For tests. */
    practice: Practice | null;
  }
}

const options = new URLSearchParams(location.search);
const number = (name: string, fallback: number): number => Number(options.get(name) ?? fallback);
const you = SEATS.find((s) => s === number("you", 2)) ?? 2;
const [lag, jitter, freeze] = [number("lag", 40), number("jitter", 10), number("freeze", 0)];

const person = (name: string): PlayerView => ({ name, connected: true, covered: false });
const view: RoomView = {
  code: "BCDFG",
  board: "styx",
  host: you,
  players: SEATS.map((s) => (s === 3 ? null : person(["Ada", "Ben", "Cleo"][s] ?? ""))),
  playing: true,
  building: null,
};
status.value = "open";
room.value = view;
mySeat.value = you;

function lagAt(now: number): number {
  const into = now % 5000;
  return lag + Math.random() * jitter + (into < freeze ? freeze - into : 0);
}

/** Repeats the same rolls every time when the address has a seed. */
function chance(): () => number {
  let state = number("seed", 0);
  if (state === 0) return Math.random;
  return () => {
    state = (state * 48_271) % 2_147_483_647;
    return state / 2_147_483_647;
  };
}

function Page() {
  const [draws, setDraws] = useState(false);
  const begin = (board: Board | null): void => {
    if (!board) return;
    const practice = new Practice(you, { random: chance(), lag: lagAt });
    window.practice = practice;
    const { screen } = board;
    const arena = new Arena(screen, screen.parent, you, (input) => {
      practice.send(input, performance.now());
      return true;
    });
    arena.setNames(SEATS.map(who));
    effect(() => arena.receive(round.value));
    effect(() => arena.letCheer(resultsOpen.value));
    round.value = practice.readyScreen();
    screen.show(arena);
    if (options.has("ready")) return;
    practice.start(performance.now());
    const timer = setInterval(() => {
      for (const { item } of practice.update(performance.now())) {
        round.value = item;
        if (item.kind !== "over") continue;
        clearInterval(timer);
        const event = { kind: "minigameEnded", id: "hound", ranking: item.places.map((p) => p.seat) } as const;
        stage.value = { event, startedAt: performance.now(), ms: eventMs(event) };
      }
    }, 4);
  };
  return (
    <main class="match in-arena">
      <div class="behind">
        <BoardView
          match={SAMPLES.start}
          you={you}
          view="close"
          covered={{ top: 0, right: 0, bottom: 0, left: 0 }}
          onBoard={begin}
          onDraws={setDraws}
        />
      </div>
      <HoundRound match={SAMPLES.start} view={view} playing={stage.value} drawn={draws} />
    </main>
  );
}

const root = document.getElementById("app");
if (!root) throw new Error("hound.html has no #app");
render(<Page />, root);
