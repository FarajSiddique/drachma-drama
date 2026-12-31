import { expect, test } from "@playwright/test";
import type { Practice } from "../../src/client/dev/practice.ts";

declare global {
  interface Window {
    practice?: Practice | null;
    /** The sideways push of every input the page has sent. */
    pushes: number[];
  }
}

// Drawing without a graphics card is slow, so the picture is small.
test.use({ viewport: { width: 512, height: 320 } });
test.setTimeout(120_000);

test("the arena draws every kind of attack, and the keys reach your own hero", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  // a shader that does not compile is only a console error
  page.on("console", (m) => {
    if (m.type() === "error") problems.push(m.text());
  });
  await page.goto("/dev/hound?seed=11");
  await expect(page.locator(".board canvas")).toBeVisible({ timeout: 60_000 });
  await expect(page.locator(".arena-labels .yours")).toHaveText("You");
  // Without a graphics card a picture can take seconds, so nothing can hurt anyone until the key is let go. A bot also plays
  // for anyone that slow, so this looks at what the page sends and not at where the hero goes.
  await page.evaluate(() => {
    const { practice } = window;
    if (!practice) throw new Error("The round has not begun");
    const send = practice.send.bind(practice);
    window.pushes = [];
    for (const fighter of practice.state.fighters) fighter.safeUntil = Infinity;
    practice.send = (input, now) => {
      window.pushes.push(input.x);
      send(input, now);
    };
  });
  const push = () => page.evaluate(() => window.pushes.at(-1));
  await page.keyboard.down("a");
  await expect.poll(push, { timeout: 30_000, intervals: [100] }).toBe(-1);
  await page.keyboard.up("a");
  await expect.poll(push, { timeout: 30_000, intervals: [100] }).toBe(0);
  await page.evaluate(() => {
    for (const fighter of window.practice?.state.fighters ?? []) fighter.safeUntil = 0;
  });
  // the results come only after every heart, fall and fire lane on the way there
  await expect(page.locator(".verdict")).toBeVisible({ timeout: 90_000 });
  await expect(page.locator(".verdict li")).toHaveCount(4);
  await expect(page.locator(".fighter")).toHaveCount(4);
  expect(problems).toEqual([]);
});
