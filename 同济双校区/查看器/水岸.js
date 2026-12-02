import * as T from 'three';
import {Reflector} from 'three/addons/objects/Reflector.js';

// One clipped lake mesh and one reflected view, shared by every reach at the same water level.
export function reflectedLake(surface,renderer){
 if(!renderer.capabilities.isWebGL2 || !renderer.extensions.has('EXT_color_buffer_float'))return null;
 const geometry=surface.geometry.clone().translate(0,-.055,0).rotateX(Math.PI/2);
 const shader={
  uniforms:{...Reflector.ReflectorShader.uniforms,waterTime:{value:0}},
  vertexShader:`
    uniform mat4 textureMatrix;
    varying vec4 reflectionCoord; varying vec3 world;
    void main(){vec4 local=vec4(position,1.);world=(modelMatrix*local).xyz;
      reflectionCoord=textureMatrix*local;gl_Position=projectionMatrix*modelViewMatrix*local;}
  `,
  fragmentShader:`
    uniform float waterTime;
    uniform sampler2D tDiffuse;
    varying vec4 reflectionCoord; varying vec3 world;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float breeze(vec2 p){
      vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    vec2 wave(vec2 p,vec2 k,float speed,float weight){
      float phase=dot(p,k)-waterTime*speed;
      float band=1.-smoothstep(.35,2.20,fwidth(phase));
      return weight*band*normalize(k)*cos(phase);
    }
    void main(){
      vec2 p=world.xz;
      // Long swells modulate the capillary ripples; screen derivatives filter distant waves.
      float wind=breeze(p*.16+vec2(.048,.009)*waterTime);
      vec2 q=p+vec2(1.1*breeze(p*.21+waterTime*.024),.93*breeze(p*.23+18.-waterTime*.028))
                +vec2(.22*sin(.48*p.y+.51*waterTime),.18*sin(.32*p.x-.34*waterTime));
      vec2 slope=wave(q,vec2(2.7,1.8),1.16,.034)+wave(q,vec2(5.9,3.8),1.81,.041)
                +wave(q,vec2(9.7,-5.3),2.54,.022)+wave(q,vec2(23.1,12.8),3.56,.025);
      slope*=mix(.48,1.38,wind);
      vec3 n=normalize(vec3(-slope.x,1.,-slope.y)),v=normalize(cameraPosition-world);
      float f=.04+.91*pow(1.-clamp(dot(n,v),0.,1.),3.8);
      vec2 uv=reflectionCoord.xy/reflectionCoord.w;
      vec2 dx=vec2(dFdx(world.x),dFdx(world.z)),dy=vec2(dFdy(world.x),dFdy(world.z));
      vec2 offset=vec2(dot(slope,normalize(dx+1e-6)),dot(slope,normalize(dy+1e-6)));
      uv=clamp(uv+offset*vec2(.039,.027),.004,.996);
      vec3 reflected=texture2D(tDiffuse,uv).rgb*.60+
        .20*texture2D(tDiffuse,clamp(uv+offset*.018,.002,.998)).rgb+
        .20*texture2D(tDiffuse,clamp(uv-offset*.016,.002,.998)).rgb;
      vec3 body=mix(vec3(.052,.129,.117),vec3(.092,.166,.137),
                    .5+.5*sin(.06*p.x+.09*p.y));
      vec3 h=normalize(normalize(vec3(-.90,.98,.66))+v);
      float sun=.28*pow(max(dot(n,h),0.),110.);
      gl_FragColor=vec4(mix(body,reflected,clamp(.12+.85*f,.12,.90))+vec3(1.,.93,.77)*sun,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
 };
 const frame=new Reflector(geometry,{shader,textureWidth:768,textureHeight:768,multisample:0,clipBias:.0003});
 frame.rotation.x=-Math.PI/2;frame.position.y=.055;frame.visible=false;
 frame.receiveShadow=false;frame.castShadow=false;
 return frame;
}

export function waterBounds(features){
 return features.filter(f=>f.k==='water' && f.g.type==='Polygon').map(f=>{
  const points=f.g.coordinates[0],xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
  return [Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)];
 });
}
export function atShore(p,boxes){
 return p.y<100 && boxes.some(([x,z,u,v])=>p.x>x-170 && p.x<u+170 && p.z>z-170 && p.z<v+170);
}
