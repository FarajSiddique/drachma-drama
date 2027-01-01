import { useEffect, useState } from "preact/hooks";
import { PACE } from "../../../shared/board/pace.ts";

const LOW = 10;

/** Counts down to when a bot answers instead. */
export function Clock({ closesAt, total = PACE.choice }: { closesAt: number; total?: number }) {
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(performance.now()), 250);
    return () => clearInterval(timer);
  }, []);
  // This screen may open the choice a moment before the server does.
  const left = Math.min(total, Math.max(0, closesAt - now));
  const seconds = Math.ceil(left / 1000);
  return (
    <span
      class={seconds <= LOW ? "clock low" : "clock"}
      role="timer"
      aria-label={`${seconds} seconds left`}
      style={{ "--left": `${(left / total) * 100}%` }}
    >
      {seconds}
    </span>
  );
}
