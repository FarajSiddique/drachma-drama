import * as T from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { outline, vivid, type Part } from "./ink.ts";
import { keep } from "./kept.ts";
import { isMesh, isSkinned } from "./kinds.ts";
import { FX } from "./look.ts";
import { clamp, type V3 } from "./math.ts";

/**
 * Everything here is sculpted in Blender (see blender/). Figures have a skeleton. Props come several to a file.
 * The number is the outline's thickness. Finely detailed models need less, or the ink swallows them at board distance.
 */
const FIGURES = { hound: 2.8, spear: 1.3, bow: 1.3, forge: 1.3, moon: 1.3 } as const;
export type Figure = keyof typeof FIGURES;
const isFigure = (name: string): name is Figure => name in FIGURES;

/** Colors for a prop's slots A to D, each from lit top to shaded foot. */
export type Paint = readonly (readonly [high: string, low: string])[];

const figures = new Map<Figure, T.Object3D>();
const props = new Map<string, Part>();

/** The files are compressed to whole numbers. Shapes that get moved and merged need real ones. */
function floats(source: T.BufferGeometry, name: string, size: number): T.BufferAttribute {
  const from = source.getAttribute(name);
  const to = new T.BufferAttribute(new Float32Array(from.count * size), size);
  for (let i = 0; i < from.count; i++) for (let c = 0; c < size; c++) to.setComponent(i, c, from.getComponent(i, c));
  return to;
}
/** Welded copy, so the outline has no cracks. */
function shell(source: T.BufferGeometry, sizes: Record<string, number>): T.BufferGeometry {
  const copy = new T.BufferGeometry().setIndex(source.index);
  for (const [name, size] of Object.entries(sizes)) copy.setAttribute(name, floats(source, name, size));
  const welded = mergeVertices(copy, 1e-5);
  welded.computeVertexNormals();
  return welded;
}

function addFigure(name: Figure, scene: T.Group): void {
  const skins: T.SkinnedMesh[] = [];
  scene.traverse((o) => {
    if (isSkinned(o)) skins.push(o);
  });
  for (const skin of skins) {
    skin.name = "skin";
    skin.material = vivid;
    skin.castShadow = skin.receiveShadow = true;
    skin.frustumCulled = false;
    keep(skin.geometry);
    const hull = new T.SkinnedMesh(
      keep(shell(skin.geometry, { position: 3, skinIndex: 4, skinWeight: 4 })),
      outline(FIGURES[name]),
    );
    hull.name = "outline";
    hull.bind(skin.skeleton, skin.bindMatrix);
    hull.position.copy(skin.position);
    hull.quaternion.copy(skin.quaternion);
    hull.scale.copy(skin.scale);
    hull.frustumCulled = false;
    hull.layers.set(FX);
    skin.parent?.add(hull);
  }
  figures.set(name, scene);
}

function addProps(scene: T.Group): void {
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!isMesh(o)) return;
    const geo = new T.BufferGeometry().setIndex(o.geometry.index);
    for (const name of ["position", "normal", "color"]) geo.setAttribute(name, floats(o.geometry, name, 3));
    geo.applyMatrix4(o.matrixWorld);
    props.set(o.name, { geo, hull: shell(geo, { position: 3 }) });
  });
}

/** Unpacks one downloaded file. `name` is its file name. */
export async function addModel(name: string, bytes: ArrayBuffer): Promise<void> {
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes, "");
  if (isFigure(name)) addFigure(name, scene);
  else addProps(scene);
}

export interface Model {
  readonly root: T.Object3D;
  /** The painted surface, and the ink around it. */
  readonly skin: T.SkinnedMesh;
  readonly outline: T.SkinnedMesh;
  bone(name: string): T.Object3D;
}
/** A fresh copy of a figure with its own skeleton. */
export function spawn(name: Figure): Model {
  const source = figures.get(name);
  if (!source) throw new Error(`${name} is not loaded`);
  const root = clone(source);
  const find = (part: string): T.Object3D => {
    const found = root.getObjectByName(part);
    if (!found) throw new Error(`${name} has no ${part}`);
    return found;
  };
  const mesh = (part: string): T.SkinnedMesh => {
    const found = find(part);
    if (!isSkinned(found)) throw new Error(`${part} of ${name} has no skeleton`);
    return found;
  };
  return { root, skin: mesh("skin"), outline: mesh("outline"), bone: find };
}

/** Props store slot, height and light in place of color. */
function tint(raw: T.BufferAttribute | T.InterleavedBufferAttribute, paint: Paint): T.BufferAttribute {
  const ramps = paint.map(([high, low]) => [new T.Color(low), new T.Color(high)] as const);
  const out = new T.BufferAttribute(new Float32Array(raw.count * 3), 3);
  const c = new T.Color();
  for (let i = 0; i < raw.count; i++) {
    const ramp = ramps[Math.floor(raw.getX(i) * 4)] ?? ramps.at(-1);
    if (ramp) c.lerpColors(...ramp, clamp(raw.getY(i) + 0.15)).multiplyScalar(raw.getZ(i));
    out.setXYZ(i, c.r, c.g, c.b);
  }
  return out;
}

export interface Placing {
  at?: V3;
  rot?: V3;
  scale?: V3 | number;
}
/** A copy of a prop, scaled, turned, then moved. Null keeps the colors it was sculpted with. */
export function solid(
  name: string,
  paint: Paint | null,
  { at = [0, 0, 0], rot = [0, 0, 0], scale = 1 }: Placing = {},
): Part {
  const prop = props.get(name);
  if (!prop) throw new Error(`No prop called ${name}`);
  const size = typeof scale === "number" ? ([scale, scale, scale] as const) : scale;
  const m = new T.Matrix4().compose(
    new T.Vector3(...at),
    new T.Quaternion().setFromEuler(new T.Euler(...rot)),
    new T.Vector3(...size),
  );
  const geo = prop.geo.clone();
  if (paint) geo.setAttribute("color", tint(prop.geo.getAttribute("color"), paint));
  return { geo: geo.applyMatrix4(m), hull: prop.hull.clone().applyMatrix4(m) };
}
