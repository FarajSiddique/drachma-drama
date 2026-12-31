import type * as T from "three";

export const isMesh = (o: T.Object3D): o is T.Mesh => "isMesh" in o;
export const isSkinned = (o: T.Object3D): o is T.SkinnedMesh => "isSkinnedMesh" in o;
export const isTexture = (x: unknown): x is T.Texture => typeof x === "object" && x !== null && "isTexture" in x;
