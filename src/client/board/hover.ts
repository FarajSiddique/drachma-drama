import * as T from "three";
import type { Space } from "../../shared/board/spaces.ts";
import { ring } from "../scene/ink.ts";
import { item } from "../scene/math.ts";
import { PLOTS, SPOTS } from "./styx.ts";

/** Finds the space under the pointer. It tests plain shapes rather than the detailed models, and never draws them. */
export class Hover {
  readonly highlight = ring(1.5, 1.68, "#fff1d8", 1.5);
  onChange: (space: number | null) => void = () => {};
  private readonly targets = new T.Group();
  private readonly ray = new T.Raycaster();
  private readonly canvas: HTMLCanvasElement;
  /** From -1 to 1 across the canvas, or null while the pointer is elsewhere. */
  private pointer: T.Vector2 | null = null;
  private space: number | null = null;

  constructor(canvas: HTMLCanvasElement, spaces: readonly Space[]) {
    this.canvas = canvas;
    this.highlight.visible = false;
    const disc = new T.CylinderGeometry(1.45, 1.2, 0.5, 20).translate(0, -0.25, 0);
    const box = new T.BoxGeometry(2, 2.6, 1.6).translate(0, 1.3, 0);
    spaces.forEach(({ kind }, i) => {
      const add = (shape: T.BufferGeometry): T.Mesh => {
        const target = new T.Mesh(shape);
        target.userData = { space: i };
        this.targets.add(target);
        return target;
      };
      add(disc).position.set(...item(SPOTS, i));
      if (kind === "shrine") {
        const plot = add(box);
        plot.name = `plot${i}`;
        plot.position.set(...item(PLOTS, i));
      }
    });
    canvas.addEventListener("pointermove", this.move);
    canvas.addEventListener("pointerleave", this.leave);
  }

  /** An empty plot is nearly flat, so it does not take the pointer from the space behind it. */
  show(spaces: readonly Space[]): void {
    spaces.forEach((space, i) => {
      if (space.kind !== "shrine") return;
      const height = space.owner === null ? 0.05 : space.level === 1 ? 0.7 : 1;
      this.targets.getObjectByName(`plot${i}`)?.scale.setY(height);
    });
    this.targets.updateMatrixWorld(true);
  }

  /** Runs every frame, because the board can move under a pointer that is still. */
  frame(camera: T.Camera): void {
    const space = this.pointer ? this.under(camera, this.pointer) : null;
    if (space === this.space) return;
    this.space = space;
    this.highlight.visible = space !== null;
    if (space !== null) {
      const [x, y, z] = item(SPOTS, space);
      this.highlight.position.set(x, y + 0.03, z);
    }
    this.onChange(space);
  }

  private under(camera: T.Camera, pointer: T.Vector2): number | null {
    this.ray.setFromCamera(pointer, camera);
    const [first] = this.ray.intersectObject(this.targets, true);
    const space: unknown = first?.object.userData["space"];
    return typeof space === "number" ? space : null;
  }

  private readonly move = (event: PointerEvent): void => {
    const { left, top, width, height } = this.canvas.getBoundingClientRect();
    this.pointer = new T.Vector2(((event.clientX - left) / width) * 2 - 1, 1 - ((event.clientY - top) / height) * 2);
  };
  private readonly leave = (): void => {
    this.pointer = null;
  };

  dispose(): void {
    this.canvas.removeEventListener("pointermove", this.move);
    this.canvas.removeEventListener("pointerleave", this.leave);
  }
}
