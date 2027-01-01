import { expect, test } from "vitest";

const sheets = import.meta.glob<string>(["../../src/client/**/*.css", "!**/dev/**"], {
  query: "?raw",
  import: "default",
  eager: true,
});
/** These two style the whole game. Every other stylesheet belongs to one minigame. */
const COMMON = /\/(style|match)\.css$/;

/** Every selector in a stylesheet. Steps of an animation look like selectors, so those go first. */
function selectors(css: string): string[] {
  const rules = css.replaceAll(/\/\*.*?\*\//gs, "").replaceAll(/@keyframes [^{]+\{(?:[^{}]*\{[^{}]*\})*\s*\}/g, "");
  return [...rules.matchAll(/([^{};]+)\{/g)].flatMap(([, list = ""]) =>
    // a comma inside `:is()` does not start another selector
    list.trim().startsWith("@") ? [] : list.split(/,(?![^(]*\))/).map((selector) => selector.trim()),
  );
}
const classes = (text: string): string[] => text.match(/\.[a-z][\w-]*/gi) ?? [];

// All stylesheets are on the page at once, so a plain `.count` for the arena's 3-2-1 also made the final count huge.
test("a minigame's styles cannot reach the rest of the game", () => {
  const minigames = Object.keys(sheets).filter((path) => !COMMON.test(path));
  const leaks = minigames.flatMap((path) => {
    const others = Object.entries(sheets).filter(([other]) => other !== path);
    const taken = new Set(others.flatMap(([, css]) => selectors(css).flatMap(classes)));
    return selectors(sheets[path] ?? "")
      .filter((selector) => classes(selector).every((name) => taken.has(name)))
      .map((selector) => `${path}: ${selector}`);
  });
  expect(minigames).not.toEqual([]);
  expect(Object.keys(sheets).length - minigames.length).toBe(2);
  expect(Object.values(sheets).map((css) => selectors(css).length)).not.toContain(0);
  expect(leaks, "Start each with something only the minigame has, such as `.in-arena .count`").toEqual([]);
});
