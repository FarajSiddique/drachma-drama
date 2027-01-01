import * as T from "three";
import type { Attack } from "../../shared/minigames/hound/state.ts";
import { TICK_RATE } from "../../shared/minigames/minigame.ts";
import { flame, type Tones } from "../scene/elements.ts";
import type { HeadMove } from "../scene/hound.ts";
import type { Effects } from "../scene/effects.ts";
import { inked } from "../scene/ink.ts";
import { FX } from "../scene/look.ts";
import { clamp, hash } from "../scene/math.ts";
import { rock } from "../scene/props.ts";
import type { Stage } from "../scene/stage.ts";
import { HOUND_Z } from "./place.ts";

const FIRE: Tones = ["#a8101c", "#ff5a24", "#ffe79a"];
/** Enough flames for the longest lane, this far apart. */
const FLAMES = 31;
const APART = 0.58;
/** Seconds for a flame to die down once it no longer burns. */
const FADE = 0.12;
/** A landing seen later than this, for example after a reconnect, makes no sparks. In ticks. */
const LATE = 8;

/** The red shape on the ground. It fills up as the hit gets closer. */
class Warning {
  readonly mesh: T.Mesh;
  private readonly fill = { value: 0 };
  private readonly hot = { value: 0 };

  constructor(round: boolean) {
    const [far, along, rim, stripes] = round
      ? ["length(p)", "length(p)", ".9", "v.x*9.+v.y*9."]
      : ["abs(p.x)", "v.y", ".86", "v.x*2.+v.y*14."];
    const material = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { u: this.fill, hot: this.hot },
      vertexShader: "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec2 v;uniform float u,hot;void main(){vec2 p=v*2.-1.;float e=${far};if(e>1.)discard;
        float f=step(${along},u),edge=step(${rim},e),h=step(.5,fract(${stripes}));float a=max(edge*.95,mix(.2+h*.12,.62,f));
        gl_FragColor=vec4(mix(vec3(1.5,.1,.12),vec3(2.4,1.,.3),max(hot,edge*f)),a);}`,
    });
    const shape = round ? new T.CircleGeometry(1, 40) : new T.PlaneGeometry(2, 1).translate(0, -0.5, 0);
    if (!round) {
      // counts from the hound outward
      const uv = shape.getAttribute("uv");
      for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
    }
    this.mesh = new T.Mesh(shape.rotateX(-Math.PI / 2), material);
    this.mesh.layers.set(FX);
    this.mesh.renderOrder = 2;
    this.mesh.position.y = 0.035;
  }

  set(fill: number, burning: boolean): void {
    this.fill.value = fill;
    this.hot.value = burning ? 1 : 0;
  }
}

/** One attack on screen. They are used again, because making one takes long enough to drop a picture. */
class Drawing {
  readonly root = new T.Group();
  private readonly warning: Warning;
  private readonly flames: T.Mesh[];
  private readonly boulder: T.Mesh | null;

  constructor(kind: Attack["kind"]) {
    this.warning = new Warning(kind === "rock");
    this.flames =
      kind === "lane" ? Array.from({ length: FLAMES }, (_, i) => flame(2.4 + hash(i, 21) * 0.9, FIRE, 1.75)) : [];
    this.boulder = kind === "rock" ? boulder() : null;
    this.root.add(this.warning.mesh, ...this.flames);
    if (this.boulder) this.root.add(this.boulder);
  }

  place(attack: Attack): void {
    const { mesh } = this.warning;
    this.root.position.set(attack.x, 0, attack.z);
    if (attack.kind === "rock") {
      mesh.scale.setScalar(attack.radius);
      return;
    }
    this.root.rotation.y = attack.angle;
    mesh.scale.set(attack.width, 1, attack.length);
    for (const [i, one] of this.flames.entries()) {
      const side = [-0.62, 0.55, 0][i % 3] ?? 0;
      const along = 0.6 + i * APART;
      one.position.set(side * attack.width, 0, along);
      one.userData.burns = along < attack.length;
    }
  }

  frame(attack: Attack, tick: number, dt: number): void {
    const { warnedAt, landsAt, endsAt } = attack;
    const burning = tick >= landsAt;
    this.warning.set(clamp((tick - warnedAt) / (landsAt - warnedAt)), burning);
    this.warning.mesh.visible = tick < endsAt;
    const [since, left] = [(tick - landsAt) / TICK_RATE, (endsAt - tick) / TICK_RATE];
    for (const [i, one] of this.flames.entries()) {
      const size = Math.min(clamp((since - i * 0.012) * 9), clamp((left + FADE) * 7));
      one.visible = one.userData.burns === true && size > 0;
      one.scale.setScalar(Math.max(0.01, size));
    }
    if (!this.boulder) return;
    const height = Math.max(0, -since) * 17;
    this.boulder.visible = !burning;
    this.boulder.position.set(height * 0.22, Math.max(0.2, height), height * -0.3);
    this.boulder.rotation.y += dt * 5;
  }
}
function boulder(): T.Mesh {
  const mesh = inked([rock(["#7a2a2c", "#22060f"], [0, 0, 0], [1.1, 1.1, 1.1], 5)], 2.8);
  mesh.add(flame(2.2, FIRE, 1.8));
  return mesh;
}

/** Warnings, fire lanes and falling rocks. */
export class Attacks {
  readonly root = new T.Group();
  private readonly shown = new Map<number, { attack: Attack; drawing: Drawing; landed: boolean }>();
  private readonly spare: Record<Attack["kind"], Drawing[]> = {
    lane: Array.from({ length: 3 }, () => new Drawing("lane")),
    rock: Array.from({ length: 5 }, () => new Drawing("rock")),
  };

  constructor() {
    // hidden ones stay in the scene, so nothing is left on the graphics card when it goes
    for (const drawing of [...this.spare.lane, ...this.spare.rock]) this.keep(drawing);
  }

  /** `tick` is the time to draw them at. */
  frame(attacks: readonly Attack[], tick: number, dt: number, effects: Effects, stage: Stage): void {
    for (const attack of attacks) if (!this.shown.has(attack.id) && tick < attack.endsAt) this.add(attack);
    for (const [id, one] of this.shown) {
      const { attack, drawing } = one;
      if (tick > attack.endsAt + FADE * TICK_RATE) {
        this.remove(id);
        continue;
      }
      drawing.root.visible = tick >= attack.warnedAt;
      drawing.frame(attack, tick, dt);
      if (one.landed || tick < attack.landsAt) continue;
      one.landed = true;
      if (tick < attack.landsAt + LATE) land(attack, effects, stage);
    }
  }

  clear(): void {
    for (const id of this.shown.keys()) this.remove(id);
  }

  /** What the hound's three heads do about it. */
  heads(tick: number): HeadMove[] {
    const heads: HeadMove[] = [{ open: 0 }, { open: 0 }, { open: 0 }];
    for (const { attack } of this.shown.values()) {
      if (attack.kind !== "lane" || tick > attack.endsAt || tick < attack.warnedAt) continue;
      const { x, z, angle, warnedAt, landsAt, head } = attack;
      heads[head] = {
        open: tick >= landsAt ? 1 : ((tick - warnedAt) / (landsAt - warnedAt)) * 0.35,
        toward: [x + Math.sin(angle) * 8, z + Math.cos(angle) * 8 - HOUND_Z],
      };
    }
    return heads;
  }

  private add(attack: Attack): void {
    const drawing = this.spare[attack.kind].pop() ?? this.keep(new Drawing(attack.kind));
    drawing.place(attack);
    this.shown.set(attack.id, { attack, drawing, landed: false });
  }
  private keep(drawing: Drawing): Drawing {
    drawing.root.visible = false;
    this.root.add(drawing.root);
    return drawing;
  }
  private remove(id: number): void {
    const one = this.shown.get(id);
    if (!one) return;
    this.shown.delete(id);
    one.drawing.root.visible = false;
    this.spare[one.attack.kind].push(one.drawing);
  }
}

function land(attack: Attack, effects: Effects, stage: Stage): void {
  stage.shake(0.3);
  if (attack.kind === "lane") return;
  effects.ring([attack.x, 0, attack.z], "#ff7a3c", 3.6, 0.5);
  effects.burst([attack.x, 0.3, attack.z], "#ff7a3c", { count: 26, speed: 7, up: 7 });
}
