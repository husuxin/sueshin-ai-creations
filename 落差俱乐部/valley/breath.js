// Condensation is emitted in world space, so the skier rides out of each exhale.
(() => {
  'use strict';
  function create(T,scene){
    const count=36,position=new Float32Array(3*count),motion=new Float32Array(3*count);
    const ages=new Float32Array(count),lifespan=new Float32Array(count),sizes=new Float32Array(count),seeds=new Float32Array(count);
    const opacities=new Float32Array(count),diameters=new Float32Array(count);
    let rng=389920,clock=0,next=0,interval=0,air;
    const random=()=>((rng=Math.imul(1664525,rng)+1013904223>>>0)/4294967296);
    const g=new T.BufferGeometry(),dynamic=(name,array,n)=>g.setAttribute(name,new T.BufferAttribute(array,n).setUsage(T.DynamicDrawUsage));
    dynamic('position',position,3);dynamic('opacity',opacities,1);dynamic('diameter',diameters,1);
    for(let i=0;i<count;i++)seeds[i]=random()*6.283;
    g.setAttribute('seed',new T.BufferAttribute(seeds,1));
    const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:true,
      uniforms:{pixelFocal:{value:650},tint:{value:new T.Color()}},
      vertexShader:`attribute float opacity,diameter,seed;uniform float pixelFocal;varying float alpha,offset;
        void main(){vec4 eye=modelViewMatrix*vec4(position,1.);alpha=opacity;offset=seed;
          gl_Position=projectionMatrix*eye;gl_PointSize=clamp(diameter*pixelFocal/max(.2,-eye.z),1.,96.);}`,
      fragmentShader:`varying float alpha,offset;uniform vec3 tint;
        void main(){vec2 p=gl_PointCoord*2.-1.;p.x*=1.08;
          p+=.105*vec2(sin(4.2*p.y+offset),sin(5.4*p.x-offset));
          float edge=max(0.,1.-dot(p,p));float tuft=.68+.18*sin(p.x*6.+offset)*cos(p.y*5.-offset);
          gl_FragColor=vec4(tint,alpha*edge*edge*tuft);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    const cloud=new T.Points(g,mat);cloud.frustumCulled=false;cloud.renderOrder=6;scene.add(cloud);
    const mouth=new T.Vector3(),forward=new T.Vector3(),q=new T.Quaternion();
    function reset(){lifespan.fill(0);opacities.fill(0);g.attributes.opacity.needsUpdate=true;clock=.035;interval=0;next=0;cloud.visible=false;}
    const dayMist=new T.Color(0xd7eafa),goldMist=new T.Color(0xffe7d3),moonMist=new T.Color(0x9cbed6);
    function setAtmosphere(info){air=info;}
    function update(s,dt,model,camera,renderHeight){
      dt=Math.min(.12,dt);if(!dt)return;
      const night=air?.night??0,wind=air?.windStrength??.23;
      mat.uniforms.tint.value.lerpColors(dayMist,goldMist,air?.warmth??0).lerp(moonMist,night);
      const v=s.velocity,effort=Math.min(1,s.speed/26+Math.abs(s.lean)*.28);
      clock+=dt*(.44+effort*.24);const phase=clock%1;
      const envelope=phase<.34?Math.sin(Math.PI*phase/.34):0;
      interval+=dt;
      if(envelope>.15&&interval>=.043){
        interval=0;model.mouthAnchor.getWorldPosition(mouth);model.mouthAnchor.getWorldQuaternion(q);
        forward.set(0,-.12,-1).applyQuaternion(q);
        const i=next,k=i*3;next=(next+1)%count;
        position[k]=mouth.x+forward.x*.09;position[k+1]=mouth.y+forward.y*.09;position[k+2]=mouth.z+forward.z*.09;
        motion[k]=v.x*.84+forward.x*1.16+.25;motion[k+1]=v.y*.77+forward.y+.15;motion[k+2]=v.z*.84+forward.z*1.16;
        ages[i]=0;lifespan[i]=.42+.22*random();sizes[i]=.07+.036*random();
      }
      let active=false;const drag=Math.exp(-dt*4.9);
      for(let i=0;i<count;i++){
        if(!lifespan[i])continue;
        const k=i*3,t=(ages[i]+=dt)/lifespan[i];
        if(t>=1){lifespan[i]=0;opacities[i]=0;continue}
        active=true;
        motion[k]=motion[k]*drag+(1-drag)*(.26+1.65*wind);motion[k+1]=motion[k+1]*drag+(1-drag)*.30;motion[k+2]*=drag;
        position[k]+=motion[k]*dt;position[k+1]+=motion[k+1]*dt;position[k+2]+=motion[k+2]*dt;
        diameters[i]=sizes[i]+.33*t;opacities[i]=(.47+.18*effort)*(1-t)*(1-t)*Math.min(1,t*12)*(1-.30*night);
      }
      cloud.visible=active;
      if(active){for(const key of ['position','opacity','diameter'])g.attributes[key].needsUpdate=true;
        mat.uniforms.pixelFocal.value=renderHeight/(2*Math.tan(camera.fov*Math.PI/360));}
    }
    reset();return {update,reset,setAtmosphere};
  }
  globalThis.ValleyBreath={create};
})();
