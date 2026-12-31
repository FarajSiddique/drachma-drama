import * as T from "three";
import { GLYPHS, type Glyph, type Mark } from "../match/icons.ts";
import { canvas2d } from "../scene/look.ts";
import { TAU } from "../scene/math.ts";
import { SPACE_FACE, SPACE_GOLD } from "./styx.ts";

const INK = "#0b0512";
/** One turn of the Greek key, as steps around the ring and out from it. */
const KEY = [
  [0.06, 0.1],
  [0.06, 0.9],
  [0.78, 0.9],
  [0.78, 0.34],
  [0.4, 0.34],
  [0.4, 0.6],
] as const;
const KEYS = 14;

function texture(canvas: HTMLCanvasElement): T.CanvasTexture {
  const t = new T.CanvasTexture(canvas);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
/** Draws an emblem in the middle of a square canvas. */
function emblem(g: CanvasRenderingContext2D, { glyph, color }: Mark, share: number, border = 0): void {
  const { width } = g.canvas;
  const scale = (width * share) / 100;
  g.setTransform(scale, 0, 0, scale, (width - 100 * scale) / 2, (width - 100 * scale) / 2);
  const path = new Path2D(GLYPHS[glyph]);
  if (border > 0) {
    g.lineWidth = border;
    g.lineJoin = "round";
    g.strokeStyle = INK;
    g.stroke(path);
  }
  g.save();
  g.clip(path, "evenodd");
  g.fillStyle = color;
  g.fillRect(-50, -50, 200, 200);
  g.restore();
}

/** The face of a space: dark stone, a gold key-pattern ring and an emblem. `glow` lights only the emblem. */
export function medallion(mark: Mark): { map: T.Texture; glow: T.Texture } {
  const [canvas, g] = canvas2d(512);
  const stone = g.createLinearGradient(0, 0, 512, 512);
  SPACE_FACE.forEach((color, i) => stone.addColorStop(i, color));
  g.fillStyle = stone;
  g.fillRect(0, 0, 512, 512);
  g.translate(256, 256);
  g.lineCap = "square";
  g.strokeStyle = SPACE_GOLD;
  for (const [radius, width] of [
    [244, 12],
    [186, 7],
  ] as const) {
    g.lineWidth = width;
    g.beginPath();
    g.arc(0, 0, radius, 0, TAU);
    g.stroke();
  }
  g.lineWidth = 7;
  for (let i = 0; i < KEYS; i++) {
    g.beginPath();
    for (const [along, out] of KEY) {
      const a = ((i + along) / KEYS) * TAU;
      g.lineTo(Math.cos(a) * (194 + out * 42), Math.sin(a) * (194 + out * 42));
    }
    g.stroke();
  }
  emblem(g, mark, 0.49, 9);

  const [dark, h] = canvas2d(512);
  h.fillStyle = "#000";
  h.fillRect(0, 0, 512, 512);
  emblem(h, mark, 0.49);
  return { map: texture(canvas), glow: texture(dark) };
}

/** A round badge in a hero's color. */
export function badge(glyph: Glyph, color: string): T.Texture {
  const [canvas, g] = canvas2d(256);
  g.fillStyle = INK;
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = color;
  g.beginPath();
  g.arc(128, 128, 106, 0, TAU);
  g.fill();
  emblem(g, { glyph, color: INK }, 0.6);
  return texture(canvas);
}
