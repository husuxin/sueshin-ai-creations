// Seeded flakes drift in world space and wrap outside the local volume.
(() => {
  'use strict';
  function create(T,scene){
    const count=760,p=new Float32Array(count*3),variation=new Float32Array(count);
    let seed=54821;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    for(let i=0;i<count;i++){p[i*3]=rand();p[i*3+1]=rand();p[i*3+2]=rand();variation[i]=rand();}
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(p,3));geo.setAttribute('variation',new T.BufferAttribute(variation,1));
    const material=new T.ShaderMaterial({transparent:true,depthWrite:false,
      uniforms:{seconds:{value:0},pixelFocal:{value:680}},
      vertexShader:`uniform float seconds,pixelFocal;attribute float variation;varying float alpha,seed;
        void main(){seed=variation;vec3 box=vec3(36.,22.,36.);
          vec3 world=position*box+seconds*vec3(.61+.54*variation,-.54-.81*variation,.19)
            +vec3(.29*sin(position.z*31.+seconds*.7),0.,.20*sin(position.x*27.+seconds*.49));
          vec3 delta=mod(world-cameraPosition+box*.5,box)-box*.5;
          vec4 eye=viewMatrix*vec4(cameraPosition+delta,1.);gl_Position=projectionMatrix*eye;
          float dist=length(delta);float diameter=(.013+.025*variation)*pixelFocal/max(.4,-eye.z);
          gl_PointSize=clamp(diameter,1.,8.);
          alpha=(.31+.42*variation)*smoothstep(.70,2.8,dist)*(1.-smoothstep(9.,18.,dist))*smoothstep(.2,.9,diameter);
        }`,
      fragmentShader:`varying float alpha,seed;void main(){
        vec2 p=gl_PointCoord-.5;p.x=(p.x+.20*p.y)*(1.12+.24*seed);
        float shape=1.-smoothstep(.13,.50,length(p));
        gl_FragColor=vec4(.81,.88,.96,alpha*shape);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
    const snow=new T.Points(geo,material);snow.frustumCulled=false;snow.renderOrder=4;snow.visible=false;scene.add(snow);
    return {setAtmosphere(info){snow.visible=info.id==='overcast'},update(dt,camera,height){
      if(!snow.visible)return;
      material.uniforms.seconds.value+=Math.min(.15,dt);
      material.uniforms.pixelFocal.value=height/(2*Math.tan(camera.fov*Math.PI/360));
    }};
  }
  globalThis.ValleyFlurries={create};
})();
