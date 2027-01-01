import { signal } from "@preact/signals";
import { applyEvent, type MatchEvent } from "../../shared/board/events.ts";
import type { MatchState } from "../../shared/board/match.ts";
import { eventMs, pickMs, playedMs } from "../../shared/board/pace.ts";
import type { Seat } from "../../shared/heroes.ts";
import type { Choice, Moment, ServerMessage } from "../../shared/protocol.ts";
import { choiceLine, eventLine, type Line } from "./story.ts";

/**
 * Plays what the server sends, one event at a time. Everything on screen reads `shown`, which only changes as each
 * event lands, so nobody sees a result before they have watched it happen.
 */

/** The match as far as this screen has shown it. */
export const shown = signal<MatchState | null>(null);
/** One event being shown. */
export interface Playing {
  readonly event: MatchEvent;
  /** On the clock of `performance.now()`. */
  readonly startedAt: number;
  /** How long it takes on this screen. */
  readonly ms: number;
}
/** What is happening right now. */
export const stage = signal<Playing | null>(null);
/** The option someone else just chose, lit up before it happens. That can be a bot choosing for this player. */
export const pick = signal<Choice | null>(null);
/** The choice being waited for. Null while something is still playing, or once this player has answered. */
export const open = signal<{ step: number; closesAt: number } | null>(null);
export const feed = signal<readonly (Line & { id: number })[]>([]);

type Played = Extract<ServerMessage, { type: "played" }>;

const FEED_LINES = 5;
/** Further behind than this, skip to the present. Any less, play at double speed. */
const SKIP_MS = 8000;
const LATE_MS = 400;

let queue: Played[] = [];
/** Goes up when the queue is thrown away, so the loop that was playing it stops. */
let run = 0;
let playing = false;
let skipping = false;
/** When the server thinks this screen will have caught up. */
let opensAt = 0;
/** When the newest choice runs out. Set on arrival, because a message can wait in the queue for seconds. */
let closesAt = 0;
let lineId = 0;
let finishWait: (() => void) | null = null;

/** Throws away anything still playing and shows this moment, or nothing. */
export function jumpTo(moment: Moment | null): void {
  run++;
  queue = [];
  playing = skipping = false;
  finishWait?.();
  stage.value = pick.value = null;
  shown.value = moment?.match ?? null;
  open.value = moment && { step: moment.step, closesAt: performance.now() + moment.clock.closesIn };
  if (!moment) feed.value = [];
}

export function playNext(message: Played, me: Seat | null): void {
  queue.push(message);
  open.value = null;
  opensAt = performance.now() + message.clock.opensIn;
  closesAt = performance.now() + message.clock.closesIn;
  if (!playing) void drain(me);
}

async function drain(me: Seat | null): Promise<void> {
  const mine = run;
  playing = true;
  for (let next = queue.shift(); next; next = queue.shift()) {
    if (!(await perform(next, me, () => mine === run))) return;
    shown.value = next.match;
    if (queue.length === 0) open.value = { step: next.step, closesAt };
  }
  playing = skipping = false;
}

/** False if this run was thrown away part way. */
async function perform({ choice, events }: Played, me: Seat | null, current: () => boolean): Promise<boolean> {
  if (choice && shown.value) say(choiceLine(choice, shown.value));
  // Whoever clicked has already seen their own card close.
  if (choice && (choice.seat !== me || choice.by !== "player")) {
    pick.value = choice;
    await wait(pickMs(choice.action) / speed(playedMs(choice.action, events)));
    if (!current()) return false;
    pick.value = null;
  }
  for (const [i, event] of events.entries()) {
    const before = shown.value;
    if (!before) return false;
    const ms = eventMs(event) / speed(playedMs(null, events.slice(i)));
    stage.value = { event, startedAt: performance.now(), ms };
    await wait(ms);
    if (!current()) return false;
    say(eventLine(event, before));
    shown.value = applyEvent(before, event);
  }
  stage.value = null;
  return true;
}

/** `left` is how much of the current message is still to play. */
function speed(left: number): number {
  const queued = queue.reduce((sum, m) => sum + playedMs(m.choice?.action ?? null, m.events), 0);
  const behind = performance.now() + left + queued - opensAt;
  if (behind > SKIP_MS) skipping = true;
  if (skipping) return Infinity;
  return behind > LATE_MS ? 2 : 1;
}

/** A hidden tab does not wait, so coming back to it always shows the present. */
async function wait(ms: number): Promise<void> {
  if (ms === 0 || document.hidden) return;
  await new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, ms);
    finishWait = () => {
      clearTimeout(timer);
      resolve();
    };
  });
  finishWait = null;
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) finishWait?.();
});

function say(line: Line | null): void {
  if (line) feed.value = [...feed.value, { ...line, id: lineId++ }].slice(-FEED_LINES);
}
