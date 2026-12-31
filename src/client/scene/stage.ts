import * as T from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { isKept } from "./kept.ts";
import { isMesh, isSkinned, isTexture } from "./kinds.ts";
import { FX, applyLook, type Look } from "./look.ts";
import type { V3 } from "./math.ts";
import { GradePass, LinesPass, NORMALS } from "./post.ts";
import type { Quality } from "./quality.ts";

interface Setup {
  look: Look;
  /** The middle of the area with shadows, and how far it reaches each way. */
  center: V3;
  reach: number;
}

/** One scene with its light, camera and finish. Several can share a renderer, one on screen at a time. */
export class Stage {
  readonly scene = new T.Scene();
  readonly camera = new T.PerspectiveCamera(36, 16 / 9, 0.5, 220);
  private readonly look: Look;
  private readonly renderer: T.WebGLRenderer;
  private readonly sun: T.DirectionalLight;
  private readonly composer: EffectComposer;
  private readonly lines = new LinesPass();
  private readonly bloom: UnrealBloomPass;
  private readonly normals = new T.WebGLRenderTarget(16, 9, {
    type: T.HalfFloatType,
    minFilter: T.NearestFilter,
    magFilter: T.NearestFilter,
  });

  constructor(renderer: T.WebGLRenderer, { look, center, reach }: Setup) {
    this.renderer = renderer;
    this.look = look;
    this.camera.layers.enable(FX);
    this.scene.fog = new T.Fog(look.fog, look.near, look.far);
    this.scene.background = new T.Color(look.fog);
    this.sun = sunlight(look, center, reach);
    this.scene.add(this.sun, this.sun.target, new T.HemisphereLight(look.skyFill, look.groundFill, look.fill));

    this.bloom = new UnrealBloomPass(new T.Vector2(16, 9), look.bloom, 0.4, 1.25);
    this.composer = new EffectComposer(renderer, new T.WebGLRenderTarget(16, 9, { type: T.HalfFloatType, samples: 4 }));
    const passes = [new RenderPass(this.scene, this.camera), this.lines, this.bloom, new OutputPass(), new GradePass()];
    for (const pass of passes) this.composer.addPass(pass);
  }

  resize(width: number, height: number, pixelRatio: number): void {
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(width, height);
    this.normals.setSize(Math.round(width * pixelRatio), Math.round(height * pixelRatio));
    this.lines.from(this.normals);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  setQuality({ shadows, glow }: Quality): void {
    this.sun.castShadow = shadows;
    this.bloom.enabled = glow;
  }

  render(time: number): void {
    applyLook(this.look, this.normals.width, this.normals.height, time);
    this.renderNormals();
    this.composer.render();
  }

  private renderNormals(): void {
    const { scene, camera, renderer } = this;
    const { background, fog } = scene;
    camera.layers.disable(FX);
    scene.background = scene.fog = null;
    scene.overrideMaterial = NORMALS;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(this.normals);
    // alpha is distance here, so empty sky is far away
    renderer.setClearColor("#000", 300);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.setClearAlpha(1);
    renderer.shadowMap.autoUpdate = true;
    scene.overrideMaterial = null;
    scene.background = background;
    scene.fog = fog;
    camera.layers.enable(FX);
  }

  /** Frees everything on the graphics card that only this scene uses. */
  dispose(): void {
    this.scene.traverse(release);
    this.sun.dispose();
    this.normals.dispose();
    for (const pass of this.composer.passes) pass.dispose();
    this.composer.dispose();
  }
}

function sunlight(look: Look, center: V3, reach: number): T.DirectionalLight {
  const sun = new T.DirectionalLight(look.sun, look.sunPower);
  sun.target.position.set(...center);
  sun.position
    .set(...look.sunFrom)
    .setLength(reach * 2)
    .add(sun.target.position);
  sun.castShadow = true;
  const { shadow } = sun;
  shadow.mapSize.set(2048, 2048);
  Object.assign(shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 120 });
  shadow.bias = -0.0008;
  shadow.normalBias = 0.04;
  shadow.radius = 1.4;
  return sun;
}

/** Frees one object's geometry, materials, textures and skeleton. Also for things taken out of a scene early. */
export function release(object: T.Object3D): void {
  if (isSkinned(object)) object.skeleton.dispose();
  if (!isMesh(object)) return;
  if (!isKept(object.geometry)) object.geometry.dispose();
  for (const material of [object.material].flat()) {
    if (isKept(material)) continue;
    for (const value of Object.values(material)) if (isTexture(value) && !isKept(value)) value.dispose();
    material.dispose();
  }
}
