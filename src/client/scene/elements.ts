import * as T from "three";
import { FX, uniforms } from "./look.ts";
import type { V3 } from "./math.ts";

/** Dark, middle and bright. */
export type Tones = readonly [string, string, string];

export const NOISE = `float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.55+vn(p*2.1+3.)*.3+vn(p*4.3+7.)*.15;}`;

const tone = (color: string, power = 1): { value: T.Color } => ({
  value: new T.Color(color).multiplyScalar(power),
});

/** Flat three-tone fire with hard cut edges. Origin is the base of the flame. */
export function flame(size: number, colors: Tones, power = 1.7): T.Mesh {
  const m = new T.Mesh(
    new T.PlaneGeometry(size, size * 1.7).translate(0, size * 0.72, 0),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: {
        uTime: uniforms.uTime,
        a: tone(colors[0], power),
        b: tone(colors[1], power),
        c: tone(colors[2], power),
        s: { value: Math.random() * 40 },
      },
      vertexShader: `varying vec2 v;void main(){v=uv;vec4 o=modelViewMatrix*vec4(0.,0.,0.,1.);vec2 q=vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));
        vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);o.xyz+=vec3(position.x*q.x,0.,0.)+up*position.y*q.y;gl_Position=projectionMatrix*o;}`,
      fragmentShader: `${NOISE}uniform float uTime,s;uniform vec3 a,b,c;varying vec2 v;void main(){float t=uTime*1.7+s;vec2 p=v;
        p.x+=(vn(vec2(p.y*4.-t*2.2,s))-.5)*.34*p.y;float w=(1.-p.y)*.42*smoothstep(0.,.16,p.y)+.02;
        float n=fbm(vec2(p.x*5.,p.y*4.-t*2.6));float d=abs(p.x-.5)/w+n*1.05*p.y+p.y*.35;
        if(d>1.02)discard;vec3 q=d>.72?a:d>.42?b:c;gl_FragColor=vec4(q,1.);}`,
    }),
  );
  m.layers.set(FX);
  return m;
}

interface Flow {
  scale: number;
  speed: number;
  /** Brightness of the thin lines. */
  line: number;
  toward: readonly [x: number, z: number];
}
/** Graphic liquid: dark body, mid swirls, thin bright lines. */
export function liquid(width: number, depth: number, colors: Tones, flow: Flow): T.Mesh {
  const m = new T.Mesh(
    new T.PlaneGeometry(width, depth, 1, 1).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      uniforms: {
        uTime: uniforms.uTime,
        a: tone(colors[0]),
        b: tone(colors[1]),
        c: tone(colors[2], flow.line),
        fogColor: uniforms.uFog,
        fogR: uniforms.uFogRange,
        flow: { value: new T.Vector4(...flow.toward, flow.scale, flow.speed) },
      },
      vertexShader:
        "varying vec3 w;varying float z;void main(){vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;vec4 e=viewMatrix*q;z=-e.z;gl_Position=projectionMatrix*e;}",
      fragmentShader: `${NOISE}uniform float uTime;uniform vec3 a,b,c,fogColor;uniform vec2 fogR;uniform vec4 flow;varying vec3 w;varying float z;
        void main(){vec2 p=w.xz*flow.z;float t=uTime*flow.w;p+=flow.xy*t;
        float n=fbm(p+fbm(p*1.3-t*.5)*1.4);float bands=abs(fract(n*4.6)-.5);
        vec3 q=mix(a,b,step(.52,n));q=mix(q,a*.35,smoothstep(.09,.06,bands)*.55);
        q=mix(q,c,smoothstep(.045,.03,abs(n-.6))+smoothstep(.02,.012,abs(n-.42))*.6);
        q=mix(q,fogColor,smoothstep(fogR.x,fogR.y,z));gl_FragColor=vec4(q,1.);}`,
    }),
  );
  // both layers: it hides lines of things under the surface, but glows like the rest
  m.layers.enable(FX);
  return m;
}

/** Painted sky all around: a gradient with hard-edged cloud bands. */
export function backdrop(colors: { top: string; mid: string; low: string; cloud: string }): T.Mesh {
  const m = new T.Mesh(
    new T.SphereGeometry(150, 40, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        uTime: uniforms.uTime,
        a: tone(colors.top),
        b: tone(colors.mid),
        c: tone(colors.low),
        e: tone(colors.cloud),
      },
      vertexShader:
        "varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `${NOISE}uniform float uTime;uniform vec3 a,b,c,e;varying vec3 p;void main(){float y=p.y;
        vec3 q=y>.12?mix(b,a,smoothstep(.12,.7,y)):mix(c,b,smoothstep(-.4,.12,y));float az=atan(p.x,-p.z);
        float dr=uTime*.012;float n=mix(fbm(vec2(az*2.6+dr,y*9.)),fbm(vec2((az-6.28318)*2.6+dr,y*9.)),smoothstep(2.3,3.1416,az));
        q=mix(q,mix(q,e,.8),step(.56,n)*smoothstep(.62,.05,abs(y)));q=mix(q,q*.72,step(.66,n)*smoothstep(.6,.05,abs(y)));gl_FragColor=vec4(q,1.);}`,
    }),
  );
  m.layers.set(FX);
  m.renderOrder = -10;
  return m;
}

/** A light that never casts shadows. */
export function lamp(color: string, power: number, reach: number, at: V3): T.PointLight {
  const light = new T.PointLight(color, power, reach, 1.6);
  light.position.set(...at);
  return light;
}
