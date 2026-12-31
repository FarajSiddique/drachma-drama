import { Vector3, type Camera } from "three";
import { HEROES, SEATS, type Seat } from "../../shared/heroes.ts";
import type { V3 } from "../scene/math.ts";

/** Above a hero's head. */
const HEIGHT = 2.75;
const TEXT_MS = 900;

/** Names over the heroes and words over hits. They are page elements, so fire and rocks never hide them. */
export class Labels {
  private readonly root = document.createElement("div");
  private readonly size = { width: 1, height: 1 };
  private readonly names = SEATS.map((seat) => {
    const element = document.createElement("b");
    element.style.setProperty("--c", HEROES[seat].color);
    this.root.append(element);
    return element;
  });
  private readonly texts = new Set<{ element: HTMLElement; at: V3 }>();

  constructor(parent: HTMLElement, me: Seat) {
    this.root.className = "arena-labels";
    // the cards along the top already say all of this
    this.root.ariaHidden = "true";
    this.names[me]?.classList.add("yours");
    parent.append(this.root);
  }

  setNames(names: readonly string[]): void {
    for (const [i, element] of this.names.entries()) element.textContent = names[i] ?? "";
  }
  show(on: boolean): void {
    this.root.hidden = !on;
  }
  resize(width: number, height: number): void {
    Object.assign(this.size, { width, height });
  }

  /** Rises from this spot and fades. */
  say(text: string, color: string, [x, y, z]: V3): void {
    const element = document.createElement("i");
    const word = document.createElement("span");
    word.textContent = text;
    element.style.setProperty("--c", color);
    element.append(word);
    this.root.append(element);
    const one = { element, at: [x, y, z] as const };
    this.texts.add(one);
    setTimeout(() => {
      element.remove();
      this.texts.delete(one);
    }, TEXT_MS);
  }

  frame(heroes: readonly { seat: Seat; x: number; z: number; shown: boolean }[], camera: Camera): void {
    for (const { seat, x, z, shown } of heroes) {
      const element = this.names[seat];
      if (!element) continue;
      element.hidden = !shown;
      if (shown) this.put(element, [x, HEIGHT, z], camera);
    }
    for (const { element, at } of this.texts) this.put(element, at, camera);
  }

  private put(element: HTMLElement, at: V3, camera: Camera): void {
    const p = new Vector3(...at).project(camera);
    const [x, y] = [((p.x + 1) / 2) * this.size.width, ((1 - p.y) / 2) * this.size.height];
    element.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  }

  dispose(): void {
    this.root.remove();
  }
}
