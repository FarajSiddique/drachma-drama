import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { Controls } from "../../src/client/hound/controls.ts";

const page = new EventTarget();
const arena = new EventTarget() as HTMLElement;
let dialog: object | null = null;
vi.stubGlobal("addEventListener", page.addEventListener.bind(page));
vi.stubGlobal("document", Object.assign(new EventTarget(), { querySelector: () => dialog }));

const fire = (target: EventTarget, type: string, details: object = {}): void =>
  void target.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), details));
const down = (code: string, more: object = {}): void => fire(page, "keydown", { code, ...more });
const up = (code: string): void => fire(page, "keyup", { code });
const IDLE = { x: 0, y: 0, dash: false, strike: false };

let controls: Controls;
beforeEach(() => {
  dialog = null;
  controls = new Controls(arena);
});
afterEach(() => controls.dispose());

test("held keys keep moving, and opposite ones cancel out", () => {
  down("KeyD");
  down("ArrowUp");
  expect(controls.read()).toEqual({ ...IDLE, x: 1, y: -1 });
  expect(controls.read()).toEqual({ ...IDLE, x: 1, y: -1 });
  down("KeyA");
  up("ArrowUp");
  expect(controls.read()).toEqual(IDLE);
});

test("a tap between two ticks still counts, once", () => {
  for (const code of ["Space", "KeyJ"]) {
    down(code);
    up(code);
  }
  expect(controls.read()).toEqual({ ...IDLE, dash: true, strike: true });
  expect(controls.read()).toEqual(IDLE);
});

test("holding a key down does not repeat the dash or strike", () => {
  down("KeyE");
  expect(controls.read().strike).toBe(true);
  down("KeyE", { repeat: true });
  expect(controls.read().strike).toBe(false);
});

test("a left click on the arena strikes, and a right click does not", () => {
  fire(arena, "pointerdown", { button: 2 });
  expect(controls.read().strike).toBe(false);
  fire(arena, "pointerdown", { button: 0 });
  expect(controls.read().strike).toBe(true);
});

test("leaving the window lets go of everything", () => {
  down("KeyD");
  down("Space");
  fire(page, "blur");
  expect(controls.read()).toEqual(IDLE);
});

test("keys belong to an open dialog first", () => {
  dialog = {};
  down("Space");
  expect(controls.read()).toEqual(IDLE);
});
