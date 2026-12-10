/* Instanced world-space silt, water droplets and hot steel. Streak lengths
   are projected from velocity so a rail spark follows the local tangent. */
(() => {
  'use strict';
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  function create(T,scene,terrain=globalThis.ValleyTerrain){
    const count=175,position=new Float32Array(count*3),velocity=new Float32Array(count*3);
    const age=new Float32Array(count),life=new Float32Array(count),size=new Float32Array(count),kind=new Uint8Array(count),seed=new Float32Array(count);
    const centres=new Float32Array(count*3),sweeps=new Float32Array(count*3),attrs=new Float32Array(count*4);
    const g=new T.InstancedBufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0],3));
    g.setIndex([0,1,2,0,2,3]);
    g.setAttribute('centre',new T.InstancedBufferAttribute(centres,3).setUsage(T.DynamicDrawUsage));
    g.setAttribute('sweep',new T.InstancedBufferAttribute(sweeps,3).setUsage(T.DynamicDrawUsage));
    g.setAttribute('detail',new T.InstancedBufferAttribute(attrs,4).setUsage(T.DynamicDrawUsage));
    const m=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{daylight:{value:1},sun:{value:new T.Vector3(0,1,0)}},
      vertexShader:`attribute vec3 centre,sweep;attribute vec4 detail;
        varying vec2 uvp;varying vec4 info;varying float rim;
        uniform vec3 sun;
        void main(){vec4 eye=viewMatrix*vec4(centre,1.);vec2 d=(viewMatrix*vec4(sweep,0.)).xy;
          float len=length(d);vec2 along=len>.00001?d/len:vec2(0.,1.);
          vec2 across=vec2(-along.y,along.x);
          float span=detail.x;
          if(detail.z<.5){float a=detail.w*18.+detail.y*.55;along=vec2(cos(a),sin(a));across=vec2(-along.y,along.x);len=0.;}
          eye.xy+=along*(span+len)*position.x+across*span*position.y;
          uvp=position.xy*2.;info=detail;rim=max(0.,dot(normalize(centre-cameraPosition),sun));
          gl_Position=projectionMatrix*eye;}`,
      fragmentShader:`varying vec2 uvp;varying vec4 info;varying float rim;uniform float daylight;
        float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.545);}
        float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
        void main(){float r=dot(uvp,uvp);float a=1.-smoothstep(.18,1.,r);vec3 c;
          if(info.z<.5){
            vec2 p=uvp+info.w*29.;float cloud=.65*noise2(p*3.)+.35*noise2(p*6.7);
            a=(1.-smoothstep(.18,1.,r+.39*(cloud-.45)))*(.22+.40*cloud);
            c=mix(vec3(.125,.075,.047),vec3(.64,.44,.26),clamp(daylight*(.44+.42*cloud)+.53*rim,0.,1.));
          }else if(info.z<1.5){c=mix(vec3(.17,.25,.28),vec3(.75,.86,.82),daylight*.60+.25*rim);a*=.67;}
          else if(info.z<2.5){c=mix(vec3(.95,.16,.015),vec3(3.1,1.65,.38),a*info.y);}
          else{c=info.z<3.5?vec3(.81,.90,.95):info.z<4.5?vec3(.89,.51,.23):vec3(.51,.81,.72);c*=.8+.38*daylight;}
          a*=info.y;if(a<.008)discard;gl_FragColor=vec4(c,a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`});
    const cloud=new T.Mesh(g,m);cloud.frustumCulled=false;cloud.name='Trail dust, rail sparks and gear change';cloud.renderOrder=6;scene.add(cloud);
    let next=0,budget=0,rng=0xb13f6,previous=false;
    const last=new T.Vector3();
    const rand=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296);
    function put(type,x,y,z,vx,vy,vz,r,lifetime){
      const i=next,k=i*3;next=(next+1)%count;
      position[k]=x;position[k+1]=y;position[k+2]=z;velocity[k]=vx;velocity[k+1]=vy;velocity[k+2]=vz;
      kind[i]=type;age[i]=0;life[i]=lifetime;size[i]=r;seed[i]=rand();
    }
    function burst(s,gear){
      const p=s.position,v=s.velocity,type=gear==='ski'?3:gear==='bike'?4:5;
      for(let j=0;j<24;j++){
        const a=(j+rand()*.6)*Math.PI*2/24,b=.22+rand()*.26,c=Math.cos(a),t=Math.sin(a);
        put(type,p.x+b*c,p.y+.19+rand()*.63,p.z+b*t,.32*v.x+1.5*c,.12*v.y+1+rand(),.32*v.z+1.5*t,.016+rand()*.021,.20+rand()*.24);
      }
    }
    function emit(s,water){
      const p=s.position,v=s.velocity,backX=-Math.sin(s.heading),backZ=Math.cos(s.heading),k=rand(),skate=s.gear==='skate',trail=skate?.19:.66,side=rand()-.5;
      const scatter=side*(skate?3.1:water?4.1:2.2),drag=skate?.25:.14,width=skate?.14:.06;
      const x=p.x+trail*backX+side*width*backZ,y=p.y+(skate?.044:.088),z=p.z+trail*backZ-side*width*backX;
      const vx=drag*v.x+backX*(.5+2*k)+backZ*scatter,vz=drag*v.z+backZ*(.5+2*k)-backX*scatter;
      put(skate?2:water?1:0,x,y,z,vx,(water?2.8:skate?1.6:1.1)*rand()+.32,vz,skate?.008+.012*k:water?.016+.034*k:.17+.32*k,skate?.13+rand()*.25:water?.24+rand()*.37:.48+rand()*.42);
    }
    function reset(){life.fill(0);next=0;budget=0;previous=false;cloud.visible=false;g.instanceCount=0}
    function update(s,dt,_model,_camera,_renderHeight,sky){
      dt=clamp(dt,0,.15);
      if(previous&&last.distanceToSquared(s.position)>225)reset();
      previous=true;last.copy(s.position);
      const bike=s.gear==='bike'&&s.grounded,grind=s.gear==='skate'&&s.grinding;
      const water=bike&&terrain?.park?.isFord?.(s.position.x,s.position.z);
      const rolling=bike&&(water||s.surface==='dirt'||s.surface==='rock');
      if(rolling||grind){
        const rate=grind?36+s.speed*2.4:water?55+s.speed*3:8+s.speed*1.8+39*Math.abs(s.lean||0)+35*(s.speedCheck||0);
        budget+=Math.min(24,dt*rate*clamp(s.speed*.23,0,1));
        while(budget>=1){emit(s,water);budget--}
      }else budget=0;
      if(sky){m.uniforms.daylight.value=sky.id==='aurora'?.16:sky.id==='overcast'?.58:.95;m.uniforms.sun.value.copy(sky.sunDirection);}
      let active=0;
      for(let i=0;i<count;i++){
        if(!life[i])continue;const t=(age[i]+=dt)/life[i];if(t>=1){life[i]=0;continue}
        const k=i*3,j=active*3,b=active*4,type=kind[i];
        const drag=Math.exp(-(type===0?1.8:type===1?1.1:.55)*dt);
        velocity[k]*=drag;velocity[k+2]*=drag;velocity[k+1]+=(type===0?-.5:type<=2?-7.8:-2)*dt;
        for(let n=0;n<3;n++){
          position[k+n]+=velocity[k+n]*dt;centres[j+n]=position[k+n];
          sweeps[j+n]=velocity[k+n]*(type===2?.045:type===1?.014:type>=3?.034:0);
        }
        attrs[b]=size[i]*(type===0?1+.94*t:1);attrs[b+1]=(1-t)*(type===0?.71:1);attrs[b+2]=type;attrs[b+3]=seed[i];active++;
      }
      cloud.visible=active>0;g.instanceCount=active;
      if(active)g.attributes.centre.needsUpdate=g.attributes.sweep.needsUpdate=g.attributes.detail.needsUpdate=true;
    }
    reset();return {update,burst,reset};
  }
  globalThis.ValleyGearFX={create};
})();
