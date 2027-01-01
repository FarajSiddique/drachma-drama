import { Vector3, type Camera } from "three";
import { clamp, type V3 } from "../scene/math.ts";
import type { Covered, Size } from "./fit.ts";

/** Numbers and names that float over the board. */
export interface Voice {
  /** Rises from a place and fades. */
  say(text: string, at: V3, color: string): void;
  /** Stays up until it is changed or null. */
  label(text: string | null, at?: V3): void;
}

/** Pixels from the top of the window, so what rises from the far side stays in view. */
const TOP = 90;
/** Milliseconds a word stays. The same as its animation in style.css. */
const RISES = 1150;

/** They are page elements, so they stay sharp and nothing on the board hides them. */
export class Words implements Voice {
  private readonly root = document.createElement("div");
  private readonly held = document.createElement("b");
  private heldAt: V3 = [0, 0, 0];
  private readonly rising = new Map<HTMLElement, V3>();

  constructor(parent: HTMLElement) {
    this.root.className = "words";
    // the feed and the player panel say the same things
    this.root.ariaHidden = "true";
    this.held.hidden = true;
    this.root.append(this.held);
    parent.append(this.root);
  }

  say(text: string, at: V3, color: string): void {
    const word = document.createElement("b");
    word.className = "rising";
    word.textContent = text;
    word.style.color = color;
    // not when its animation ends, because with less motion it has none
    setTimeout(() => {
      this.rising.delete(word);
      word.remove();
    }, RISES);
    this.rising.set(word, at);
    this.root.append(word);
  }

  label(text: string | null, at: V3 = this.heldAt): void {
    this.held.hidden = text === null;
    if (text !== null && this.held.textContent !== text) this.held.textContent = text;
    this.heldAt = at;
  }

  clear(): void {
    this.label(null);
    for (const word of this.rising.keys()) word.remove();
    this.rising.clear();
  }

  /** Keeps them out from under what covers the sides, however close to one they start. */
  frame(camera: Camera, { width, height }: Size, { left, right }: Covered): void {
    for (const [element, at] of [...this.rising, [this.held, this.heldAt] as const]) {
      const p = new Vector3(...at).project(camera);
      const y = Math.max(TOP, ((1 - p.y) / 2) * height);
      const half = element.offsetWidth / 2;
      const over = ((p.x + 1) / 2) * width;
      // no further than half its width, so it still leaves the picture along with its place
      const x = over + clamp(clamp(over, left + half, width - right - half) - over, -half, half);
      element.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
    }
  }

  dispose(): void {
    this.root.remove();
  }
}
