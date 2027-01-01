import type { Input } from "../../shared/minigames/minigame.ts";

const MOVES: Record<string, readonly [x: number, y: number]> = {
  KeyW: [0, -1],
  KeyA: [-1, 0],
  KeyS: [0, 1],
  KeyD: [1, 0],
  ArrowUp: [0, -1],
  ArrowLeft: [-1, 0],
  ArrowDown: [0, 1],
  ArrowRight: [1, 0],
};
const BUTTONS: Record<string, "dash" | "strike"> = { Space: "dash", KeyE: "strike", KeyJ: "strike" };

/** What this player is pressing. Keys go by where they are, so they work on any keyboard layout. */
export class Controls {
  private readonly held = new Set<string>();
  /** Pressed since the last tick, so a quick tap between two ticks still counts. */
  private readonly pressed = new Set<string>();
  private readonly listening = new AbortController();

  /** Clicks count only on `surface`, so that buttons over it still work. */
  constructor(surface: HTMLElement) {
    const { signal } = this.listening;
    addEventListener("keydown", (e) => this.down(e), { signal });
    addEventListener("keyup", (e) => this.held.delete(e.code), { signal });
    addEventListener("blur", () => this.release(), { signal });
    document.addEventListener("visibilitychange", () => this.release(), { signal });
    surface.addEventListener("pointerdown", (e) => e.button === 0 && this.pressed.add("KeyE"), { signal });
  }

  /** What is held now, and everything pressed since the last call. */
  read(): Input {
    const push = (axis: 0 | 1): number => {
      const sum = [...new Set([...this.held, ...this.pressed])].reduce((n, key) => n + (MOVES[key]?.[axis] ?? 0), 0);
      return Math.max(-1, Math.min(1, sum));
    };
    const has = (button: string): boolean => [...this.pressed].some((key) => BUTTONS[key] === button);
    const input = { x: push(0), y: push(1), dash: has("dash"), strike: has("strike") };
    this.pressed.clear();
    return input;
  }

  dispose(): void {
    this.listening.abort();
  }

  private down(e: KeyboardEvent): void {
    // a Mac never says when a key is let go while Command is down
    if (e.metaKey || e.ctrlKey || e.altKey) return this.release();
    if (!(e.code in MOVES || e.code in BUTTONS)) return;
    // Space presses a button that has focus, and an open dialog comes before everything
    if (document.querySelector(e.code === "Space" ? "dialog[open], button:focus-visible" : "dialog[open]")) return;
    e.preventDefault();
    if (e.repeat) return;
    this.held.add(e.code);
    this.pressed.add(e.code);
  }

  private release(): void {
    this.held.clear();
    this.pressed.clear();
  }
}
