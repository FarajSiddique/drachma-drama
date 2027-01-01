import * as T from "three";
import { FX } from "./look.ts";
import type { V3 } from "./math.ts";
import { solid } from "./models.ts";

/** How to turn each side to the front. */
const SIDES: Record<number, V3> = {
  1: [Math.PI / 2, 0, 0],
  2: [0, 0, 0],
  3: [0, -Math.PI / 2, 0],
  4: [0, Math.PI / 2, 0],
  5: [0, Math.PI, 0],
  6: [-Math.PI / 2, 0, 0],
};

/** A bone die, one unit wide. Hidden until it is thrown. */
export class Die {
  readonly root = new T.Group();

  constructor() {
    const { geo } = solid("die", null);
    const body = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, fog: false }));
    // a plain cube behind it, because an outline that followed the pips would ink around each one
    const edge = new T.Mesh(
      new T.BoxGeometry(0.95, 0.95, 0.95),
      new T.MeshBasicMaterial({ color: "#0b0512", side: T.BackSide, fog: false }),
    );
    edge.layers.set(FX);
    this.root.add(body, edge);
    this.root.visible = false;
  }

  tumble(turns: number): void {
    this.root.rotation.set(turns * 9, turns * 7.3, turns * 5.1);
  }

  /** Turns the side with this many pips to the camera. */
  show(pips: number, camera: T.Camera): void {
    const side = new T.Quaternion().setFromEuler(new T.Euler(...(SIDES[pips] ?? [0, 0, 0])));
    this.root.quaternion.copy(camera.quaternion).multiply(side);
  }
}
