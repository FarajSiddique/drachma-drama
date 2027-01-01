import "./canvas.ts";
import { beforeAll, expect, test, vi } from "vitest";
import { Actor } from "../../src/client/hound/actor.ts";
import { Effects } from "../../src/client/scene/effects.ts";
import { Hero } from "../../src/client/scene/hero.ts";
import type { Fighter } from "../../src/shared/minigames/hound/state.ts";
import { houndRules } from "../../src/shared/minigames/hound/rules.ts";
import { loadModels } from "./models.ts";

beforeAll(loadModels);

test.each<Fighter["doing"]>([
  { kind: "strike", landsAt: 101, until: 108 },
  { kind: "stun", until: 108 },
])("a winner the round stopped halfway through a $kind still cheers", (doing) => {
  const pose = vi.spyOn(Hero.prototype, "pose");
  const fighter: Fighter = { ...houndRules.create(() => 0.5).fighters[1], doing };
  const drawn = { seat: 1, fighter, tick: 100, x: 0, z: 0 } as const;
  const actor = new Actor(1, false);
  actor.frame(drawn, { dt: 0.016, time: 1, cheers: false }, new Effects());
  expect(pose).toHaveBeenLastCalledWith(doing.kind, ...pose.mock.lastCall!.slice(1));
  actor.frame(drawn, { dt: 0.016, time: 1, cheers: true }, new Effects());
  expect(pose).toHaveBeenLastCalledWith("cheer", 0.016);
});
