import { computed, effect, signal } from "@preact/signals";
import { eventMs } from "../../../shared/board/pace.ts";
import type { RoundView } from "../../../shared/protocol.ts";
import { stage } from "../../match/playback.ts";
import { round } from "../../net/room.ts";

/**
 * How a round ended arrives a second before the results card opens. Nothing on screen may give it away until then, or a
 * bot would be marked out while it still stands in the arena.
 */
const HOLD_MS = 1000;

/** Whether the results card may open, and the winner cheer. */
export const resultsOpen = signal(false);
effect(() => {
  resultsOpen.value = false;
  const playing = stage.value;
  if (playing?.event.kind !== "minigameEnded") return;
  // shorter on a screen that is catching up
  const hold = (HOLD_MS / eventMs(playing.event)) * playing.ms;
  const timer = setTimeout(
    () => {
      resultsOpen.value = true;
    },
    playing.startedAt + hold - performance.now(),
  );
  return () => clearTimeout(timer);
});

/** The round as it was before its results came. */
const live = signal<RoundView | null>(null);
effect(() => {
  if (round.value?.kind !== "over") live.value = round.value;
});

/** The round as far as this screen may tell it. */
export const told = computed(() => (resultsOpen.value ? round.value : live.value));
