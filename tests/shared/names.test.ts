import { expect, test } from "vitest";
import { NAMES } from "../../src/shared/names.ts";

const files = import.meta.glob<string>("../../{src,tests}/**/*.{ts,tsx}", {
  query: "?raw",
  import: "default",
  eager: true,
});

test("display names are only written in names.ts", () => {
  const names = [
    ...Object.values(NAMES.heroes).flatMap((h) => [h.name, h.title]),
    ...Object.values(NAMES.boards).flatMap((b) => [b.name, b.place, ...b.gods]),
    ...Object.values(NAMES.minigames),
    ...Object.values(NAMES.boons),
    ...Object.values(NAMES.fates),
  ];
  const found = Object.entries(files)
    .filter(([path]) => !path.endsWith("/names.ts"))
    .flatMap(([path, text]) => names.flatMap((n) => (text.includes(n) ? [`${path}: ${n}`] : [])));
  expect(Object.keys(files).length).toBeGreaterThan(10);
  expect(found).toEqual([]);
});
