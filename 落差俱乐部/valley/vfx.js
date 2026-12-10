// Powder leaves the ski in world space. All airborne grains and mist share one translucent draw.
(() => {
  'use strict';
  const clamp=(value,lo,hi)=>Math.max(lo,Math.min(hi,value));
  function powderAtlas(T){
    const size=64,tiles=4,width=size*tiles,bytes=new Uint8Array(width*size*4);
    function hash(x,y){
      let h=Math.imul(x,374761393)+Math.imul(y,668265263);
      h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;
    }
    function noise(x,y){
      const i=Math.floor(x),j=Math.floor(y);let u=x-i,v=y-j;
      u=u*u*(3-2*u);v=v*v*(3-2*v);
      const a=hash(i,j)*(1-u)+hash(i+1,j)*u,b=hash(i,j+1)*(1-u)+hash(i+1,j+1)*u;
      return a+(b-a)*v;
    }
    for(let tile=0;tile<tiles;tile++)for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const u=(x+.5)/size*2-1,v=(y+.5)/size*2-1,ox=tile*17+35;
      const wx=u+.28*(noise(ox+u*2.7,v*2.7)-.5),wy=v+.31*(noise(ox+v*2.4,9+u*2.4)-.5);
      const thick=1-(wx*wx+wy*wy)*1.72;
      const curl=.56*noise(ox+wx*3.6,wy*3.6)+.30*noise(ox+8+wx*8,wy*8)+.14*noise(ox+wx*19,wy*19);
      const edge=clamp(thick*.89+(curl-.51)*1.8,0,1);
      const i=(y*width+tile*size+x)*4;
      bytes[i]=255*curl;bytes[i+1]=255*edge;bytes[i+2]=0;
      bytes[i+3]=255*edge*edge*(.67+.33*curl);
    }
    const tex=new T.DataTexture(bytes,width,size,T.RGBAFormat);tex.magFilter=T.LinearFilter;
    tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;
    return tex;
  }

  function create(T,scene){
    const capacity=256,center=new Float32Array(capacity*3),shape=new Float32Array(capacity*4);
    const positions=new Float32Array(capacity*3),velocities=new Float32Array(capacity*3);
    const ages=new Float32Array(capacity),lives=new Float32Array(capacity),radii=new Float32Array(capacity);
    const growth=new Float32Array(capacity),alpha=new Float32Array(capacity),angles=new Float32Array(capacity);
    const roll=new Float32Array(capacity),tiles=new Uint8Array(capacity);
    const geometry=new T.InstancedBufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0],3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));
    geometry.setIndex([0,1,2,0,2,3]);
    geometry.setAttribute('puffCenter',new T.InstancedBufferAttribute(center,3).setUsage(T.DynamicDrawUsage));
    geometry.setAttribute('puffShape',new T.InstancedBufferAttribute(shape,4).setUsage(T.DynamicDrawUsage));
    const U=value=>({value});
    const uniforms={map:U(powderAtlas(T)),sunDir:U(new T.Vector3()),sunTint:U(new T.Color()),sky:U(new T.Color()),strength:U(1)};
    const material=new T.ShaderMaterial({
      uniforms,transparent:true,depthWrite:false,depthTest:true,
      vertexShader:`attribute vec3 puffCenter;attribute vec4 puffShape;
        varying vec2 stamp,disc;varying float opacity,through;varying vec3 direct;
        uniform vec3 sunDir;
        void main(){
          vec4 eye=viewMatrix*vec4(puffCenter,1.);
          float c=cos(puffShape.z),s=sin(puffShape.z);
          mat2 turn=mat2(c,s,-s,c);
          eye.xy+=turn*position.xy*puffShape.x;
          opacity=puffShape.y*smoothstep(.32,1.15,-eye.z);
          vec3 toSun=mat3(viewMatrix)*sunDir;
          through=max(0.,dot(normalize(puffCenter-cameraPosition),sunDir));
          direct=vec3(dot(toSun.xy,turn[0]),dot(toSun.xy,turn[1]),toSun.z);
          disc=uv*2.-1.;stamp=vec2((puffShape.w+uv.x)*.25,uv.y);gl_Position=projectionMatrix*eye;
        }`,
      fragmentShader:`varying vec2 stamp,disc;varying float opacity,through;varying vec3 direct;
        uniform sampler2D map;uniform vec3 sunTint,sky;uniform float strength;
        void main(){
          vec4 density=texture2D(map,stamp);
          float a=density.a*opacity;if(a<.009)discard;
          vec3 face=normalize(vec3(disc,sqrt(max(.10,1.-dot(disc,disc)))));
          float shaft=through*through*through;float rim=1.-density.g;
          float light=.16+.34*max(0.,dot(face,direct))+.86*shaft*(.38+.8*rim);
          vec3 rgb=sky*(.72+.35*density.r)+sunTint*strength*light;
          gl_FragColor=vec4(rgb,a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    const cloud=new T.Mesh(geometry,material);cloud.frustumCulled=false;cloud.renderOrder=5;cloud.name='板尾扬雪';scene.add(cloud);
    const back=new T.Vector3(),side=new T.Vector3(),up=new T.Vector3(),previous=new T.Vector3();
    let next=0,budget=0,lastLand=-1,hasPrevious=false,weather='',rng=0x8e7bc8e;
    const random=()=>((rng=(Math.imul(1664525,rng)+1013904223)>>>0)/4294967296);
    function reset(){lives.fill(0);geometry.instanceCount=0;cloud.visible=false;budget=0;lastLand=-1;hasPrevious=false;next=0;}
    function emit(s,fall,sideSign,slip,powder,blend){
      const i=next,k=i*3;next=(next+1)%capacity;
      const mist=random()<(fall?.72:.44),scatter=random(),foot=s.position,vel=s.velocity;
      const trail=(fall?.22+random()*.76:.58+random()*.26),width=(.11+random()*(fall?.63:.10))*sideSign;
      const ejection=(fall?fall*(1+random()*4.8):(.35+slip*3.9+Math.abs(s.lean)*1.6)*(.5+scatter))*sideSign;
      const loft=fall?fall*(.8+random()*4.2):.55+random()*(.55+1.85*slip+1.1*Math.abs(s.lean));
      const inherited=fall?.08:.22+.19*random(),wake=fall?.15+random()*1.2:.3+scatter*1.2;
      for(let j=0;j<3;j++){
        const axis=j===0?'x':j===1?'y':'z';
        positions[k+j]=foot[axis]+(previous[axis]-foot[axis])*blend+
          back[axis]*trail+side[axis]*width+up[axis]*.08;
        velocities[k+j]=vel[axis]*inherited+side[axis]*ejection+up[axis]*loft+back[axis]*wake;
      }
      ages[i]=0;lives[i]=(mist?.52+random()*.46:.24+random()*.23)*(fall?1.22:1)*(powder?1.10:1);
      radii[i]=(mist?.15+random()*.20:.033+random()*.050)*(fall?1.23:1);
      growth[i]=mist?(.65+.70*random())*(fall?1.7:1):.10+random()*.12;
      alpha[i]=(mist?.49:.84)*(.71+.35*random());angles[i]=random()*Math.PI*2;
      roll[i]=(random()-.5)*2.6;tiles[i]=Math.floor(random()*4);
    }
    function update(s,dt,model,camera,_renderHeight,sky){
      const p=s.position;
      if(hasPrevious&&previous.distanceToSquared(p)>225)reset();
      if(!hasPrevious)previous.copy(p);
      const elapsed=clamp(dt,0,.15),onSnow=s.surface==='groomed'||s.surface==='powder',powder=s.surface==='powder';
      if(model?.root){
        back.set(0,0,1).applyQuaternion(model.root.quaternion);side.set(1,0,0).applyQuaternion(model.root.quaternion);
        up.set(0,1,0).applyQuaternion(model.root.quaternion);
      }else{
        up.copy(s.normal).normalize();back.set(-Math.sin(s.heading),0,Math.cos(s.heading)).projectOnPlane(up).normalize();side.crossVectors(up,back);
      }
      const speed=s.speed,slip=clamp(s.speedCheck,0,1),edge=Math.max(Math.abs(s.lean),Math.abs(s.edge)*.46);
      if(s.grounded&&onSnow){
        if(lastLand>=0&&s.landingCount>lastLand){
          const energy=clamp((s.lastNormalImpact*.082+s.lastAirtime*.12-.12),0,1.35);
          if(energy>.08)for(let j=0,n=Math.round(9+55*energy);j<n;j++)emit(s,energy,j%2?1:-1,slip,powder,0);
        }
        const rate=(2+48*edge+105*slip)*(powder?1.28:1)*clamp((speed-1.8)/13,0,1.3);
        budget=Math.min(28,budget+elapsed*rate);
        while(budget>=1){
          const outside=(slip>.35?Math.sign(s.brakeSide):Math.sign(s.lean||s.edge))||1;
          emit(s,0,random()<.80?-outside:outside,slip,powder,random());budget--;
        }
      }else budget=0;
      lastLand=s.landingCount;previous.copy(p);hasPrevious=true;
      if(sky){
        uniforms.sunDir.value.copy(sky.sunDirection);uniforms.sunTint.value.copy(sky.sunColor);
        uniforms.strength.value=sky.sunStrength*.36;
        if(weather!==sky.id){weather=sky.id;uniforms.sky.value.set(weather==='sunset'?0xb5c2d4:weather==='aurora'?0x526385:0xccd8e4);}
      }
      const drag=Math.exp(-2.0*elapsed);
      let n=0;
      for(let i=0;i<capacity;i++){
        if(!lives[i])continue;
        const age=ages[i]+=elapsed,t=age/lives[i];if(t>=1){lives[i]=0;continue;}
        const k=i*3,dk=n*3,ds=n*4;
        velocities[k]=velocities[k]*drag+.37*(1-drag);velocities[k+2]*=drag;
        velocities[k+1]=velocities[k+1]*drag-(radii[i]<.11?6.4:1.65)*elapsed;
        for(let j=0;j<3;j++){positions[k+j]+=velocities[k+j]*elapsed;center[dk+j]=positions[k+j];}
        shape[ds]=radii[i]+t*growth[i];shape[ds+1]=alpha[i]*clamp(age*26+.17,0,1)*(1-t)*(1-t*.52);
        shape[ds+2]=angles[i]+age*roll[i];shape[ds+3]=tiles[i];n++;
      }
      cloud.visible=n>0;geometry.instanceCount=n;
      if(n){geometry.attributes.puffCenter.needsUpdate=true;geometry.attributes.puffShape.needsUpdate=true;}
    }
    reset();return {update,reset};
  }
  globalThis.ValleyVFX={create};
})();
