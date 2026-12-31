import * as T from "three";
import { flame } from "./elements.ts";
import { glowMesh } from "./ink.ts";
import { spawn } from "./models.ts";

interface Head {
  /** -1, 0 or 1: left, middle, right. */
  side: number;
  neck: T.Object3D;
  head: T.Object3D;
  jaw: T.Object3D;
  fire: T.Mesh;
}
export interface HeadMove {
  /** How wide the jaw is, from 0 to 1. */
  open: number;
  /** Where to look, as x and z beside the hound. Without it the head sways by itself. */
  toward?: readonly [x: number, z: number];
}

/** The three-headed hound, about 6 units tall, facing +z. */
export class Hound {
  readonly root = new T.Group();
  private readonly heads: Head[];

  constructor() {
    const model = spawn("hound");
    this.root.add(model.root);
    this.heads = [0, 1, 2].map((i) => {
      const head = model.bone(`head${i}`);
      for (const side of [-1, 1]) {
        const eye = glowMesh(new T.IcosahedronGeometry(1, 2), "#ffb13c", 3);
        eye.scale.set(0.13, 0.062, 0.07);
        eye.position.set(side * 0.36, 0.3, 0.8);
        eye.rotation.set(0, side * 0.5, side * 0.42);
        head.add(eye);
      }
      const fire = flame(0.9, ["#c01a10", "#ff7a1c", "#fff0a8"], 2);
      fire.position.set(0, -0.3, 1.15);
      head.add(fire);
      return { side: i - 1, neck: model.bone(`neck${i}`), head, jaw: model.bone(`jaw${i}`), fire };
    });
  }

  /** `moves` go left, middle, right. */
  update(time: number, dt: number, moves: readonly HeadMove[] = []): void {
    this.heads.forEach((head, i) => turn(head, time, dt, moves[i] ?? { open: 0 }));
  }
}

function turn({ side, neck, head, jaw, fire }: Head, time: number, dt: number, { open, toward }: HeadMove): void {
  const i = side + 1;
  const ease = (from: number, to: number, share: number): number => from + (to - from) * (1 - (1 - share) ** (dt * 60));
  const yaw = toward
    ? Math.atan2(toward[0] - neck.position.x, toward[1] - 1.5)
    : Math.sin(time * 0.6 + i * 2) * 0.35 + side * 0.35;
  neck.rotation.y = ease(neck.rotation.y, yaw * 0.45, 0.12);
  head.rotation.y = ease(head.rotation.y, yaw * 0.6, 0.12);
  head.rotation.x = ease(head.rotation.x, (toward ? 0.42 : 0.24) + Math.sin(time * 1.1 + i) * 0.06 - open * 0.25, 0.15);
  neck.position.y = (side === 0 ? 3.6 : 3) + Math.sin(time * 1.3 + i) * 0.07;
  jaw.rotation.x = ease(jaw.rotation.x, 0.12 + open * 0.75, 0.25);
  fire.scale.setScalar(Math.max(0.001, open * 1.2));
  fire.visible = open > 0.05;
}
