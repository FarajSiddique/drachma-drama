import { expect, test } from "@playwright/test";
import type { Practice } from "../../src/client/dev/practice.ts";

declare global {
  interface Window {
    practice?: Practice | null;
  }
}

// Drawing without a graphics card is slow, so the picture is small.
test.use({ viewport: { width: 512, height: 320 } });
test.setTimeout(120_000);

test("the arena draws every kind of attack, and the keys move your own hero", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  // a shader that does not compile is only a console error
  page.on("console", (m) => {
    if (m.type() === "error") problems.push(m.text());
  });
  await page.goto("/dev/hound?seed=11");
  await expect(page.locator(".board canvas")).toBeVisible({ timeout: 60_000 });
  await expect(page.locator(".arena-labels .yours")).toHaveText("You");
  await page.keyboard.down("a");
  const heading = () => page.evaluate(() => window.practice?.state.fighters[2].heading.x);
  await expect.poll(heading, { timeout: 30_000 }).toBe(-1);
  await page.keyboard.up("a");
  await expect.poll(heading, { timeout: 30_000 }).not.toBe(-1);
  // the results come only after every heart, fall and fire lane on the way there
  await expect(page.locator(".verdict")).toBeVisible({ timeout: 90_000 });
  await expect(page.locator(".verdict li")).toHaveCount(4);
  await expect(page.locator(".fighter")).toHaveCount(4);
  expect(problems).toEqual([]);
});
