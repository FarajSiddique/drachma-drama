import { expect, test, type Browser, type Page } from "@playwright/test";
import { takePicture } from "./picture.ts";

/** Two friends in one room, with bots in the other two seats, and the match started. */
async function startMatch(browser: Browser, errors: string[]): Promise<[Page, Page]> {
  const join = async (name: string, url: string, button: RegExp): Promise<Page> => {
    // separate contexts, because a seat is remembered per browser
    const page = await (await browser.newContext()).newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    // Two 3D boards are far too slow without a graphics card. The game has to work in a browser without 3D anyway.
    await page.addInitScript(() => {
      HTMLCanvasElement.prototype.getContext = () => null;
    });
    await page.goto(url);
    await page.getByLabel("Your name").fill(name);
    await page.getByRole("button", { name: button }).click();
    return page;
  };
  const ada = await join("Ada", "/", /Create a room/);
  await expect(ada).toHaveURL(/\/r\/[A-Z]{5}$/);
  const ben = await join("Ben", ada.url(), /Join room/);
  await expect(ada.getByText("Ben")).toBeVisible();
  await ada.getByRole("button", { name: "Start the match" }).click();
  return [ada, ben];
}
const roll = (page: Page) => page.getByRole("button", { name: /^Roll/ });
const getReady = (page: Page) => page.getByRole("button", { name: /^Ready/ });

/**
 * Waits until one of these players has to roll, and returns them. The match then holds still for 45 seconds. A bot can
 * land on a minigame before that, which takes over the screen.
 */
async function whoRolls(...pages: Page[]): Promise<Page> {
  for (;;) {
    for (const page of pages) {
      if (await roll(page).isVisible()) return page;
      // it may close between looking and clicking
      const ready = getReady(page);
      if (await ready.isVisible()) await ready.dispatchEvent("click", {}, { timeout: 2000 }).catch(() => null);
    }
    await pages[0]?.waitForTimeout(100);
  }
}
const money = (page: Page) => page.locator(".player-card .money").allTextContents();

const inRoundTwo = async (page: Page): Promise<boolean> => page.getByText("Round 2 of 10").isVisible();

/** Answers whatever this player is asked, the cheap way, until `done`. */
async function playUntil(page: Page, done: (page: Page) => Promise<boolean>): Promise<void> {
  while (!(await done(page))) {
    const button = roll(page).or(getReady(page)).or(page.locator("section.card:not(.watching) .option").last()).first();
    // it may close between looking and clicking
    if (await button.isVisible()) await button.click({ timeout: 2000 }).catch(() => null);
    await page.waitForTimeout(100);
  }
}

test("two friends and two bots play, watch each other, reload and end the match", async ({ browser }, info) => {
  // a minigame takes most of a minute, and round one can have several
  test.setTimeout(400_000);
  const errors: string[] = [];
  const [ada, ben] = await startMatch(browser, errors);
  await expect(ada.getByText("Round 1 of 10")).toBeVisible();
  await expect(ben.getByRole("listitem").filter({ hasText: "bot" })).toHaveCount(2);
  await expect(ben.getByRole("button", { name: "End match" })).toBeHidden();

  // the first person to be up rolls, and the other watches with nothing to click
  const first = await whoRolls(ada, ben);
  const other = first === ada ? ben : ada;
  await expect(first).toHaveTitle("Your turn");
  await expect(roll(other)).toBeHidden();
  await expect(other.getByRole("timer")).toBeVisible();
  await first.keyboard.press("Space");
  await expect(first.locator(".feed")).toContainText("You rolled");
  await expect(other.locator(".feed")).toContainText(first === ada ? "Ada rolled" : "Ben rolled");

  await Promise.all([ada, ben].map((page) => playUntil(page, inRoundTwo)));
  await whoRolls(ada, ben);
  await expect.poll(async () => JSON.stringify(await money(ada))).toBe(JSON.stringify(await money(ben)));
  await takePicture(ada, info, "1-round-two");

  // a reload lands in the same match
  await ben.reload();
  await expect(ben.getByText(/Round \d+ of 10/)).toBeVisible();
  await expect(ben.locator(".player-card").nth(1)).toContainText("You");

  // someone who leaves is covered at once, and gets back in with the link
  const link = ben.url();
  await ben.getByRole("button", { name: "Leave" }).click();
  await ben.getByRole("dialog").getByRole("button", { name: "Leave" }).click();
  await expect(ada.getByText("bot playing")).toBeVisible();
  await ben.goto(link);
  await expect(ada.getByText("bot playing")).toBeHidden();

  await ada.getByRole("button", { name: "End match" }).click();
  await ada.getByRole("dialog").getByRole("button", { name: "End match" }).click();
  await expect(ada.getByRole("button", { name: "Start the match" })).toBeVisible();
  await expect(ben.getByText("The host starts the match")).toBeVisible();
  expect(errors).toEqual([]);
});

