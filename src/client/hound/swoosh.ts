import * as T from "three";
import { HOUND } from "../../shared/minigames/hound/tuning.ts";
import { glowMesh, type GlowMesh } from "../scene/ink.ts";
import { clamp } from "../scene/math.ts";
import type { DrawnHero } from "./session.ts";

/** A shape beside one hero that shows for a moment and fades. */
class Fading {
  readonly mesh: GlowMesh;
  private left = 0;
  private readonly life: number;

  constructor(shape: T.BufferGeometry, color: string, life: number) {
    this.life = life;
    this.mesh = glowMesh(shape, color, 2.1);
    this.mesh.visible = false;
    Object.assign(this.mesh.material, { transparent: true, depthWrite: false, side: T.DoubleSide });
  }

  show({ x, z, fighter }: DrawnHero, height: number): void {
    this.left = this.life;
    this.mesh.position.set(x, height, z);
    this.mesh.rotation.y = fighter.face;
  }

  frame(dt: number): void {
    this.left -= dt;
    this.mesh.visible = this.left > 0;
    this.mesh.material.opacity = clamp(this.left / this.life);
  }
}

/** An arc in front of the hero, as far as the strike reaches. It points along +z, like the heroes. */
const slashShape = (): T.BufferGeometry =>
  new T.RingGeometry(1, HOUND.strike.reach - 0.25, 26, 1, -Math.PI / 2 - 1.15, 2.3).rotateX(-Math.PI / 2);
const streakShape = (): T.BufferGeometry => new T.PlaneGeometry(0.7, 3.4).rotateX(-Math.PI / 2).translate(0, 0, 1.7);

/** The slash and the dash streak of one hero. */
export class Swoosh {
  readonly root = new T.Group();
  private readonly slash: Fading;
  private readonly streak: Fading;

  constructor(color: string) {
    this.slash = new Fading(slashShape(), color, 0.2);
    this.streak = new Fading(streakShape(), color, 0.26);
    this.root.add(this.slash.mesh, this.streak.mesh);
  }
  strike(hero: DrawnHero): void {
    this.slash.show(hero, 1);
  }
  dash(hero: DrawnHero): void {
    this.streak.show(hero, 0.75);
  }
  frame(dt: number): void {
    this.slash.frame(dt);
    this.streak.frame(dt);
  }
}
