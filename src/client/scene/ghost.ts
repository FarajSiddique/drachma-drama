import * as T from "three";
import { SKIN } from "./ink.ts";
import { keep } from "./kept.ts";
import { uniforms } from "./look.ts";

/** River green and see-through, brightest around the edges. */
export const ghost = keep(
  new T.ShaderMaterial({
    transparent: true,
    vertexColors: true,
    uniforms: { uTime: uniforms.uTime, uBrush: uniforms.uBrush },
    vertexShader: `#include <common>
      #include <skinning_pars_vertex>
      varying vec3 n,e,c,p;void main(){${SKIN}vec4 q=modelViewMatrix*vec4(transformed,1.);
      n=normalMatrix*objectNormal;e=-q.xyz;c=color.rgb;p=transformed;gl_Position=projectionMatrix*q;}`,
    fragmentShader: `uniform sampler2D uBrush;uniform float uTime;varying vec3 n,e,c,p;void main(){
      float b=texture2D(uBrush,vec2(p.x+p.z,p.y*.7-uTime*.12)).r-.5;float f=1.-abs(dot(normalize(n),normalize(e)))+b*.3;
      float l=dot(c,vec3(.3,.59,.11))+b*.12;vec3 q=l>.3?vec3(.35,1.,.62):l>.08?vec3(.06,.62,.38):vec3(.01,.2,.14);
      float edge=smoothstep(.55,.62,f);gl_FragColor=vec4(mix(q,vec3(.5,1.7,1.05),edge),mix(.5,.95,edge)*smoothstep(-.1,.7,p.y+b*.5));}`,
  }),
);
