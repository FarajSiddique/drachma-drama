import * as T from "three";
import { hash, type V3 } from "./math.ts";
import { keep } from "./kept.ts";

/** The colors and light of one place. */
export interface Look {
  ink: string;
  /** Rim light from the right, then from the left. */
  rimA: string;
  rimB: string;
  rim: number;
  sun: string;
  sunPower: number;
  sunFrom: V3;
  skyFill: string;
  groundFill: string;
  fill: number;
  fog: string;
  near: number;
  far: number;
  bloom: number;
}

/** Meshes on this layer skip the ink-line pass: flames, water, glows, outlines. */
export const FX = 1;

export function canvas2d(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot draw on a canvas");
  return [canvas, context];
}

/** Streaky dry-brush noise. It roughens every light edge so shadows look inked by hand. */
function brush(): T.CanvasTexture {
  const [canvas, g] = canvas2d(256);
  g.fillStyle = "#808080";
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1500; i++) {
    const v = Math.floor(hash(i, 1) * 255);
    g.strokeStyle = `rgba(${v},${v},${v},.5)`;
    g.lineWidth = 1 + hash(i, 2) * 4;
    const [x, y, l] = [hash(i, 3) * 256, hash(i, 4) * 256, 8 + hash(i, 5) * 40];
    // drawn nine times so the edges meet when it repeats
    for (const ox of [-256, 0, 256]) {
      for (const oy of [-256, 0, 256]) {
        g.beginPath();
        g.moveTo(x + ox, y + oy);
        g.lineTo(x + ox + l, y + oy + l * (hash(i, 6) * 0.5 - 0.1));
        g.stroke();
      }
    }
  }
  const texture = keep(new T.CanvasTexture(canvas));
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  return texture;
}

/** Every material reads these, so they hold the colors of whichever scene is being drawn. */
export const uniforms = {
  uBrush: { value: brush() },
  uRimA: { value: new T.Color() },
  uRimB: { value: new T.Color() },
  uInk: { value: new T.Color() },
  uTime: { value: 0 },
  uRes: { value: new T.Vector2(1280, 720) },
  uFog: { value: new T.Color() },
  uFogRange: { value: new T.Vector2(20, 60) },
};

export function applyLook(look: Look, width: number, height: number, time: number): void {
  uniforms.uInk.value.set(look.ink);
  uniforms.uRimA.value.set(look.rimA).multiplyScalar(look.rim);
  uniforms.uRimB.value.set(look.rimB).multiplyScalar(look.rim);
  uniforms.uFog.value.set(look.fog);
  uniforms.uFogRange.value.set(look.near, look.far);
  uniforms.uRes.value.set(width, height);
  uniforms.uTime.value = time;
}
