import * as T from "three";
import { HOUND } from "../../shared/minigames/hound/tuning.ts";
import { TICK_RATE } from "../../shared/minigames/minigame.ts";
import { FX } from "../scene/look.ts";
import { clamp } from "../scene/math.ts";
import type { DrawnHero } from "./session.ts";

/** The ring under this player's own hero. It empties on a dash and fills up again until the next one is ready. */
export class DashRing {
  readonly root = new T.Group();
  private readonly full = { value: 1 };

  constructor(color: string) {
    const shape = new T.RingGeometry(0.66, 0.92, 48).rotateX(-Math.PI / 2);
    // over the flames, which never hide what is behind them from a later drawing
    this.root.add(this.layer(shape, color, 1, T.LessEqualDepth), this.layer(shape, color, 0.4, T.GreaterDepth));
  }

  /** The second layer is faint and shows only where a rock or another hero is in the way. */
  private layer(shape: T.BufferGeometry, color: string, strength: number, depthFunc: T.DepthModes): T.Mesh {
    const material = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthFunc,
      uniforms: { full: this.full, tint: { value: new T.Color(color).multiplyScalar(2.3) }, a: { value: strength } },
      vertexShader:
        "varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `uniform float full,a;uniform vec3 tint;varying vec2 p;void main(){
        float turn=atan(p.x,p.y)/6.28318+.5;float on=step(turn,full);
        gl_FragColor=vec4(mix(tint*.22,tint,on),a*mix(.55,1.,on));}`,
    });
    const mesh = new T.Mesh(shape, material);
    mesh.layers.set(FX);
    mesh.renderOrder = 5;
    return mesh;
  }

  frame({ x, z, tick, fighter }: DrawnHero, time: number): void {
    this.root.position.set(x, 0.07, z);
    this.root.scale.setScalar(1 + Math.sin(time * 6) * 0.06);
    this.full.value = clamp(1 - (fighter.dashFrom - tick) / TICK_RATE / HOUND.dash.wait);
  }
}
