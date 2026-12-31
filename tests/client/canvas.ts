import { vi } from "vitest";

/** What Node lacks. Import it before anything that draws. The models are real, only the pictures on them are missing. */
const paint: object = new Proxy(() => paint, {
  get: (_, key) => (key === Symbol.toPrimitive ? () => 1 : paint),
  set: () => true,
  apply: () => paint,
});
vi.stubGlobal("document", { createElement: () => ({ getContext: () => paint }), addEventListener: () => {} });
vi.stubGlobal("Path2D", vi.fn());
vi.stubGlobal("matchMedia", () => ({ matches: false }));
