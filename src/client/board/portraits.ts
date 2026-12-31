import type * as T from "three";
import { HEROES, SEATS, type HeroId, type Seat } from "../../shared/heroes.ts";
import type { Hero } from "../scene/hero.ts";
import type { Size } from "./fit.ts";
import { spread } from "./spread.ts";

/** Where the face is in each hero's picture, in pixels. */
const FACES: Record<HeroId, readonly [x: number, y: number]> = {
  spear: [160, 148],
  bow: [152, 132],
  forge: [148, 140],
  moon: [180, 142],
};
/** The pictures are this wide. A portrait shows a square of `CROP` around the face. */
const PICTURE = 325;
const CROP = 165;

/** Above a hero's head. */
const HEIGHT = 2.6;
/** Pixels between portraits when heroes stand together. */
const GAP = 8;

/** Round portraits that float over the heroes. They are page elements, so buildings never hide them. */
export class Portraits {
  private readonly root = document.createElement("div");
  private width = 0;
  private readonly items = SEATS.map((seat) => {
    const { id, color } = HEROES[seat];
    const element = document.createElement("div");
    element.className = "portrait";
    element.style.setProperty("--hero", color);
    const picture = document.createElement("i");
    const [x, y] = FACES[id].map((at) => `calc(var(--size) * ${(CROP / 2 - at) / CROP})`);
    picture.style.background = `url(/heroes/${id}.webp) ${x} ${y} / calc(var(--size) * ${PICTURE / CROP})`;
    element.append(picture);
    this.root.append(element);
    return element;
  });

  constructor(parent: HTMLElement, you: Seat | null) {
    this.root.className = "portraits";
    // the interface already says where everyone is
    this.root.ariaHidden = "true";
    parent.append(this.root);
    const mine = you === null ? undefined : this.items[you];
    if (mine) {
      const label = document.createElement("b");
      label.textContent = "You";
      mine.append(label);
      mine.classList.add("yours");
    }
  }

  setShades(shades: readonly Seat[]): void {
    this.items.forEach((element, seat) =>
      element.classList.toggle(
        "shade",
        shades.some((s) => s === seat),
      ),
    );
  }

  show(on: boolean): void {
    this.root.classList.toggle("on", on);
  }

  /** Style.css sets their size, which follows the text size around them. */
  resize(): void {
    this.width = this.items[0]?.querySelector("i")?.offsetWidth ?? 0;
  }

  frame(heroes: readonly Hero[], camera: T.Camera, { width, height }: Size): void {
    const heads = heroes.map(({ root }) => {
      const p = root.position.clone().setY(root.position.y + HEIGHT);
      p.project(camera);
      return { x: ((p.x + 1) / 2) * width, y: ((1 - p.y) / 2) * height };
    });
    spread(heads, this.width + GAP).forEach(({ x, y }, i) => {
      const element = this.items[i];
      if (element) element.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    });
  }

  dispose(): void {
    this.root.remove();
  }
}
