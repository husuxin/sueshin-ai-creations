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

  // Each short-lived fan is a curved sheet in the plane of the loaded ski. Its
  // sharp, scalloped crest remains visible between the suspended ice grains.
  function edgeSheets(T,scene,atlas){
    const count=32,rows=3,cols=9,vertex=[],index=[];
    for(let y=0;y<=rows;y++)for(let x=0;x<=cols;x++){
      vertex.push(x/cols,y/rows,0);
      if(x&&y){const d=y*(cols+1)+x,b=d-cols-1;index.push(b-1,b,d,b-1,d,d-1)}
    }
    const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertex,3));g.setIndex(index);
    const origin=new Float32Array(count*3),side=new Float32Array(count*3),tail=new Float32Array(count*3);
    const up=new Float32Array(count*3),values=new Float32Array(count*4);
    for(const [id,arr,n] of [['origin',origin,3],['lateral',side,3],['trail',tail,3],['slopeUp',up,3],['pulse',values,4]])
      g.setAttribute(id,new T.InstancedBufferAttribute(arr,n).setUsage(T.DynamicDrawUsage));
    const life=new Float32Array(count),age=new Float32Array(count);
    const m=new T.ShaderMaterial({side:T.DoubleSide,forceSinglePass:true,transparent:true,depthWrite:false,uniforms:{day:{value:1},tint:{value:new T.Color(0xffffff)},grainMap:{value:atlas}},
      vertexShader:`attribute vec3 origin,lateral,trail,slopeUp;attribute vec4 pulse;varying vec2 cut;varying float fade,seed;
        void main(){
          float u=position.x,h=position.y,t=pulse.x;seed=pulse.w;cut=position.xy;
          float arc=pow(max(0.,sin(3.14159*u)),.73);
          float scallop=.91+.09*sin(19.*u+19.*seed)+.037*sin(43.*u+7.*seed);
          float spread=pulse.y*(.12+.87*t)*(.48+.60*u);
          float crown=pulse.z*arc*scallop*(.30+1.21*t-.92*t*t);
          vec3 p=origin+trail*((u-.42)*(.76+.57*t)+.72*t)+lateral*(spread+h*.22*pulse.y+h*h*.11)
            +slopeUp*(.025+crown*h-.045*t);
          fade=clamp(t*12.+.08,0.,1.)*(1.-smoothstep(.36,1.,t));
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        }`,fragmentShader:`uniform float day;uniform vec3 tint;uniform sampler2D grainMap;varying vec2 cut;varying float fade,seed;
        void main(){
          float crest=smoothstep(.72,.99,cut.y),grains=.66+.34*sin(cut.x*141.+seed*6.+cut.y*8.);
          vec2 plume=vec2((floor(seed*3.99)+cut.x)*.25,.18+.64*cut.y);
          float filaments=smoothstep(.30,.66,texture2D(grainMap,plume).r);
          float a=fade*(.09+.40*crest)*smoothstep(0.,.14,cut.x)*(1.-smoothstep(.85,1.,cut.x));
          a*=smoothstep(0.,.14,cut.y)*mix(.15,grains,filaments);
          if(a<.009)discard;
          vec3 c=(mix(vec3(.49,.68,.80),vec3(.92,.98,1.),cut.y)+tint*.18)*(.13+day);
          gl_FragColor=vec4(c,a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`});
    const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=4;mesh.name='板刃扇形雪浪';scene.add(mesh);
    let next=0,clock=0;
    function reset(){life.fill(0);mesh.visible=false;g.instanceCount=0;clock=0;next=0}
    function update(s,dt,edge,slip,canShed,back,across,normal,random,sky){
      const load=Math.min(1.6,slip*.85+edge),speed=clamp((s.speed-3)/17,0,1.3);
      if(canShed&&load>.17&&speed>.1){
        clock+=dt;
        if(clock>.046){
          clock%=.046;const i=next,k=3*i,j=4*i;next=(next+1)%count;
          const outside=-(Math.sign(slip>.35?s.brakeSide:s.lean||s.edge)||1);
          const p=s.position;origin[k]=p.x+back.x*.55+across.x*.17*outside;
          origin[k+1]=p.y+back.y*.55+across.y*.17*outside+.03;
          origin[k+2]=p.z+back.z*.55+across.z*.17*outside;
          back.toArray(tail,k);across.toArray(side,k);normal.toArray(up,k);
          side[k]*=outside;side[k+1]*=outside;side[k+2]*=outside;
          const powder=s.surface==='powder'?1.30:1;
          age[i]=0;life[i]=.24+random()*.14;
          values[j+1]=(.20+load*speed*.94)*powder;values[j+2]=(.15+.81*load*speed)*powder;
          values[j+3]=random();
          for(const name of ['origin','lateral','trail','slopeUp'])g.attributes[name].needsUpdate=true;
        }
      }else clock=0;
      let alive=false;
      for(let i=0;i<count;i++){
        if(life[i]&&(age[i]+=dt)<life[i]){values[i*4]=age[i]/life[i];alive=true;}
        else{life[i]=0;values[i*4]=1;}
      }
      if(sky){m.uniforms.day.value=clamp((sky.daylight??sky.sunStrength*.4),.05,1.1);m.uniforms.tint.value.copy(sky.sunColor);}
      mesh.visible=alive;g.instanceCount=alive?count:0;if(alive)g.attributes.pulse.needsUpdate=true;
    }
    reset();return {reset,update};
  }

  // Geographically anchored plumes. The same ridge cell always produces the
  // same streamer. Sample the surface along each ribbon so it hugs the shoulder.
  function ridgeWind(T,terrain,scene,snow,atlas){
    const maximum=49,segments=8,per=(segments+1)*2;
    const xyz=new Float32Array(maximum*per*3),uv=new Float32Array(maximum*per*2),seeds=new Float32Array(maximum*per),index=[];
    for(let i=0;i<maximum;i++)for(let j=0;j<=segments;j++){
      const k=i*per+j*2;uv.set([j/segments,0,j/segments,1],k*2);
      if(j)index.push(k-2,k,k+1,k-2,k+1,k-1);
    }
    const g=new T.BufferGeometry();g.setIndex(index);g.setAttribute('position',new T.BufferAttribute(xyz,3).setUsage(T.DynamicDrawUsage));
    g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setAttribute('phase',new T.BufferAttribute(seeds,1).setUsage(T.DynamicDrawUsage));
    const m=new T.ShaderMaterial({side:T.DoubleSide,forceSinglePass:true,transparent:true,depthWrite:false,
      uniforms:{grain:{value:atlas},time:{value:0},wind:{value:.4},tint:{value:new T.Color(0xe8f2ff)},day:{value:1}},
      vertexShader:`attribute float phase;uniform float time,wind;varying vec2 st;varying float offset;
        void main(){st=uv;offset=phase;vec3 p=position;
          p.y+=uv.y*uv.x*(.16+.12*wind)*sin(uv.x*10.-time*2.4+phase*44.);
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader:`uniform sampler2D grain;uniform float time,wind,day;uniform vec3 tint;varying vec2 st;varying float offset;
        void main(){
          float pulse=fract(st.x*1.51-time*(.19+wind*.14)+offset);
          float arc=sin(3.14159*st.x);float v=clamp(st.y+.13*sin(st.x*12.-time*1.9+offset*19.),0.,1.);
          vec4 w=texture2D(grain,vec2((floor(offset*3.95)+pulse)*.25,v));
          float a=w.a*arc*(.15+.47*wind)*(1.-.53*st.y);
          if(a<.007)discard;
          gl_FragColor=vec4((vec3(.56,.73,.92)+.36*tint)*(.13+.94*day),a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`});
    const mesh=new T.Mesh(g,m);mesh.name='山脊贴地吹雪丝';mesh.frustumCulled=false;mesh.renderOrder=3;scene.add(mesh);
    let lastX,lastZ;
    const cell=29;
    function hash(x,z,k){let h=Math.imul(x+907,1597334677)^Math.imul(z+709,3812015801)^k;h=Math.imul(h^(h>>>16),2246822519);return ((h^(h>>>13))>>>0)/4294967296}
    function rebuild(cx,cz){
      let n=0;const normal={};
      for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){
        const ix=cx+i,iz=cz+j,seed=hash(ix,iz,127),x=(ix+.16+.68*seed)*cell,z=(iz+.18+.63*hash(ix,iz,379))*cell;
        if(x<terrain.min||z<(terrain.minZ??terrain.min)||x>terrain.max||z>(terrain.maxZ??terrain.max))continue;
        const surface=terrain.getSurfaceType(x,z),y=terrain.getHeight(x,z);
        if(y<395||surface!=='powder'&&surface!=='groomed')continue;
        const lee=terrain.getHeight(x+13,z+6),windward=terrain.getHeight(x-13,z-6);
        const crest=2*y-lee-windward;
        if(crest<-.35||seed<(surface==='powder'?.22:.66)||terrain.getContactNormal(x,z,normal).y<.79)continue;
        const length=8+12*hash(ix,iz,947),height=.42+.85*hash(ix,iz,421);
        for(let k=0;k<=segments;k++){
          const u=k/segments,px=x+length*u*.90,pz=z+length*u*.43+Math.sin(u*6.+seed*4.)*.48*u;
          const floor=terrain.getHeight(px,pz)+(snow?snow.relief(px,pz):0),v=n*per+k*2;
          xyz.set([px,floor+.05,pz,px-.29*u,floor+.08+(.28+.72*Math.sin(Math.PI*u))*height,pz+.68*u],v*3);
          seeds[v]=seeds[v+1]=seed;
        }
        n++;
      }
      g.setDrawRange(0,n*segments*6);g.attributes.position.needsUpdate=g.attributes.phase.needsUpdate=true;mesh.visible=n>0;
    }
    function update(s,dt,sky){
      if(!terrain||s.position.y<299){mesh.visible=false;lastX=NaN;return;}
      const cx=Math.floor(s.position.x/cell),cz=Math.floor(s.position.z/cell);
      if(cx!==lastX||cz!==lastZ){lastX=cx;lastZ=cz;rebuild(cx,cz)}
      m.uniforms.time.value=(m.uniforms.time.value+dt)%4096;
      if(sky){m.uniforms.wind.value=clamp(sky.windStrength??.32,.14,1.3);m.uniforms.day.value=clamp(sky.daylight??sky.sunStrength*.45,.045,1);m.uniforms.tint.value.copy(sky.sunColor)}
    }
    function reset(){mesh.visible=false;lastX=lastZ=NaN;g.setDrawRange(0,0)}
    reset();return {update,reset};
  }

  function create(T,scene,terrain=globalThis.ValleyTerrain,snow){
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
        varying vec2 stamp,disc;varying float opacity,through,grain;varying vec3 direct;
        uniform vec3 sunDir;
        void main(){
          vec4 eye=viewMatrix*vec4(puffCenter,1.);
          float c=cos(puffShape.z),s=sin(puffShape.z);
          mat2 turn=mat2(c,s,-s,c);
          grain=step(3.99,puffShape.w);
          eye.xy+=turn*(position.xy*mix(vec2(1.),vec2(.63,1.23),grain))*puffShape.x;
          opacity=puffShape.y*smoothstep(.32,1.15,-eye.z);
          vec3 toSun=mat3(viewMatrix)*sunDir;
          through=max(0.,dot(normalize(puffCenter-cameraPosition),sunDir));
          direct=vec3(dot(toSun.xy,turn[0]),dot(toSun.xy,turn[1]),toSun.z);
          disc=uv*2.-1.;stamp=vec2((mod(puffShape.w,4.)+uv.x)*.25,uv.y);gl_Position=projectionMatrix*eye;
        }`,
      fragmentShader:`varying vec2 stamp,disc;varying float opacity,through,grain;varying vec3 direct;
        uniform sampler2D map;uniform vec3 sunTint,sky;uniform float strength;
        void main(){
          vec4 density=texture2D(map,stamp);
          float shard=(1.-smoothstep(.82,1.,abs(disc.x)+.78*abs(disc.y)));
          float a=mix(density.a,shard,grain)*opacity;if(a<.009)discard;
          vec3 face=normalize(vec3(disc,sqrt(max(.10,1.-dot(disc,disc)))));
          float shaft=through*through*through;float rim=1.-density.g;
          float light=.16+.34*max(0.,dot(face,direct))+.86*shaft*(.38+.8*rim);
          vec3 rgb=sky*(.72+.35*density.r)+sunTint*strength*light;
          rgb+=grain*strength*sunTint*(.23+.77*smoothstep(.46,.88,dot(face,direct)));
          gl_FragColor=vec4(rgb,a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    const cloud=new T.Mesh(geometry,material);cloud.frustumCulled=false;cloud.renderOrder=5;cloud.name='板尾扬雪';scene.add(cloud);
    const fans=edgeSheets(T,scene,uniforms.map.value),spindrift=ridgeWind(T,terrain,scene,snow,uniforms.map.value);
    const back=new T.Vector3(),side=new T.Vector3(),up=new T.Vector3(),previous=new T.Vector3();
    let next=0,budget=0,lastLand=-1,hasPrevious=false,weather='',rng=0x8e7bc8e;
    const random=()=>((rng=(Math.imul(1664525,rng)+1013904223)>>>0)/4294967296);
    function reset(){lives.fill(0);geometry.instanceCount=0;cloud.visible=false;budget=0;lastLand=-1;hasPrevious=false;next=0;fans.reset();spindrift.reset()}
    function emit(s,fall,sideSign,slip,powder,blend){
      const i=next,k=i*3;next=(next+1)%capacity;
      const mist=random()<(fall?.64:powder?.43:.23),scatter=random(),foot=s.position,vel=s.velocity;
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
      radii[i]=(mist?.15+random()*.20:.013+random()*.035)*(fall?1.23:1);
      growth[i]=mist?(.65+.70*random())*(fall?1.7:1):.017+random()*.026;
      alpha[i]=(mist?.49:.84)*(.71+.35*random());angles[i]=random()*Math.PI*2;
      roll[i]=(random()-.5)*(mist?2.6:11);tiles[i]=Math.floor(random()*4)+(mist?0:4);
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
      const carving=s.grounded&&onSnow&&(s.normal?.y??1)>.826&&(!s.gear||s.gear==='ski'||s.gear==='snowboard');
      spindrift.update(s,elapsed,sky);
      fans.update(s,elapsed,edge,slip,carving,back,side,up,random,sky);
      if(carving){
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
        const hour=sky.liveTime||sky.timeOfDay||sky.id;
        if(weather!==hour){weather=hour;uniforms.sky.value.set(hour==='sunset'?0xbfcee1:hour==='aurora'?0x647690:0xd3e5f5);}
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
