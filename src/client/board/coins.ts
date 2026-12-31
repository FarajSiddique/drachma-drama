import * as T from "three";
import { FX } from "../scene/look.ts";
import { hash, leap, part, type V3 } from "../scene/math.ts";

const COUNT = 14;
/** How far behind the first coin the last one is, as a share of the flight. */
const TAIL = 0.4;

/** Money on its way from one place to another. */
export class Coins {
  readonly root = new T.InstancedMesh(
    new T.CylinderGeometry(0.17, 0.17, 0.05, 12).rotateX(Math.PI / 2),
    new T.MeshBasicMaterial({ color: new T.Color("#ffc84a").multiplyScalar(1.5), fog: false }),
    COUNT,
  );

  constructor() {
    this.root.frustumCulled = false;
    this.root.layers.set(FX);
    this.hide();
  }

  hide(): void {
    this.root.visible = false;
  }

  /** Where the coins are when `u`, from 0 to 1, of the flight is over. */
  fly(from: V3, to: V3, u: number, height: number): void {
    this.root.visible = u > 0 && u < 1;
    const [matrix, spin, angles] = [new T.Matrix4(), new T.Quaternion(), new T.Euler()];
    for (let i = 0; i < COUNT; i++) {
      const start = (i / COUNT) * TAIL;
      const v = part(u, start, start + 1 - TAIL);
      const [x, y, z] = leap(from, to, v, height);
      const loose = Math.sin(v * Math.PI) * 0.9;
      const at = new T.Vector3(x + (hash(i, 1) - 0.5) * loose, y + (hash(i, 2) - 0.5) * loose, z);
      const size = v > 0 && v < 1 ? 1 : 0;
      spin.setFromEuler(angles.set(0, v * 14 + i, hash(i, 3)));
      this.root.setMatrixAt(i, matrix.compose(at, spin, new T.Vector3().setScalar(size)));
    }
    this.root.instanceMatrix.needsUpdate = true;
  }
}
