import { expect, test, type ConsoleMessage, type Page } from "@playwright/test";
import type { Board } from "../../src/client/board/board.ts";
import type { SceneName } from "../../src/client/dev/scenes.ts";

declare global {
  interface Window {
    board?: Board | null;
    playScene?: (name: SceneName | null) => void;
  }
}

// Drawing without a graphics card takes half a second a frame. So the picture is small, and tests send clicks directly
// where a real click would wait for several frames.
test.use({ viewport: { width: 512, height: 320 }, contextOptions: { reducedMotion: "reduce" } });
test.setTimeout(120_000);

// the files themselves, not the modules that hold their addresses
const MODELS = /\.glb$/;
const ready = (page: Page) => page.waitForFunction(() => Boolean(window.board));

test("every sample match and animation draws, and closing the board frees the graphics card", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  // a shader that does not compile is only a console error
  page.on("console", (m: ConsoleMessage) => {
    if (m.type() === "error") problems.push(m.text());
  });
  await page.goto("/dev/board?view=whole");
  await ready(page);
  for (const name of ["middle", "temples", "crowd", "shades", "start"]) {
    await page.getByRole("button", { name }).dispatchEvent("click");
    await page.evaluate(
      () =>
        new Promise((done) => {
          requestAnimationFrame(() => requestAnimationFrame(done));
        }),
    );
  }
  // between them these use every effect: dice, sparks, coins, words, river fire and the fire that sweeps the screen
  for (const [scene, seconds] of [
    ["duel", 3],
    ["theft", 1.5],
    ["out", 4],
    ["to minigame", 3],
  ] as const) {
    await page.evaluate((name) => window.playScene?.(name), scene);
    await page.waitForTimeout(seconds * 1000);
  }
  await page.evaluate(() => window.playScene?.(null));
  const renderer = await page.evaluateHandle(() => window.board?.screen.renderer);
  const memory = () => renderer.evaluate((r) => (r ? { ...r.info.memory } : null));
  expect((await memory())?.geometries).toBeGreaterThan(50);
  await page.getByRole("button", { name: "Unmount" }).dispatchEvent("click");
  await expect.poll(memory).toMatchObject({ geometries: 0, textures: 0 });
  await page.getByRole("button", { name: "Mount", exact: true }).dispatchEvent("click");
  await ready(page);
  expect(problems).toEqual([]);
});

test("hovering reports each space, and the camera holds still with reduced motion", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 640 });
  await page.goto("/dev/board?view=whole");
  await ready(page);
  const middles = await page.evaluate(() => {
    const board = window.board;
    if (!board) throw new Error("The board is gone");
    const { camera, scene } = board.stage;
    // the pointer works without the picture, which takes a second a frame to draw here
    scene.visible = false;
    return board.spaces.map(({ root }) => {
      // the first child stands on the space, and the others belong to its shrine
      const p = root.children[0]!.position.clone().project(camera);
      return { x: ((p.x + 1) / 2) * innerWidth, y: ((1 - p.y) / 2) * innerHeight };
    });
  });
  expect(middles).toHaveLength(24);
  expect(await page.evaluate(() => window.board?.camera.drifts)).toBe(false);
  for (const [space, { x, y }] of middles.entries()) {
    await page.mouse.move(x, y);
    await expect(page.getByRole("status")).toHaveText(`Space ${space}`);
  }
  await page.mouse.move(512, 620);
  await expect(page.getByRole("status")).toHaveText("No space");
});

test("with reduced motion, numbers over the board still go away", async ({ page }) => {
  await page.goto("/dev/board?view=whole");
  await ready(page);
  await page.evaluate(() => {
    // they are page elements, and drawing the picture would leave no time to look at them
    if (window.board) window.board.stage.scene.visible = false;
    window.playScene?.("theft");
  });
  const numbers = page.locator(".words .rising");
  await numbers.first().waitFor();
  await expect(numbers).toHaveCount(0);
});

test("a download that fails twice still arrives", async ({ page }) => {
  const tries = new Map<string, number>();
  await page.route(MODELS, async (route) => {
    const url = route.request().url();
    tries.set(url, (tries.get(url) ?? 0) + 1);
    if ((tries.get(url) ?? 0) < 3) await route.abort();
    else await route.continue();
  });
  await page.goto("/dev/board");
  await expect(page.getByRole("progressbar")).toBeVisible();
  await ready(page);
  expect([...tries.values()]).toEqual(Array.from({ length: 8 }, () => 3));
});

test("a download that keeps failing offers a reload", async ({ page }) => {
  await page.route(MODELS, (route) => route.abort());
  await page.goto("/dev/board");
  await expect(page.getByRole("alert")).toContainText("The board did not download");
  await page.unroute(MODELS);
  await page.getByRole("button", { name: "Reload" }).click();
  await ready(page);
});

test("a browser without 3D says so", async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto("/dev/board");
  await expect(page.getByRole("alert")).toContainText("This browser cannot draw the 3D board");
});

test("a graphics card that stops says so, and the board comes back when it does", async ({ page }) => {
  await page.goto("/dev/board");
  await ready(page);
  const card = await page.evaluateHandle(() =>
    window.board?.screen.renderer.getContext().getExtension("WEBGL_lose_context"),
  );
  await card.evaluate((c) => c?.loseContext());
  await expect(page.getByRole("alert")).toContainText("The graphics card stopped");
  // so the match shows dice and duels as flat cards meanwhile
  expect(await page.evaluate(() => window.board)).toBeNull();
  await card.evaluate((c) => c?.restoreContext());
  await expect(page.getByRole("alert")).toBeHidden();
  await ready(page);
});