test("a trade is offered, countered and accepted, while the offer is being watched", async ({ browser }, info) => {
  test.setTimeout(400_000);
  const errors: string[] = [];
  const [ada, ben] = await startMatch(browser, errors);
  const isUp = async (page: Page): Promise<boolean> => roll(page).isVisible();
  // someone may have to sit through a bot's minigame first
  await expect.poll(async () => (await isUp(ada)) || (await isUp(ben)), { timeout: 200_000 }).toBe(true);
  const [from, to, fromName, toName] = (await isUp(ada)) ? [ada, ben, "Ada", "Ben"] : [ben, ada, "Ben", "Ada"];
  const before = await money(from);

  await from.keyboard.press("t");
  const builder = from.getByRole("region", { name: "Offer a trade" });
  await expect(to.getByText(`${fromName} is building an offer`)).toBeVisible();
  await from.keyboard.press("Escape");
  await expect(roll(from)).toBeVisible();
  await from.getByRole("button", { name: /^Trade/ }).click();
  await builder.getByRole("button", { name: `${toName} 400` }).click();
  const mine = builder.getByRole("group", { name: "You give" });
  await mine.getByRole("slider").fill("50");
  await mine.getByRole("button", { name: "5 more" }).click();
  await from.screenshot({ path: info.outputPath("1-offer.png") });
  await builder.getByRole("button", { name: `Send to ${toName}` }).click();

  const offer = to.getByRole("region", { name: "Trade" });
  await expect(offer).toContainText(`${fromName} offers you a trade`);
  await expect(from.getByRole("region", { name: "Trade" })).toContainText(`${toName} is deciding`);
  await expect(from.getByRole("button", { name: "Accept" })).toBeHidden();
  await offer.getByRole("button", { name: "Counter" }).click();
  await to
    .getByRole("group", { name: `${fromName} gives` })
    .getByRole("slider")
    .fill("70");
  await to.getByRole("button", { name: `Send to ${fromName}` }).click();

  await expect(from.getByRole("heading", { name: `${toName} counters your offer` })).toBeVisible();
  await expect(from.getByRole("button", { name: "Counter" })).toBeHidden();
  await from.getByRole("button", { name: "Accept" }).click();
  await expect(to.getByRole("heading", { name: `${fromName} accepted` })).toBeVisible();
  await expect(to.locator(".feed")).toContainText(`${fromName} paid you 70`);
  await expect(roll(from)).toBeVisible();
  await expect(from.getByRole("button", { name: /^Trade/ })).toBeDisabled();

  const after = await money(from);
  const mineAt = fromName === "Ada" ? 0 : 1;
  expect(Number(after[mineAt])).toBe(Number(before[mineAt]) - 70);
  expect(errors).toEqual([]);
});

test("the board can be seen whole, and Space still rolls after switching", async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 512, height: 320 });
  await page.goto("/");
  await page.getByLabel("Your name").fill("Ada");
  await page.getByRole("button", { name: /Create a room/ }).click();
  await page.getByRole("button", { name: "Start the match" }).click();
  await expect(page.locator(".board canvas")).toBeVisible({ timeout: 30_000 });
  await whoRolls(page);
  await expect(page.locator(".portraits")).toHaveCSS("opacity", "0");
  const whole = page.getByRole("button", { name: "Whole board" });
  await whole.click();
  await expect(page.locator(".portraits")).toHaveCSS("opacity", "1", { timeout: 15_000 });
  await page.keyboard.press("Space");
  await expect(page.locator(".feed")).toContainText("You rolled", { timeout: 15_000 });
  await expect(whole).toHaveAttribute("aria-pressed", "true");
});
