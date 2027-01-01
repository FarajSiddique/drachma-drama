import * as T from "three";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { NOISE } from "./elements.ts";
import { SKIN } from "./ink.ts";
import { keep } from "./kept.ts";
import { uniforms } from "./look.ts";

const PLAIN = "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}";

/** Which way each pixel faces, and how far away it is. The ink lines are found in this. */
export const NORMALS = keep(
  new T.ShaderMaterial({
    vertexShader: `#include <common>
      #include <skinning_pars_vertex>
      varying vec3 n;varying float z;void main(){${SKIN}vec4 p=modelViewMatrix*vec4(transformed,1.);
      z=-p.z;n=normalMatrix*objectNormal;gl_Position=projectionMatrix*p;}`,
    fragmentShader:
      "varying vec3 n;varying float z;void main(){gl_FragColor=vec4(normalize(n)*(gl_FrontFacing?1.:-1.),z);}",
    side: T.DoubleSide,
  }),
);

/** Ink lines wherever depth or direction changes sharply. */
export class LinesPass extends ShaderPass {
  private readonly normals = { value: null as T.Texture | null };
  private readonly step = { value: new T.Vector2() };
  constructor() {
    super(
      new T.ShaderMaterial({
        uniforms: {
          tDiffuse: { value: null },
          uInk: uniforms.uInk,
          uBrush: uniforms.uBrush,
          fogR: uniforms.uFogRange,
        },
        vertexShader: PLAIN,
        fragmentShader: `uniform sampler2D tDiffuse,tN,uBrush;uniform vec2 px,fogR;uniform vec3 uInk;varying vec2 v;
        void main(){vec4 c=texture2D(tDiffuse,v);float w=.7+texture2D(uBrush,v*3.).r*1.1;vec2 d=px*w;vec4 o=texture2D(tN,v);
        vec4 a=texture2D(tN,v+d),b=texture2D(tN,v-d),e=texture2D(tN,v+vec2(d.x,-d.y)),f=texture2D(tN,v+vec2(-d.x,d.y));
        float z=max(min(min(a.a,b.a),min(e.a,f.a)),.1);float dz=(abs(a.a-b.a)+abs(e.a-f.a))/z;float dn=length(a.rgb-b.rgb)+length(e.rgb-f.rgb);
        float k=max(smoothstep(.05,.09,dz)*(1.-.55*smoothstep(20.,44.,z)),smoothstep(.75,1.15,dn)*(1.-.85*smoothstep(13.,30.,z)));k*=1.-smoothstep(fogR.x,fogR.y,z);
        float l=max(c.r,max(c.g,c.b));k*=1.-smoothstep(1.05,1.6,l);gl_FragColor=vec4(mix(c.rgb,uInk*.45,k*.93),1.);}`,
      }),
    );
    Object.assign(this.uniforms, { tN: this.normals, px: this.step });
  }
  /** `normals` is a picture drawn with NORMALS. Lines are 1 pixel thick on a picture 900 pixels tall. */
  from(normals: T.WebGLRenderTarget): void {
    const thick = Math.max(1, normals.height / 900);
    this.normals.value = normals.texture;
    this.step.value.set(thick / normals.width, thick / normals.height);
  }
}

/**
 * Fire across the whole picture. `x` is how far it is: 0 is none, 1 covers everything and 2 is gone again. `y` is 1 to
 * fade to dark instead. Every scene shares it, so one scene can give way to another behind the fire.
 */
export const sweep = { value: new T.Vector2() };

const SWEEP = `vec3 burn(vec3 c){if(uSweep.x<=0.||uSweep.x>=2.)return c;
  if(uSweep.y>.5)return mix(c,uInk*.35,1.-abs(uSweep.x-1.));
  float front=v.x+(v.y-.5)*.22+(fbm(vec2(v.x*3.+uTime*.6,v.y*6.-uTime*3.5))-.5)*.42;
  float d=min(mix(-.4,1.4,min(uSweep.x,1.))-front,front-mix(-.4,1.4,max(uSweep.x-1.,0.)));if(d<0.)return c;
  float n=fbm(vec2(v.x*5.,v.y*3.-uTime*2.6))*.2;d+=n-.08;
  return d<.05?vec3(1.,.95,.66):d<.13?vec3(1.,.5,.12):d<.26?vec3(.78,.1,.07):d<.38||n>.115?vec3(.38,.03,.07):vec3(.12,.01,.05);}`;

/** The finish: more contrast and color, paper grain, and a dark ragged edge around the picture. */
export class GradePass extends ShaderPass {
  /** A color over the whole picture, and how strongly from 0 to 1. */
  readonly flash = { value: new T.Vector4() };
  constructor() {
    super(
      new T.ShaderMaterial({
        uniforms: { tDiffuse: { value: null }, uBrush: uniforms.uBrush, uInk: uniforms.uInk, uTime: uniforms.uTime },
        vertexShader: PLAIN,
        fragmentShader: `uniform sampler2D tDiffuse,uBrush;uniform vec3 uInk;uniform vec4 uFlash;uniform float uTime;uniform vec2 uSweep;varying vec2 v;
        ${NOISE}${SWEEP}
        void main(){vec3 c=texture2D(tDiffuse,v).rgb;float n=texture2D(uBrush,v*vec2(1.78,1.)*2.4).r-.5;
        c=mix(c,c*c*(3.-2.*c),.42);float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.14);c+=n*.035;
        float e=length((v-.5)*vec2(1.12,1.18))+n*.12;c=mix(c,uInk*.35,smoothstep(.5,.9,e)*.85);
        c=mix(c,uFlash.rgb,uFlash.a);gl_FragColor=vec4(burn(c),1.);}`,
      }),
    );
    Object.assign(this.uniforms, { uFlash: this.flash, uSweep: sweep });
  }
}
