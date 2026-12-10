/* Instanced world-space silt, water droplets and hot steel. Streak lengths
   are projected from velocity so a rail spark follows the local tangent. */
(() => {
  'use strict';
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  const dust=0,waterDrop=1,spark=2,ice=3,brass=4,steel=5,stone=6,powder=7,loam=8;
  function create(T,scene,terrain=globalThis.ValleyTerrain){
    const count=288,position=new Float32Array(count*3),velocity=new Float32Array(count*3);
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
          if(detail.z<.5||detail.z>5.5){float a=detail.w*18.+detail.y*(detail.z<6.5?2.3:.52);along=vec2(cos(a),sin(a));across=vec2(-along.y,along.x);len=0.;}
          eye.xy+=along*(span+min(len,.58))*position.x+across*span*position.y;
          uvp=position.xy*2.;info=detail;rim=max(0.,dot(normalize(centre-cameraPosition),sun));
          info.y*=smoothstep(.18,.76,-eye.z);
          gl_Position=projectionMatrix*eye;}`,
      fragmentShader:`varying vec2 uvp;varying vec4 info;varying float rim;uniform float daylight;
        float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.545);}
        float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
        void main(){float r=dot(uvp,uvp);float a=1.-smoothstep(.18,1.,r);vec3 c;
          if(info.z<.5||info.z>6.5){
            vec2 p=uvp+info.w*29.;float cloud=.65*noise2(p*3.)+.35*noise2(p*6.7);
            float density=clamp(1.-r+.65*(cloud-.49),0.,1.);
            a=density*density*(.52+.46*cloud);
            float light=clamp(daylight*(.32+.63*cloud)+.72*rim*(1.-density),0.,1.);
            if(info.z>6.5&&info.z<7.5)c=mix(vec3(.23,.32,.40),vec3(1.24,1.19,1.06),light);
            else if(info.z>7.5)c=mix(vec3(.072,.048,.032),vec3(.32,.23,.14),light);
            else c=mix(vec3(.18,.12,.076),vec3(.79,.58,.36),light);
          }else if(info.z<1.5){c=mix(vec3(.17,.25,.28),vec3(.75,.86,.82),daylight*.60+.25*rim);a*=.67;}
          else if(info.z<2.5){c=mix(vec3(.95,.16,.015),vec3(3.1,1.65,.38),a*info.y);}
          else if(info.z<5.5){float shard=abs(uvp.x*.72)+abs(uvp.y)*1.4;
            a=1.-smoothstep(.72,1.,shard);
            c=info.z<3.5?vec3(.84,1.46,1.83):info.z<4.5?vec3(1.69,.75,.27):vec3(.63,1.51,1.23);
            c*=.73+.62*daylight+.55*(1.-shard);}
          else {float edge=max(abs(uvp.x)*.89+abs(uvp.y)*.55,abs(uvp.y)*1.35);
            a=1.-smoothstep(.83,1.,edge);float face=.08+.30*step(.18,uvp.y-.52*uvp.x);
            c=mix(vec3(.12,.087,.063),vec3(.52,.41,.28),face+info.w*.33)*(.55+daylight*.61);}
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
      const p=s.position,v=s.velocity,type=(gear==='ski'||gear==='snowboard')?ice:gear==='bike'?brass:steel;
      for(let j=0;j<54;j++){
        const a=(j+rand()*.72)*Math.PI*2/54,c=Math.cos(a),t=Math.sin(a),radius=.38+.28*rand();
        const launch=2.1+3.4*rand();
        put(type,p.x+radius*c,p.y+.38+.24*t+.50*rand(),p.z+radius*t,
          .77*v.x+launch*c,.76*v.y+.30+2.25*rand(),.77*v.z+launch*t,.034+.069*rand(),.19+.26*rand());
      }
    }
    function crash(s,power){
      const p=s.position,v=s.velocity,force=clamp(power,0,1),snow=s.surface==='groomed'||s.surface==='powder';
      const n=Math.round(42+40*force);
      for(let j=0;j<n;j++){
        const a=(j+rand())*2*Math.PI/n,rad=.21+rand()*.8,c=Math.cos(a),t=Math.sin(a);
        const debris=rand()<.18,launch=(1.2+3.5*force)*(.45+rand());
        const type=snow?(debris?ice:powder):debris?stone:rand()<.43?loam:dust;
        const scale=debris?.023+.045*rand():(.39+.68*rand())*(.82+.43*force);
        put(type,p.x+rad*c,p.y+.14+.18*rand(),p.z+rad*t,v.x*.20+c*launch,
          .72+(debris?4.9:2.7)*rand(),v.z*.20+t*launch,scale,debris?.34+.51*rand():.54+.57*rand());
      }
    }
    function tap(s,power){
      const p=s.railHitPoint||s.position,v=s.velocity,amount=6+Math.round(7*clamp(power,0,1));
      for(let j=0;j<amount;j++)put(spark,p.x,p.y+(s.railHitPoint?0:.10),p.z,.23*v.x+(rand()-.5)*3.4,
        .5+2.6*rand(),.23*v.z+(rand()-.5)*3.4,.012+.015*rand(),.11+.18*rand());
    }
    function emit(s,water){
      const p=s.position,v=s.velocity,backX=-Math.sin(s.heading),backZ=Math.cos(s.heading),k=rand(),skate=s.gear==='skate',trail=skate?.19:.66,side=rand()-.5;
      const lean=clamp(s.lean||0,-1,1),scatter=side*(skate?3.1:water?4.1:2.2)-(skate?0:lean*(2.4+4*k));
      const drag=skate?.25:.14,width=skate?.14:.06;
      const x=p.x+trail*backX+side*width*backZ,y=p.y+(skate?.044:.088),z=p.z+trail*backZ-side*width*backX;
      const vx=drag*v.x+backX*(.5+2*k)+backZ*scatter,vz=drag*v.z+backZ*(.5+2*k)-backX*scatter;
      if(skate||water){
        put(skate?spark:waterDrop,x,y,z,vx,(water?2.8:1.6)*rand()+.32,vz,skate?.008+.012*k:.016+.034*k,skate?.13+rand()*.25:.24+rand()*.37);
      }else{
        const debris=rand()<.09+.10*Math.abs(lean);
        if(debris)put(stone,x,y,z,vx+backX*1.4,1.2+2.8*rand(),vz+backZ*1.4,.026+.056*rand(),.48+.38*rand());
        else {
          const low=rand()<.41;
          put(low?loam:dust,x,y,z,vx,low?.30+.58*rand():.56+1.2*rand(),vz,
            low?.20+.27*k:.35+.48*k,low?.42+.31*rand():.59+.40*rand());
        }
      }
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
      if(sky){m.uniforms.daylight.value=sky.daylight??(sky.id==='aurora'?.16:sky.id==='overcast'?.58:.95);m.uniforms.sun.value.copy(sky.sunDirection);}
      let active=0;
      for(let i=0;i<count;i++){
        if(!life[i])continue;const t=(age[i]+=dt)/life[i];if(t>=1){life[i]=0;continue}
        const k=i*3,j=active*3,b=active*4,type=kind[i];
        const mist=type===dust||type===powder||type===loam;
        const drag=Math.exp(-(mist?2.3:type===waterDrop?1.1:.55)*dt);
        velocity[k]*=drag;velocity[k+2]*=drag;velocity[k+1]+=(mist?-.52:type===stone?-9.81:type<=spark?-7.8:-2.7)*dt;
        for(let n=0;n<3;n++){
          position[k+n]+=velocity[k+n]*dt;centres[j+n]=position[k+n];
          sweeps[j+n]=velocity[k+n]*(type===spark?.045:type===waterDrop?.014:type>=ice&&type<=steel?.042:0);
        }
        if(type===stone&&velocity[k+1]<0&&terrain&&position[k+1]<terrain.getHeight(position[k],position[k+2])+.018){life[i]=0;continue}
        attrs[b]=size[i]*(mist?1+1.42*t:1);attrs[b+1]=(1-t)*(mist?.84:1);attrs[b+2]=type;attrs[b+3]=seed[i];active++;
      }
      cloud.visible=active>0;g.instanceCount=active;
      if(active)g.attributes.centre.needsUpdate=g.attributes.sweep.needsUpdate=g.attributes.detail.needsUpdate=true;
    }
    reset();return {update,burst,crash,tap,reset};
  }
  globalThis.ValleyGearFX={create};
})();
