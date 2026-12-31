import * as v from "valibot";
import { SEATS } from "../heroes.ts";
import { BOON_IDS } from "./match.ts";
import { SPACE_COUNT } from "./spaces.ts";

const SeatNumber = v.picklist(SEATS);
const SpaceNumber = v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(SPACE_COUNT - 1));

/** Everything a player can choose to do on the board. Bots send the same ones. */
export const Action = v.variant("kind", [
  v.object({ kind: v.literal("roll") }),
  v.object({ kind: v.literal("claim") }),
  v.object({ kind: v.literal("raise") }),
  /** Leaves a shrine unclaimed or unraised. */
  v.object({ kind: v.literal("pass") }),
  v.object({ kind: v.literal("pay") }),
  v.object({ kind: v.literal("duel") }),
  v.object({ kind: v.literal("ward") }),
  v.object({ kind: v.literal("rob"), seat: SeatNumber }),
  v.object({ kind: v.literal("boon"), boon: v.picklist(BOON_IDS) }),
  /** Every shrine that goes, in one choice. */
  v.object({ kind: v.literal("handOver"), spaces: v.pipe(v.array(SpaceNumber), v.maxLength(SPACE_COUNT)) }),
  v.object({ kind: v.literal("gift"), seat: SeatNumber }),
]);
export type Action = v.InferOutput<typeof Action>;
