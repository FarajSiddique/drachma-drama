import * as T from "three";
import { ring, type GlowMesh } from "./ink.ts";
import { FX } from "./look.ts";
import { clamp, item, TAU, type V3 } from "./math.ts";

const SHARDS = 220;
const RINGS = 12;
const GRAVITY = 10;

const between = (from: number, to: number): number => from + Math.random() * (to - from);
const shine = (color: string): T.Color => new T.Color(color).multiplyScalar(1.9);

interface Burst {
  count?: number;
  /** How fast they fly outward, then upward. */
  speed?: number;
  up?: number;
  size?: number;
  /** Seconds. */
  life?: number;
}

/** Glowing shards and shock rings, for hits and landings. Add `root` to a scene and call `frame` before each picture. */
export class Effects {
  readonly root = new T.Group();
  private readonly shards = new T.InstancedMesh(
    new T.OctahedronGeometry(1, 0),
    new T.MeshBasicMaterial({ fog: false }),
    SHARDS,
  );
  private readonly flying = Array.from({ length: SHARDS }, () => ({
    at: new T.Vector3(),
    speed: new T.Vector3(),
    left: 0,
    life: 1,
    size: 0,
  }));
  private readonly rings = Array.from(
    { length: RINGS },
    (): { mesh: GlowMesh; left: number; life: number; radius: number } => {
      const mesh = ring(0.82, 1, "#fff", 1);
      mesh.material.transparent = true;
      mesh.material.depthWrite = false;
      return { mesh, left: 0, life: 1, radius: 1 };
    },
  );
  private nextShard = 0;
  private nextRing = 0;

  constructor() {
    this.shards.frustumCulled = false;
    this.shards.layers.set(FX);
    for (let i = 0; i < SHARDS; i++) this.shards.setColorAt(i, new T.Color("#fff"));
    this.root.add(this.shards, ...this.rings.map((r) => r.mesh));
    this.frame(0);
  }

  burst(at: V3, color: string, { count = 18, speed = 5, up = 4, size = 0.09, life = 0.7 }: Burst = {}): void {
    const shade = shine(color);
    for (let i = 0; i < count; i++) {
      const shard = item(this.flying, this.nextShard);
      const [angle, out] = [between(0, TAU), speed * between(0.3, 1)];
      shard.at.set(...at);
      shard.speed.set(Math.cos(angle) * out, up * between(0.3, 1.2), Math.sin(angle) * out);
      shard.left = shard.life = life * between(0.6, 1.2);
      shard.size = size * between(0.6, 1.5);
      this.shards.setColorAt(this.nextShard, shade);
      this.nextShard = (this.nextShard + 1) % SHARDS;
    }
    if (this.shards.instanceColor) this.shards.instanceColor.needsUpdate = true;
  }

  /** A ring that spreads over the ground. `life` is in seconds. */
  ring([x, y, z]: V3, color: string, radius = 2.4, life = 0.45): void {
    const wave = item(this.rings, this.nextRing);
    this.nextRing = (this.nextRing + 1) % RINGS;
    wave.mesh.material.color.copy(shine(color));
    wave.mesh.position.set(x, y + 0.06, z);
    wave.left = wave.life = life;
    wave.radius = radius;
  }

  frame(dt: number): void {
    const [matrix, turn, angles, size] = [new T.Matrix4(), new T.Quaternion(), new T.Euler(), new T.Vector3()];
    for (const [i, shard] of this.flying.entries()) {
      shard.left = Math.max(0, shard.left - dt);
      shard.speed.y -= GRAVITY * dt;
      shard.at.addScaledVector(shard.speed, dt);
      const s = shard.size * clamp((shard.left / shard.life) * 1.6);
      turn.setFromEuler(angles.set(shard.left * 9 + i, shard.left * 7, 0));
      this.shards.setMatrixAt(i, matrix.compose(shard.at, turn, size.set(s * 0.6, s * 1.7, s * 0.6)));
    }
    this.shards.instanceMatrix.needsUpdate = true;
    for (const wave of this.rings) {
      wave.left = Math.max(0, wave.left - dt);
      wave.mesh.visible = wave.left > 0;
      const u = 1 - wave.left / wave.life;
      wave.mesh.scale.setScalar(Math.max(0.01, wave.radius * (1 - (1 - u) ** 3)));
      wave.mesh.material.opacity = 1 - u * u;
    }
  }
}
