import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { keep } from "./kept.ts";
import { FX, uniforms } from "./look.ts";

interface Toon {
  map?: T.Texture;
  glowMap?: T.Texture;
  /** Strength of `glowMap`. */
  glow?: string;
  /** How ragged the edge between light and shadow is. */
  rough?: number;
  /** Keeps some of the color in shadow. */
  lift?: number;
}

/** Two hard light bands with a ragged edge, a colored rim on each side, and shadows that fall to ink. */
export function toon(o: Toon = {}): T.MeshToonMaterial {
  const m = new T.MeshToonMaterial({ vertexColors: !o.map });
  if (o.map) m.map = o.map;
  if (o.glowMap) m.emissiveMap = o.glowMap;
  if (o.glow) m.emissive.set(o.glow);
  const rough = (o.rough ?? 0.42).toFixed(2);
  const lift = (o.lift ?? 0).toFixed(2);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace("varying vec3 vViewPosition;", "varying vec3 vViewPosition;varying vec3 vW;")
      .replace(
        "vViewPosition = - mvPosition.xyz;",
        "vViewPosition = - mvPosition.xyz;vW=(modelMatrix*vec4(transformed,1.)).xyz;",
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <gradientmap_pars_fragment>",
        `uniform sampler2D uBrush;uniform vec3 uRimA;uniform vec3 uRimB;uniform vec3 uInk;varying vec3 vW;
        float dab(){return texture2D(uBrush,vec2(vW.x+vW.z*.6,vW.y*1.3+vW.z*.35)*.21).r-.5;}
        vec3 getGradientIrradiance(vec3 n,vec3 l){float d=dot(n,l)+dab()*${rough};return vec3(smoothstep(.06,.1,d)*.55+smoothstep(.56,.6,d)*.45);}`,
      )
      .replace(
        "#include <opaque_fragment>",
        `{vec3 V=normalize(vViewPosition);float f=1.-max(dot(normal,V),0.)+dab()*.16;float e=smoothstep(.62,.68,f)*(1.-smoothstep(.72,.9,inverseTransformDirection(normal,viewMatrix).y));
        outgoingLight+=e*(uRimA*smoothstep(.12,.3,normal.x+normal.y*.35)+uRimB*smoothstep(.12,.3,-normal.x+normal.y*.2))*(.35+.65*diffuseColor.rgb);
        outgoingLight+=diffuseColor.rgb*${lift};float l=dot(outgoingLight,vec3(.3,.59,.11));outgoingLight=mix(uInk*.55+outgoingLight*.35,outgoingLight,smoothstep(.02,.085,l));}
        #include <opaque_fragment>`,
      );
  };
  m.customProgramCacheKey = () => `ink${rough}-${lift}`;
  return m;
}
const painted = keep(toon());
/** Heroes keep some of their own color in shadow so they never sink into the scenery. */
export const vivid = keep(toon({ lift: 0.3 }));

/** Moves `transformed` and `objectNormal` with the skeleton, when there is one. */
export const SKIN = `vec3 objectNormal=normal;vec3 transformed=position;
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
`;

const outlines = new Map<number, T.ShaderMaterial>();
/** Draws a shape slightly larger and in ink, behind itself. */
export function outline(width: number): T.ShaderMaterial {
  const made = outlines.get(width);
  if (made) return made;
  const m = keep(
    new T.ShaderMaterial({
      side: T.BackSide,
      uniforms: { uInk: uniforms.uInk, uRes: uniforms.uRes, w: { value: width } },
      vertexShader: `#include <common>
        #include <skinning_pars_vertex>
        uniform vec2 uRes;uniform float w;void main(){${SKIN}vec4 p=projectionMatrix*modelViewMatrix*vec4(transformed,1.);
        vec3 n=normalize(normalMatrix*objectNormal);vec2 d=normalize((projectionMatrix*vec4(n,0.)).xy+vec2(1e-5));
        float k=w*(.75+.5*fract(sin(dot(floor(position*5.),vec3(12.9,78.2,37.7)))*43758.5))+max(0.,-d.y)*w*.45+max(0.,d.x)*w*.3;
        p.xy+=d*k*2./uRes*p.w*clamp(24./p.w,.3,1.7)*(uRes.y/760.);gl_Position=p;}`,
      fragmentShader: "uniform vec3 uInk;void main(){gl_FragColor=vec4(uInk*.5,1.);}",
    }),
  );
  outlines.set(width, m);
  return m;
}

/** A shape, and the welded copy its outline is drawn from. */
export interface Part {
  geo: T.BufferGeometry;
  hull: T.BufferGeometry;
}
/** One mesh from many parts, outlined in ink. */
export function inked(parts: readonly Part[], width: number): T.Mesh {
  const mesh = new T.Mesh(mergeGeometries(parts.map((p) => p.geo)), painted);
  mesh.castShadow = mesh.receiveShadow = true;
  const hull = new T.Mesh(mergeGeometries(parts.map((p) => p.hull)), outline(width));
  hull.layers.set(FX);
  mesh.add(hull);
  return mesh;
}

export type GlowMesh = T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>;
/** Lit from within. `power` above 1 makes it bloom. */
export function glowMesh(geo: T.BufferGeometry, color: string, power: number): GlowMesh {
  const material = new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power), fog: false });
  const mesh = new T.Mesh(geo, material);
  mesh.layers.set(FX);
  return mesh;
}
/** A flat ring on the ground. */
export const ring = (inner: number, outer: number, color: string, power: number): GlowMesh =>
  glowMesh(new T.RingGeometry(inner, outer, 48).rotateX(-Math.PI / 2), color, power);
