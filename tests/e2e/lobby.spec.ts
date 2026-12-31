import { expect, test, type Page } from "@playwright/test";
import { NAMES } from "../../src/shared/names.ts";

const sea = NAMES.boards.sea.name;

test("four friends join a room, and one drops out and returns", async ({ browser }, info) => {
  const pages: Page[] = [];
  const errors: string[] = [];
  for (let i = 0; i < 4; i++) {
    // separate contexts, because a seat is remembered per browser
    const page = await (await browser.newContext()).newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    pages.push(page);
  }
  const [ada, ben, cleo, dev] = pages as [Page, Page, Page, Page];

  await ada.goto("/");
  await expect(ada.getByRole("button", { name: "Create a room" })).toBeDisabled();
  await ada.getByLabel("Your name").fill("Ada");
  await ada.screenshot({ path: info.outputPath("1-home.png") });
  await ada.getByRole("button", { name: "Create a room" }).click();
  await expect(ada).toHaveURL(/\/r\/[A-Z]{5}$/);
  const code = ada.url().slice(-5);

  // Ben and Cleo use the link, Dev types the code
  for (const [page, name] of [
    [ben, "Ben"],
    [cleo, "Cleo"],
  ] as const) {
    await page.goto(ada.url());
    await page.getByLabel("Your name").fill(name);
    await page.getByRole("button", { name: `Join room ${code}` }).click();
  }
  await dev.goto("/");
  await dev.getByLabel("Your name").fill("Dev");
  await dev.getByLabel("Or join with a code").fill(code.toLowerCase());
  await dev.getByRole("button", { name: "Join", exact: true }).click();

  for (const page of pages) {
    for (const name of ["Ada", "Ben", "Cleo", "Dev"]) {
      await expect(page.getByText(name, { exact: false }).first()).toBeVisible();
    }
  }

  // only one board is built, and only the host can start
  await expect(ada.getByRole("radio", { name: sea })).toBeDisabled();
  await expect(ada.getByRole("button", { name: "Start the match" })).toBeVisible();
  await expect(ben.getByRole("button", { name: "Start the match" })).toBeHidden();
  await ada.screenshot({ path: info.outputPath("2-full-lobby.png") });

  await dev.close();
  await expect(ada.getByText("away")).toBeVisible();
  await ada.getByRole("button", { name: `Play as ${NAMES.heroes.moon.name}` }).click();
  await expect(ben.getByRole("listitem").nth(3)).toContainText("Ada");
  await ben.screenshot({ path: info.outputPath("3-player-away.png") });

  await ben.reload();
  await expect(ben.getByRole("listitem").nth(1)).toContainText("you");
  expect(errors).toEqual([]);
});

test("a dead link explains itself", async ({ page }) => {
  await page.goto("/r/BBBBB");
  await page.getByLabel("Your name").fill("Ada");
  await page.getByRole("button", { name: "Join room BBBBB" }).click();
  await expect(page.getByRole("status")).toHaveText("This room does not exist, or it has expired.");
  await page.getByRole("button", { name: "Back to start" }).click();
  await expect(page.getByRole("button", { name: "Create a room" })).toBeVisible();
});
