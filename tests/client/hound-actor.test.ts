import "./canvas.ts";
import { beforeAll, expect, test, vi } from "vitest";
import { Actor } from "../../src/client/hound/actor.ts";
import { celebrating } from "../../src/client/hound/session.ts";
import { Effects } from "../../src/client/scene/effects.ts";
import { Hero } from "../../src/client/scene/hero.ts";
import type { Fighter } from "../../src/shared/minigames/hound/state.ts";
import { houndRules } from "../../src/shared/minigames/hound/rules.ts";
import { loadModels } from "./models.ts";

beforeAll(loadModels);

test.each<{ doing: Fighter["doing"]; x: number }>([
  { doing: { kind: "strike", landsAt: 101, until: 108 }, x: 10 },
  { doing: { kind: "stun", until: 108 }, x: 10 },
  // back near the middle, as the rules do it
  { doing: { kind: "fall", until: 101 }, x: 3 },
])("a winner the round stopped during a $doing.kind stands on the floor and cheers", ({ doing, x }) => {
  const pose = vi.spyOn(Hero.prototype, "pose");
  const fighter: Fighter = { ...houndRules.create(() => 0.5).fighters[1], doing, safeUntil: 200 };
  const actor = new Actor(1, false);
  const winner = celebrating({ seat: 1, fighter, tick: 100, x: 10, z: 2 });
  actor.frame(winner, { dt: 0.016, time: 1, cheers: true }, new Effects());
  expect(pose.mock.lastCall?.[0]).toBe("cheer");
  // not blinking either, as someone just hit does
  expect(actor.root.children[0]).toMatchObject({ visible: true, position: { x, y: -0 } });
});
