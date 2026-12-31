import type { Page, TestInfo } from "@playwright/test";

/** Keeps a picture for people to look at. It checks nothing, so a busy computer that cannot take it fails no test. */
export async function takePicture(page: Page, info: TestInfo, name: string): Promise<void> {
  await page
    .screenshot({ path: info.outputPath(`${name}.png`) })
    .catch((error: unknown) => console.warn(`No picture of ${name}`, error));
}
