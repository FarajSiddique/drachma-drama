import { pick, type Random } from "../../board/chance.ts";
import { SEATS } from "../../heroes.ts";
import { TICK_RATE, ticks } from "../minigame.ts";
import { hurt } from "./fighters.ts";
import { covers, edge, isOut, type Attack, type HoundEvent, type HoundState, type Spot } from "./state.ts";
import { HOUND } from "./tuning.ts";

const { arena, attack } = HOUND;
const HEADS = [0, 1, 2] as const;
/** How far outside the drawn fire or rock still burns. */
const MARGIN = 0.2;

const between = (from: number, to: number, random: Random): number => from + (to - from) * random();

/** 0 at the start of the round, 1 once the hound is at full speed. */
const heat = (state: HoundState): number => Math.min(1, state.tick / TICK_RATE / attack.fullSpeedAt);
const heated = ([from, to]: readonly [number, number], state: HoundState): number => from + (to - from) * heat(state);

/** Every fourth attack is all three heads at once, two before that is falling rock, and the rest are aimed fire. */
export function launch(state: HoundState, random: Random): void {
  state.volleys++;
  const turn = state.volleys % 4;
  if (turn === 2) dropRocks(state, random);
  else if (turn === 0 && heat(state) > 0.15) {
    for (const head of HEADS) breathe(state, head, (head - 1) * 0.42 + between(-0.16, 0.16, random), random);
  } else {
    const head = pick(HEADS, random);
    aim(state, head, 0.6, random);
    if (heat(state) > 0.35) {
      const other = pick(
        HEADS.filter((h) => h !== head),
        random,
      );
      aim(state, other, 1.6, random);
    }
  }
  state.nextVolleyAt = state.tick + ticks(heated(attack.every, state));
}

const target = (state: HoundState, random: Random): Spot =>
  pick(
    state.fighters.filter((f) => !isOut(f)),
    random,
  );
const headAt = (head: number): Spot => ({ x: (head - 1) * attack.heads.spread, z: attack.heads.z });

/** Fire towards someone, off by up to `spread` to either side. */
function aim(state: HoundState, head: number, spread: number, random: Random): void {
  const [from, to] = [headAt(head), target(state, random)];
  breathe(state, head, Math.atan2(to.x + between(-spread, spread, random) - from.x, to.z - from.z), random);
}

function breathe(state: HoundState, head: number, angle: number, random: Random): void {
  const { x, z } = headAt(head);
  // Fire stops where the arena does.
  let length = 6;
  while (length < 18 && edge({ x: x + Math.sin(angle) * length, z: z + Math.cos(angle) * length }) < 1.02) {
    length += 0.25;
  }
  state.attacks.push({
    kind: "lane",
    ...common(state, heated(attack.warning, state), attack.lane.time, random),
    x,
    z,
    head,
    angle,
    width: heated(attack.lane.width, state),
    length,
  });
}

function dropRocks(state: HoundState, random: Random): void {
  const count = Math.round(heated(attack.rock.count, state));
  for (let i = 0; i < count; i++) {
    const warning = heated(attack.warning, state) + 0.1 + i * attack.rock.stagger;
    state.attacks.push({
      kind: "rock",
      ...common(state, warning, attack.rock.time, random),
      ...(i < 2 ? near(target(state, random), random) : anywhere(random)),
      radius: attack.rock.radius,
    });
  }
}

const near = ({ x, z }: Spot, random: Random): Spot => ({
  x: x + between(-1, 1, random),
  z: z + between(-1, 1, random),
});
function anywhere(random: Random): Spot {
  const angle = between(0, 2 * Math.PI, random);
  const out = Math.sqrt(random()) * 0.85;
  return { x: Math.cos(angle) * out * arena.x, z: arena.middle + Math.sin(angle) * out * arena.z };
}

function common(
  state: HoundState,
  warning: number,
  time: number,
  random: Random,
): Pick<Attack, "id" | "warnedAt" | "landsAt" | "endsAt" | "missedBy"> {
  const landsAt = state.tick + ticks(warning);
  return {
    id: state.nextAttackId++,
    warnedAt: state.tick,
    landsAt,
    endsAt: landsAt + ticks(time),
    missedBy: SEATS.filter(() => random() < HOUND.bot.misses),
  };
}

/** Hurts everyone standing in fire or under a rock, then clears what is finished. */
export function burnAll(state: HoundState, random: Random): HoundEvent[] {
  const events: HoundEvent[] = [];
  const { tick } = state;
  for (const a of state.attacks) {
    if (tick < a.landsAt + ticks(attack.grace) || tick >= a.endsAt) continue;
    for (const seat of SEATS) {
      const f = state.fighters[seat];
      if (!covers(a, f, MARGIN)) continue;
      // Rocks throw you away from where they land. Fire throws you down the screen, a little to one side.
      const away: [number, number] =
        a.kind === "rock" ? [f.x - a.x, f.z - a.z] : [Math.cos(a.angle) * (random() - 0.5), 1];
      if (hurt(f, away, tick)) events.push({ kind: "burned", seat, by: a.kind });
    }
  }
  state.attacks = state.attacks.filter((a) => a.endsAt > tick);
  return events;
}
