import { useEffect, useMemo } from "preact/hooks";
import { PACE } from "../../../shared/board/pace.ts";
import { SEATS } from "../../../shared/heroes.ts";
import { HOUND } from "../../../shared/minigames/hound/tuning.ts";
import { NAMES } from "../../../shared/names.ts";
import type { RoomView } from "../../../shared/protocol.ts";
import { isMe, list, nameOf } from "../../match/people.ts";
import { send } from "../../net/connection.ts";
import { round } from "../../net/room.ts";
import { Clock } from "../match/clock.tsx";

const GOAL = `Dodge the hound's fire and falling rocks, and shove rivals into both, or over the edge. You have ${HOUND.hearts} hearts. The last one standing wins.`;

const getReady = (): void => void send({ type: "ready" });

/** Explains the minigame. It leaves the front of the arena clear, so everyone can find their hero. */
export function Ready({ view }: { view: RoomView }) {
  const now = round.value?.kind === "ready" ? round.value : null;
  const startsAt = useMemo(() => performance.now() + (now?.startsIn ?? 0), [now]);
  const mine = now?.ready.some(isMe) ?? false;
  const waiting = SEATS.filter((s) => view.players[s]?.connected && !now?.ready.includes(s));

  useEffect(() => {
    if (mine) return;
    const press = (e: KeyboardEvent): void => {
      if (e.repeat || (e.key !== " " && e.key !== "Enter")) return;
      if (document.querySelector("dialog[open], button:focus-visible")) return;
      e.preventDefault();
      getReady();
    };
    addEventListener("keydown", press);
    return () => removeEventListener("keydown", press);
  }, [mine]);

  return (
    <div class="card ready" role="region" aria-label={NAMES.minigames.hound}>
      <Clock closesAt={startsAt} total={PACE.ready} />
      <div>
        <h2>{NAMES.minigames.hound}</h2>
        <p>{GOAL}</p>
        {mine ? (
          <p class="waiting" role="status">
            {waiting.length > 0 ? `Waiting for ${list(waiting.map(nameOf))}` : "Starting"}
          </p>
        ) : (
          <button type="button" class="big" onMouseDown={(e) => e.preventDefault()} onClick={getReady}>
            Ready <kbd>Space</kbd>
          </button>
        )}
      </div>
      <dl class="keys">
        <dt>
          <kbd>W</kbd>
          <kbd>A</kbd>
          <kbd>S</kbd>
          <kbd>D</kbd> or arrows
        </dt>
        <dd>Move</dd>
        <dt>
          <kbd>Space</kbd>
        </dt>
        <dd>Dash through danger. The ring under you refills when it is ready.</dd>
        <dt>
          <kbd>E</kbd>
          <kbd>J</kbd> or click
        </dt>
        <dd>Shove whoever is in front of you</dd>
      </dl>
    </div>
  );
}
