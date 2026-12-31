import * as T from "three";
import { HEROES, type HeroId } from "../../shared/heroes.ts";
import { flame } from "./elements.ts";
import { glowMesh } from "./ink.ts";
import { FX } from "./look.ts";
import { spawn, type Model } from "./models.ts";
import { BONES, POSES, type Bone, type Move } from "./poses.ts";
import { ghost } from "./ghost.ts";

/** Eye color and strength, then where the eyes sit on that face. */
const EYES: Record<HeroId, { color: string; power: number; x: number; z: number; size: number }> = {
  spear: { color: "#ff5a3c", power: 2.6, x: 0.082, z: 0.19, size: 1.25 },
  bow: { color: "#fff2d0", power: 1.3, x: 0.068, z: 0.162, size: 1 },
  forge: { color: "#fff2d0", power: 1.3, x: 0.07, z: 0.164, size: 1.05 },
  moon: { color: "#e0b0ff", power: 2.6, x: 0.068, z: 0.162, size: 1.05 },
};
/** Share of the way to a new pose covered in a sixtieth of a second. */
const BLEND = 0.28;
const FAST_BLEND = 0.6;

/** A jointed hero about 2.1 units tall, facing +z. Move and turn `root` to place it. */
export class Hero {
  readonly root = new T.Group();
  readonly id: HeroId;
  private readonly model: Model;
  private readonly bones: ReadonlyMap<Bone, T.Object3D>;
  /** The parts that shine: eyes and weapon. */
  private readonly lights: T.Object3D[];
  private phase = Math.random() * 9;
  private shade = false;

  constructor(id: HeroId) {
    this.id = id;
    this.model = spawn(id);
    this.root.add(this.model.root);
    this.bones = new Map(BONES.map((name) => [name, this.model.bone(name)]));
    this.lights = [...this.eyes(), ...this.weapon()];
    this.settle("idle", 0, 1);
  }

  private eyes(): T.Object3D[] {
    const { color, power, x, z, size } = EYES[this.id];
    return [-1, 1].map((side) => {
      const eye = glowMesh(new T.IcosahedronGeometry(1, 1), color, power);
      eye.scale.set(0.034, 0.02, 0.018).multiplyScalar(size);
      eye.position.set(side * x, 0.175, z);
      eye.rotation.z = side * 0.3;
      this.model.bone("head").add(eye);
      return eye;
    });
  }

  private weapon(): T.Object3D[] {
    if (this.id === "bow") {
      const color = HEROES.find((h) => h.id === this.id)?.color ?? "#fff";
      const string = glowMesh(new T.CylinderGeometry(0.006, 0.006, 1.7, 4).translate(0, 0, -0.13), color, 2);
      string.position.set(0.01, -0.34, 0.04);
      string.rotation.x = 0.6;
      this.model.bone("foreL").add(string);
      return [string];
    }
    if (this.id === "forge") {
      return [-0.272, 0.272].map((z) => {
        const face = glowMesh(new T.BoxGeometry(0.24, 0.24, 0.02).translate(0, 0.9, z), "#ff6210", 1.5);
        face.position.set(0, -0.34, 0.03);
        face.rotation.set(0.72, 0, 0.16, "YXZ");
        this.model.bone("foreR").add(face);
        return face;
      });
    }
    if (this.id === "moon") {
      const fire = flame(0.34, ["#6a1fd0", "#c060ff", "#ffe6ff"]);
      fire.position.set(0, 0.58, 0.03);
      this.model.bone("foreR").add(fire);
      return [fire];
    }
    return [];
  }

  /** Moves on by `dt` seconds. `progress` is from 0 to 1, for moves that happen once: hop and strike. */
  pose(move: Move, dt: number, progress = 0): void {
    this.phase += dt * (move === "run" ? 11.5 : 2.2);
    const blend = move === "strike" || move === "dash" ? FAST_BLEND : BLEND;
    this.settle(move, progress, 1 - (1 - blend) ** (dt * 60));
  }

  private settle(move: Move, progress: number, share: number): void {
    const { bones, lift } = POSES[move]({ id: this.id, phase: this.phase, progress });
    for (const [name, bone] of this.bones) {
      const to = bones[name];
      if (!to) continue;
      const { rotation: r } = bone;
      const [x, y = 0, z = 0] = to;
      r.set(r.x + (x - r.x) * share, r.y + (y - r.y) * share, r.z + (z - r.z) * share);
    }
    const hips = this.bones.get("hips");
    if (hips) hips.position.y += (1.02 + lift - hips.position.y) * Math.min(1, share * 1.4);
  }

  /** Someone who is out of the match: the same hero, see-through and river green. */
  setShade(on: boolean): void {
    if (on === this.shade) return;
    this.shade = on;
    const { skin, outline } = this.model;
    if (on) this.living = skin.material;
    skin.material = on ? ghost : this.living;
    skin.layers.set(on ? FX : 0);
    skin.castShadow = !on;
    outline.visible = !on;
    for (const light of this.lights) light.visible = !on;
  }
  private living: T.Material | T.Material[] = [];
}
