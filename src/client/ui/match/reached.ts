import { useEffect, useState } from "preact/hooks";
import type { Playing } from "../../match/playback.ts";

/** True once this much of what is playing has been shown, from 0 to 1. */
export function useReached(playing: Playing | null, share: number): boolean {
  const [reached, setReached] = useState<Playing | null>(null);
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => setReached(playing), playing.startedAt + playing.ms * share - performance.now());
    return () => clearTimeout(timer);
  }, [playing, share]);
  return playing !== null && reached === playing;
}

/** How much of what is playing has been shown, from 0 to 1. For cards that change as it goes on. */
export function useShare({ startedAt, ms }: Playing): number {
  const [share, setShare] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setShare(Math.min(1, (performance.now() - startedAt) / ms)), 50);
    return () => clearInterval(timer);
  }, [startedAt, ms]);
  return share;
}
