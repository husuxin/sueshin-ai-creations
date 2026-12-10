// Seeded flakes drift in world space and wrap outside the local volume.
(() => {
  'use strict';
  function create(T,scene){
    const count=2200,p=new Float32Array(count*3),variation=new Float32Array(count);
    let seed=54821;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    for(let i=0;i<count;i++){p[i*3]=rand();p[i*3+1]=rand();p[i*3+2]=rand();variation[i]=rand();}
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(p,3));geo.setAttribute('variation',new T.BufferAttribute(variation,1));
    const material=new T.ShaderMaterial({transparent:true,depthWrite:false,
      uniforms:{anchor:{value:new T.Vector3()},seconds:{value:0},pixelFocal:{value:680},drift:{value:0},wind:{value:.4},night:{value:0}},
      vertexShader:`uniform vec3 anchor;uniform float seconds,pixelFocal,drift,wind,night;attribute float variation;varying float alpha,seed;
        void main(){seed=variation;
          // Reserve a quarter of the points for a denser near field without adding a draw call.
          vec3 box=mix(vec3(34.,22.,34.),vec3(14.,10.,14.),step(.75,fract(variation*13.7)));
          vec3 world=position*box+vec3(drift*(.65+.47*variation),-seconds*(.72+.84*variation),drift*.27)
            +vec3(.32*sin(position.z*31.+seconds*.7),0.,.26*sin(position.x*27.+seconds*.49));
          vec3 delta=mod(world-anchor+box*.5,box)-box*.5;
          vec4 eye=viewMatrix*vec4(anchor+delta,1.);gl_Position=projectionMatrix*eye;
          float dist=length(delta);float diameter=(.015+.032*variation)*pixelFocal/max(.4,-eye.z);
          gl_PointSize=clamp(diameter*(1.+wind*.2),1.,12.);
          float rangeFade=1.-smoothstep(.31,.50,max(max(abs(delta.x)/box.x,abs(delta.z)/box.z),abs(delta.y)/box.y));
          alpha=(.39+.46*variation)*smoothstep(.45,1.70,dist)*rangeFade*smoothstep(.2,.9,diameter);
          alpha*=mix(1.,.46+.49*(1.-smoothstep(2.,12.,dist)),night);
        }`,
      fragmentShader:`varying float alpha,seed;uniform float wind;void main(){
        vec2 p=gl_PointCoord-.5;p.x=(p.x+(.20+.52*wind)*p.y)*(1.12+.24*seed+.51*wind);
        float shape=1.-smoothstep(.13,.50,length(p));
        gl_FragColor=vec4(.81,.88,.96,alpha*shape);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
    const snow=new T.Points(geo,material);snow.name='Local snowfall';snow.frustumCulled=false;snow.renderOrder=4;snow.visible=false;scene.add(snow);
    let air;
    return {setAtmosphere(info){
      air=info;const fall=info.precipitation??(info.id==='overcast'?1:0);
      snow.visible=fall>0;geo.setDrawRange(0,Math.round(count*fall*(.25+.75*fall)));
      material.uniforms.wind.value=info.windStrength??.42;material.uniforms.night.value=info.night??0;
    },lens(camera,height){material.uniforms.pixelFocal.value=height/(2*Math.tan(camera.fov*Math.PI/360))},update(dt,camera,height){
      material.uniforms.anchor.value.copy(camera.position);
      if(!snow.visible)return;
      const step=Math.min(.15,dt),u=material.uniforms;
      u.seconds.value+=step;u.drift.value+=step*(.34+u.wind.value**2*4.7)*(1+.13*Math.sin(u.seconds.value*.72));
      u.night.value=air.night??0;
      material.uniforms.pixelFocal.value=height/(2*Math.tan(camera.fov*Math.PI/360));
    }};
  }
  globalThis.ValleyFlurries={create};
})();
