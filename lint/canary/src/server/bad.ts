import { render } from "preact"; // expect: no-restricted-imports

const TICK_MS = 1000 / 30;

export function start(tick: () => void): void {
  setInterval(tick, TICK_MS); // expect: whole-millisecond-timers
}
export function load(): void {
  fetch("https://game.test"); // expect: no-floating-promises
}
export { render };
