// The other riders have their own clock. Their route tables measure distance
// on the real slope; they never write to the player, course or snow buffers.
(() => {
  'use strict';
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const mix=(a,b,t)=>a+(b-a)*t;
  function ease(a,b,x){const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
  function patrols(terrain){
    // Downhill energy, drag and curvature give each guided line a time map.
    // Derivatives are sampled in space so lean is independent of framerate.
    const routes=[];
    function path(type,top,bottom,xAt,first,spacing,offset){
      const bike=type==='bike',track=[],height=bike?terrain.park.rideHeight:terrain.getHeight;
      const dz=(top-bottom)/Math.ceil((top-bottom)/1.5);
      let elapsed=0,speed=bike?5:4,lead=0;
      for(let i=0;i<=Math.round((top-bottom)/dz);i++){
        const z=top-i*dz,x=xAt(z),y=height(x,z),p=track.at(-1);
        const dx=xAt(z-1.5)-xAt(z+1.5),heading=Math.atan2(dx,3);
        const curvature=(Math.atan2(xAt(z-3)-x,3)-Math.atan2(x-xAt(z+3),3))/Math.hypot(dx,3);
        if(p){
          const ds=Math.hypot(x-p.x,y-p.y,z-p.z),drag=bike?.021:.013;
          const gain=9.81*(p.y-y)+(bike?1.3:-.36)*ds;
          const energy=(speed*speed+2*gain)/(1+2*drag*ds);
          const next=Math.sqrt(clamp(energy,9,(bike?4:5.5)/(Math.abs(curvature)+.006)));
          elapsed+=2*ds/(speed+next);speed=next;
        }
        if(z>=first)lead=elapsed;
        track.push({x,z,y,t:elapsed,heading,lean:clamp(curvature*speed*speed/9.81,-.58,.58),speed});
      }
      const count=Math.max(1,Math.round((top-bottom)/spacing));
      const seats=Array.from({length:count},(_,i)=>({phase:(lead+i*elapsed/count)%elapsed,seed:i+offset,pose:{}}));
      function sample(t,out){
        t%=elapsed;
        let lo=0,hi=track.length-1;
        while(hi-lo>1){const mid=(lo+hi)>>1;if(track[mid].t<=t)lo=mid;else hi=mid}
        const a=track[lo],b=track[hi],u=(t-a.t)/(b.t-a.t);
        out.x=mix(a.x,b.x,u);out.z=mix(a.z,b.z,u);
        out.y=height(out.x,out.z);out.heading=mix(a.heading,b.heading,u);out.lean=mix(a.lean,b.lean,u);
        out.speed=mix(a.speed,b.speed,u);out.type=type;
        out.opacity=ease(0,2.8,t)*ease(elapsed,elapsed-2.5,t);
        return out;
      }
      routes.push({type,top,bottom,elapsed,sample,seats});
    }
    // Ease onto the open snow beyond the lift. The centre of the boulevard
    // stays free for the race and both lines end before the first tabletop.
    path('ski',2841,824,z=>{
      const w=ease(2715,2570,z);
      const track=5.8+1.22*Math.sin(z*.078)+w*(6.5+2.8*Math.sin(z*.060));
      return terrain.mainX(z)-track;
    },2756,112,0);
    // Keep clear of the pair of pylons where the rope crosses this line.
    path('snowboard',2852,839,z=>terrain.mainX(z)+11.3+3.7*Math.sin(z*.071)+1.8*Math.sin(z*.032)+
      7*ease(2245,2205,z)*ease(1975,2040,z),2734,145,3);
    const east=terrain.trails.find(t=>t.id==='freestyle').points;
    function parkX(z){
      const i=clamp(Math.floor((east[0].z-z)/12),0,east.length-2);
      return mix(east[i].x,east[i+1].x,(east[i].z-z)/12);
    }
    path('ski',2360,1410,z=>parkX(z)+7.4+2.9*Math.sin(z*.08),2250,187,6);
    const p=terrain.park;
    path('bike',169,-196,z=>p.forestX(z)+(2.5+.3*Math.sin(z*.1))*(1-.64*ease(24,12,Math.abs(z+144))),99,135,4);
    path('bike',-294,-555,z=>p.forestX(z)-2.3+.35*Math.sin(z*.16),-326,118,2);
    return routes;
  }

  // A handful of shared primitive batches serve the entire group. Arms,
  // sleeves, helmets, skis and bicycle parts are posed independently.
  function create(T,terrain,scene,atmosphere,relief=()=>0){
    const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
    const group=new T.Group();group.name='Sueshin · summit runners';scene.add(group);
    const routes=patrols(terrain),ground=(x,z)=>terrain.getHeight(x,z)+relief(x,z);
    const identity=new T.Matrix4();
    const stock={
      box:new T.BoxGeometry(1,1,1),
      cap:new T.SphereGeometry(1,10,7),
      coat:new T.LatheGeometry([[0,-.5],[.81,-.5],[.96,-.465],[1,-.36],[.91,.03],[1.04,.29],[.97,.40],[.74,.488],[0,.5]].map(([x,y])=>new T.Vector2(x,y)),10),
      tube:new T.CylinderGeometry(1,1,1,8),
      tyre:new T.TorusGeometry(.323,.036,6,24)
    };
    const dye=new T.Color(),p=V(),d=V(),up=V(0,1,0),rot=new T.Quaternion(),scale=V();
    const turn=new T.Euler(),local=new T.Matrix4(),world=new T.Matrix4(),base=new T.Matrix4();
    const poses=Array.from({length:6},()=>new T.Matrix4());
    let baking=true,fade=1,near=true,clock=0;
    const position=[],normal=[],color=[],indices=[],lamps=[],normalMatrix=new T.Matrix3(),v=V();
    const mat=new T.MeshStandardMaterial({roughness:.74,metalness:.095});
    // Screen-door fade is only active at a route boundary or within arm's
    // reach. Opaque depth order is maintained for the rest of the crowd.
    function fadeMaterial(material){
      material.onBeforeCompile=shader=>{
        shader.vertexShader='attribute float crowdVisibility; varying float coverage;\n'+shader.vertexShader.replace(
          '#include <begin_vertex>','#include <begin_vertex>\ncoverage=crowdVisibility;');
        shader.fragmentShader='varying float coverage;\n'+shader.fragmentShader.replace(
          '#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif(coverage<.999 && fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))>coverage)discard;');
      };
      material.customProgramCacheKey=()=>'valley-visitors-v1';
      return material;
    }
    atmosphere.applyMaterial(fadeMaterial(mat));
    const depth=fadeMaterial(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking}));
    const batches={};
    for(const [name,capacity] of Object.entries({box:390,cap:400,coat:240,tube:390,tyre:16})){
      const g=stock[name],a=new T.InstancedBufferAttribute(new Float32Array(capacity),1);
      g.setAttribute('crowdVisibility',a.setUsage(T.DynamicDrawUsage));
      const m=new T.InstancedMesh(g,mat,capacity);
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.setColorAt(0,dye);m.instanceColor.setUsage(T.DynamicDrawUsage);
      m.name='Trail guests / '+name;
      m.frustumCulled=false;m.castShadow=m.receiveShadow=true;m.customDepthMaterial=depth;
      m.count=0;group.add(m);batches[name]=m;
    }
    const all=Object.values(batches);
    function emit(type,tint){
      dye.setHex(tint);
      const g=stock[type];
      if(baking){
        const ix=position.length/3,points=g.attributes.position,n=g.attributes.normal;
        normalMatrix.getNormalMatrix(world);
        for(let i=0;i<points.count;i++){
          v.fromBufferAttribute(points,i).applyMatrix4(world);position.push(v.x,v.y,v.z);
          v.fromBufferAttribute(n,i).applyNormalMatrix(normalMatrix);normal.push(v.x,v.y,v.z);
          color.push(dye.r,dye.g,dye.b);
          lamps.push(tint===0xf69e30?2:tint===0xfde6a6||tint===0xfbeabe?1:0);
        }
        for(const i of g.index.array)indices.push(ix+i);
        return;
      }
      const m=batches[type],i=m.count;
      if(i>=m.instanceMatrix.count)return;
      m.setMatrixAt(i,world);m.setColorAt(i,dye);
      g.attributes.crowdVisibility.setX(i,fade);m.count++;
    }
    function frame(target,parent,x,y,z,rx=0,ry=0,rz=0){
      local.compose(p.set(x,y,z),rot.setFromEuler(turn.set(rx,ry,rz,'YXZ')),scale.setScalar(1));
      return target.multiplyMatrices(parent||identity,local);
    }
    function part(parent,type,tint,x,y,z,w,h,l,rx=0,ry=0,rz=0){
      frame(world,parent,x,y,z,rx,ry,rz).scale(scale.set(w,h,l));emit(type,tint);
    }
    function span(parent,type,tint,x,y,z,bx,by,bz,r,rz=r){
      d.set(bx-x,by-y,bz-z);const len=d.length();
      if(len<.0001)return;
      p.set((x+bx)*.5,(y+by)*.5,(z+bz)*.5);
      local.compose(p,rot.setFromUnitVectors(up,d.multiplyScalar(1/len)),scale.set(r,len,rz));
      world.multiplyMatrices(parent||identity,local);emit(type,tint);
    }
    function align(x,y,z,heading,bike=false){
      if(bike)terrain.park.rideNormal(x,z,n);
      else terrain.getContactNormal(x,z,n);
      forward.set(Math.sin(heading),0,-Math.cos(heading));
      forward.y=-(n.x*forward.x+n.z*forward.z)/Math.max(.08,n.y);forward.normalize();
      side.crossVectors(forward,n).normalize();
      base.makeBasis(side,n,forward.negate()).setPosition(x,y,z);
    }
    // The smoothed normal can differ from the support plane at a mesh edge.
    // Fit the skis or wheelbase to both actual contacts for close-up photos.
    function support(bike){
      const a=base.elements,span=bike?.565:.73;
      const floor=bike?terrain.park.rideHeight:terrain.getHeight;
      const dx=a[8]*span,dz=a[10]*span,x=a[12],z=a[14];
      const front=floor(x-dx,z-dz)+relief(x-dx,z-dz);
      const rear=floor(x+dx,z+dz)+relief(x+dx,z+dz);
      const pitch=clamp(((rear-front)/(2*span)-a[9])/a[5],-.22,.22);
      base.multiply(local.makeRotationX(-pitch));
      a[13]=Math.max(a[13],(front+rear)*.5+(bike?0:.002));
    }
    const n=V(),side=V(),forward=V();
    const charcoal=0x192831,rubber=0x10191d,silver=0xb9c9cb,ivory=0xf3f2db,red=0xb63220;
    // Tracked grooming machine parked across the slope. The tread blocks,
    // hydraulic linkages, front blade and rear comb are baked in one draw.
    function groomer(x,z){
      align(x,ground(x,z)-.03,z,1.43);
      const box=(tint,...args)=>part(base,'box',tint,...args);
      const strut=(tint,...args)=>span(base,'tube',tint,...args);
      box(charcoal,0,.89,.05,2.95,.38,4.18);
      box(red,0,1.21,.44,3.07,.34,3.88);
      box(charcoal,0,1.48,1.31,2.3,.27,1.78);
      box(0x8f231c,0,1.59,1.41,2.01,.12,1.54);
      for(let i=-4;i<=4;i++)box(charcoal,.14*i,1.662,1.41,.052,.031,.86);
      for(const sign of [-1,1]){
        const q=sign*1.29;
        box(rubber,q,.46,0,.91,.78,4.10);
        for(let i=0;i<6;i++){
          const offset=i*.688-1.72;
          strut(0x384347,q-.47,.48,offset,q+.47,.48,offset,.346);
          strut(0x919997,q-.48,.48,offset,q+.48,.48,offset,.229);
          strut(red,q-.50,.48,offset,q+.50,.48,offset,.102);
        }
        for(let i=0;i<21;i++)for(const y of [.04,.9]){
          box(0x6d7c7d,q,y,i*.20-2,1.04,.068,.081);
        }
        for(const end of [-1,1])for(let j=-3;j<=3;j++){
          const a=j*.388;box(0x747f7d,q,.47+.42*Math.sin(a),end*(1.73+.42*Math.cos(a)),1.02,.081,.063,-end*a);
        }
        for(const dz of [-1.38,-.42])strut(silver,q,1.24,dz,q,1.63,dz,.034);
        strut(silver,q,1.63,-1.38,q,1.63,-.42,.034);
        strut(charcoal,sign*.87,.69,-1.39,sign*.95,.49,-2.93,.095);
        strut(silver,sign*.84,1.10,-1.73,sign*.95,.63,-2.96,.035);
        strut(charcoal,sign*.57,.89,1.79,sign*1.04,.47,3.16,.082);
        box(red,sign*2.02,.60,-3.22,1.35,.96,.14,-.14,sign*.4);
        box(0xcdd7db,sign*2.02,.16,-3.34,1.32,.17,.13,-.14,sign*.4);
      }
      box(red,0,.61,-3.09,2.86,.97,.195,-.18);
      box(silver,0,.18,-3.25,2.86,.20,.13,-.18);
      box(0xcd4b29,0,.404,3.12,5.28,.45,.71);
      box(0x435564,0,.105,3.39,5.29,.21,.53);
      for(let i=-15;i<=15;i++)box(rubber,i*.17,.123,3.63,.08,.18,.21,-.2);
      box(red,0,1.54,-.96,2.52,.51,2.07);
      box(charcoal,0,2.22,-.91,2.39,.99,1.97);
      box(0x365869,0,2.25,-1.873,2.24,.88,.075,.21);
      box(red,0,2.81,-.93,2.62,.20,2.12);
      box(ivory,0,2.938,-.93,2.56,.078,2.01);
      box(charcoal,0,2.748,-2.02,2.13,.115,.10);
      for(const sign of [-1,1]){
        box(0x435e69,sign*1.202,2.28,-.92,.023,.82,1.58);
        box(0x657c84,sign*.52,2.32,.08,.96,.68,.041);
        box(red,sign*1.213,2.26,-.36,.045,.98,.066);
        box(0xfde6a6,sign*.756,1.63,-2.02,.56,.153,.046);
        box(0xfbeabe,sign*.72,2.735,-2.076,.57,.093,.04);
        strut(rubber,sign*1.16,2.62,-1.65,sign*1.54,2.52,-1.65,.029);
        box(charcoal,sign*1.55,2.40,-1.65,.078,.32,.17);
        part(base,'tube',0xf69e30,sign*.84,3.07,-.36,.104,.21,.104);
        strut(charcoal,sign*1.2,1.72,-1.98,sign*1.2,2.74,-1.80,.067);
      }
      strut(charcoal,-.69,2.84,-.15,-.72,3.81,-.04,.019);
      strut(rubber,0,1.73,-2.01,0,2.79,-1.78,.047);
      strut(charcoal,-.84,1.37,.58,-.84,2.64,.58,.082);
    }
    const streamers=[[-9.38,2759.7,4.35],[-10.91,2748.6,3.8],[-10.74,2690,3.76]];
    function summit(){
      groomer(-19.05,2769.5);
      for(const [x,z,h] of streamers){
        const y=ground(x,z);
        part(base.identity(),'tube',charcoal,x,y+h*.5-.12,z,.033,h+.31,.033);
        part(base,'tube',0xc74d2e,x,y+.5,z,.107,1.1,.107);
      }
      const x=-10.3,z=2762.95;
      for(let j=0;j<2;j++){
        const q=x-2.2*j,y=ground(q,z);
        for(const sign of [-1,1])span(base,'tube',0x775039,q,y+.86,z,q,y-.12,z+sign*.43,.062);
      }
      span(base,'tube',0xb77944,x,ground(x,z)+.79,z,x-2.2,ground(x-2.2,z)+.79,z,.072);
      for(let i=0;i<8;i++){
        const a=x-.21-i*.245,y=ground(a,z+.34),tint=[0x983d2c,0x699eac,0xe2b462,0x233e46][i>>1];
        part(base,'box',tint,a,y+.83,z-.039,.128,1.88,.042,-.43);
        part(base,'box',ivory,a,y+1.43,z-.314,.137,.085,.047,-.43);
        part(base,'box',charcoal,a,y+.76,z+.028,.104,.36,.105,-.43);
      }
      const geometry=new T.BufferGeometry();
      geometry.setAttribute('position',new T.Float32BufferAttribute(position,3));
      geometry.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
      geometry.setAttribute('color',new T.Float32BufferAttribute(color,3));
      geometry.setAttribute('machineLight',new T.Float32BufferAttribute(lamps,1));
      geometry.setIndex(indices);
      const finish=new T.MeshStandardMaterial({vertexColors:true,roughness:.63,metalness:.23});
      const lamp={value:0},beacon={value:0};
      finish.onBeforeCompile=shader=>{
        shader.uniforms.headlight=lamp;shader.uniforms.beacon=beacon;
        shader.vertexShader='attribute float machineLight; varying float glowType;\n'+shader.vertexShader.replace(
          '#include <begin_vertex>','#include <begin_vertex>\nglowType=machineLight;');
        shader.fragmentShader='uniform float headlight,beacon; varying float glowType;\n'+shader.fragmentShader.replace(
          '#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=glowType>1.5?vec3(1.,.32,.05)*beacon:vec3(1.,.83,.58)*glowType*headlight;');
      };
      finish.customProgramCacheKey=()=>'summit-groomer-v1';
      atmosphere.applyMaterial(finish);
      const gear=new T.Mesh(geometry,finish);gear.name='Summit / snowcat & ski rack';
      gear.castShadow=gear.receiveShadow=true;group.add(gear);
      position.length=normal.length=color.length=indices.length=lamps.length=0;
      const basePoints=[],corners=[],links=[];
      for(const [x,z,h] of streamers){
        const y=ground(x,z);
        for(let i=0;i<=15;i++){
          const v=i/15,fat=.78*Math.sin(Math.pow(v,.43)*1.49);
          for(const side of [0,1]){
            const a=basePoints.length/3;
            basePoints.push(x-side*fat,y+h+.01-v*h*.70,z);corners.push(1-side,1-v);
            if(i&&side)links.push(a-3,a-2,a,a-3,a,a-1);
          }
        }
      }
      const flags=new T.BufferGeometry(),points=new T.Float32BufferAttribute(basePoints,3);
      flags.setAttribute('position',points);flags.setAttribute('uv',new T.Float32BufferAttribute(corners,2));
      flags.setIndex(links);flags.computeVertexNormals();
      const material=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.72,color:0xe76739});
      if(typeof document!=='undefined'){
        const paper=document.createElement('canvas');paper.width=256;paper.height=1024;
        const g=paper.getContext('2d');g.fillStyle='#b73f24';g.fillRect(0,0,256,1024);
        g.fillStyle='#ebb567';g.fillRect(0,899,256,29);
        g.fillStyle='#254b53';g.fillRect(0,928,256,96);
        g.fillStyle='#faf4df';g.font='italic bold 175px Georgia,serif';g.translate(167,855);g.rotate(-Math.PI/2);
        g.fillText('Sueshin',0,0);
        const map=new T.CanvasTexture(paper);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
        material.map=map;material.color.setHex(0xffffff);
      }
      atmosphere.applyMaterial(material);
      const pennants=new T.Mesh(flags,material);pennants.name='Summit / breeze flags';
      pennants.castShadow=true;group.add(pennants);
      function update(eye){
        const dist=Math.hypot(eye.x+14,eye.z-2770);
        gear.visible=pennants.visible=dist<400;
        if(dist>175)return;
        lamp.value=.32+3.6*(1-atmosphere.info.daylight);
        beacon.value=.23+3.0*Math.pow(.5+.5*Math.cos(clock*4.5),4);
        for(let i=1;i<points.count;i+=2){
          const phase=i*.14+clock*3.1;
          const p=i*3;
          points.setXYZ(i,basePoints[p]+.031*Math.sin(phase),
            basePoints[p+1]+.044*Math.cos(phase),basePoints[p+2]+.16*Math.sin(phase)+.17*Math.sin(clock*1.62));
        }
        points.needsUpdate=true;flags.computeVertexNormals();
      }
      return update;
    }
    const flutter=summit();baking=false;
    const swatches=[
      [0xc84e31,0x612e2b,0x26323e,ivory],[0x258583,0x21465d,0x1d3040,0xefac66],
      [0x657796,0x2b394b,0x22302d,ivory],[0xdb9230,0x384e48,0x252e30,0x31525e],
      [0xa8b9bd,0x566e77,0x33363a,0xb73420],[0x8e3746,0x411f35,0x22283b,0x343c47],
      [0x366276,0xb37243,0x5b4a38,ivory]
    ];
    function bikeParts(frame,paint,cadence){
      for(const z of [-.565,.565]){
        part(frame,'tyre',rubber,0,.356,z,1,1,1,0,Math.PI/2);
        span(frame,'tube',silver,-.087,.356,z,.087,.356,z,.044);
        if(near){
          for(let i=0;i<7;i++){
            const a=i*Math.PI/7-cadence*2.8,y=.296*Math.sin(a),v=.296*Math.cos(a);
            span(frame,'tube',0x637071,0,.356+y,z+v,0,.356-y,z-v,.004);
          }
          part(frame,'tyre',silver,0,.356,z,.899,.899,.316,0,Math.PI/2);
        }
      }
      for(const side of [-.068,.068]){
        span(frame,'tube',charcoal,side,.36,-.57,side,.862,-.37,.022);
        span(frame,'tube',paint,side,.53,-.48,side,.856,-.37,.034);
        span(frame,'tube',paint,side,.36,.57,side,.34,.05,.023);
        span(frame,'tube',charcoal,side,.36,.57,side,.64,.08,.02);
      }
      span(frame,'tube',paint,0,.36,.05,0,.86,-.37,.049);
      span(frame,'tube',paint,0,.78,.134,0,.85,-.37,.035);
      span(frame,'tube',paint,0,.36,.05,0,.78,.134,.033);
      span(frame,'tube',charcoal,0,.36,-.57,0,1.03,-.31,.027);
      span(frame,'tube',charcoal,-.372,1.01,-.39,.372,1.01,-.39,.019);
      part(frame,'cap',charcoal,0,.84,.126,.097,.055,.15);
      if(near){
        span(frame,'tube',silver,.089,.353,.05,.099,.353,.05,.103);
        for(const y of [.27,.425])span(frame,'tube',charcoal,.091,y,.052,.091,y,.568,.011);
        for(const side of [-1,1]){
          const y=.356+side*.148*Math.sin(cadence),z=.05+side*.148*Math.cos(cadence);
          span(frame,'tube',charcoal,side*.104,.356,.05,side*.104,y,z,.027);
          part(frame,'box',rubber,side*.152,y,z,.122,.027,.090);
        }
      }
    }
    const anchor=V(),hip=V(),ankle=V(),knee=V(),elbow=V(),hand=V();
    function limb(parent,a,b,color,r){
      span(parent,'coat',color,a.x,a.y,a.z,b.x,b.y,b.z,r,r*.94);
    }
    function guest(m,seed){
      const {x,z,heading,type,lean}=m;
      const still=type==='lookout',bike=type==='bike',board=type==='snowboard';
      const [body,collar,trousers,helmet]=swatches[seed%swatches.length];
      const rhythm=clock*(1.62+.08*(seed%5))+seed;
      const beat=Math.sin(rhythm),cadence=clock*7.4+seed;
      const height=m.y+relief(x,z)-(bike?.014:.005);
      align(x,height,z,heading,bike);
      if(near)support(bike);
      const shift=lean*.47,flex=still?.029+.009*beat:bike?.086+.014*beat:.09+.17*Math.abs(lean)+.024*beat;
      const h=bike?.968:.952-flex,back=bike?.195:.114+flex*.44;
      const bodyYaw=board?-1.0:still?.29*Math.sin(rhythm*.40):-.22*lean;
      const rider=frame(poses[0],base,shift,h,back,bike?-.93:still?-.11:-.30-flex,bodyYaw,-.5*lean);
      const skull=frame(poses[1],rider,0,.626,-.05,bike?.81:still?.14:.30+flex,board?.92:still?.37*Math.cos(rhythm*.61):.32*lean,0);
      part(rider,'coat',body,0,.222,0,.21,.55,.154);
      part(rider,'cap',collar,0,.421,-.01,.231,.106,.159);
      part(skull,'cap',charcoal,0,-.036,-.021,.122,.153,.137);
      part(skull,'cap',helmet,0,.049,0,.148,.139,.166);
      if(near){
        part(skull,'cap',0x172734,0,.015,-.018,.151,.063,.16);
        part(skull,'cap',seed%2?0xc29967:0x5c9fb9,0,-.012,-.127,.134,.061,.058);
        part(skull,'cap',0x93c9d4,-.051,.002,-.175,.057,.013,.008);
        part(skull,'cap',0x40525c,0,-.083,-.115,.094,.058,.032);
        part(skull,'cap',charcoal,0,-.076,-.139,.061,.011,.012);
        for(const side of [-1,1]){
          part(skull,'cap',charcoal,side*.13,-.045,.002,.023,.072,.061);
          part(skull,'cap',0x516075,side*.14,-.045,.001,.017,.043,.04);
          part(skull,'cap',charcoal,side*.059,.171,-.015,.014,.008,.032,-.1,side*.25);
        }
        part(rider,'cap',collar,0,.451,.091,.17,.10,.11);
        part(rider,'box',collar,0,.184,-.151,.014,.398,.009);
        part(rider,'cap',collar,0,.009,.005,.189,.028,.152);
        for(const side of [-1,1])part(rider,'box',collar,side*.115,.118,-.119,.013,.13,.013,0,-.28*side,-side*.46);
        part(rider,'cap',0xb6b9a7,.086,.342,-.14,.028,.015,.013);
        if(seed%3!==0){
          part(rider,'coat',charcoal,0,.248,.163,.15,.39,.086);
          part(rider,'coat',collar,0,.213,.216,.14,.214,.047);
          for(const a of [-1,1])span(rider,'tube',charcoal,a*.13,.41,.163,a*.118,.388,-.13,.022);
        }
      }
      if(bike)bikeParts(frame(poses[3],base,0,0,0,0,0,-lean*.62),body,cadence);
      else if(board){
        part(base,'box',collar,0,.024,0,.266,.052,1.44);
        if(near)for(const s of [-1,1])part(base,'cap',body,0,.05,s*.711,.13,.026,.138,-s*.34);
      }
      for(const side of [-1,1]){
        // Knees track the loaded edge. The ankles stay attached to the
        // board, or cycle opposite one another on the two cranks.
        hip.set(side*.107,0,0).applyMatrix4(rider);
        if(bike){
          const dy=side*.148*Math.sin(cadence),dz=side*.148*Math.cos(cadence);
          ankle.set(side*.133,.427+dy,.081+dz);
          knee.set(side*.162,.723+dy*.57,-.149+dz*.47);
        }else if(board){
          ankle.set(0,.137,side*.267);knee.set(.154+shift*.75,.465-flex*.48,side*.188);
        }else{
          ankle.set(side*(still?.17:.134),.137,side*.041);
          knee.set(ankle.x+.64*shift,.499-flex*.46,-.048-.78*flex+side*.041);
          part(base,'box',collar,ankle.x,.018,ankle.z,.109,.035,1.62);
          if(near){
            part(base,'box',body,ankle.x,.055,ankle.z-.85,.11,.034,.144,.48);
            part(base,'box',charcoal,ankle.x,.055,ankle.z,.117,.057,.44);
          }
        }
        const gearFrame=bike?poses[3]:base;
        knee.applyMatrix4(gearFrame);ankle.applyMatrix4(gearFrame);
        limb(null,hip,knee,trousers,.116);limb(null,knee,ankle,trousers,.1);
        part(null,'cap',trousers,knee.x,knee.y,knee.z,.10,.10,.10);
        if(near){
          const boot=frame(poses[4],gearFrame,0,0,0,0,board?-1.32:0);
          boot.setPosition(ankle);
          part(boot,'coat',charcoal,0,.014,0,.079,.173,.10);
          part(boot,'cap',rubber,0,-.032,-.052,.083,.055,.167);
          part(boot,'box',helmet,0,.019,-.094,.116,.024,.016);
          if(!bike){
            part(boot,'box',rubber,0,-.09,-.054,.135,.031,.31);
            part(boot,'box',silver,0,.078,-.093,.11,.019,.022);
          }
          const cuff=poses[5];frame(cuff,gearFrame,0,0,0);cuff.setPosition(knee);
          part(cuff,'cap',0x2f3942,0,-.01,-.075,.082,.114,.042);
        }
        anchor.set(side*.189,.404,.003).applyMatrix4(rider);
        if(bike){
          hand.set(side*.338,1.028,-.391).applyMatrix4(poses[3]);
          elbow.lerpVectors(anchor,hand,.5);elbow.x+=side*.118;elbow.y-=.081;
        }else{
          const reach=still?.34:board?.59:.49;
          elbow.set(side*(reach-.105),.115,-.023).applyMatrix4(rider);
          const gesture=still&&side===1?Math.max(0,Math.sin(clock*1.45+seed))**4:0;
          hand.set(side*reach,.07+side*lean*.245+(still?.070*beat:.02)+gesture*.32,-.30+.064*side*beat-.09*gesture).applyMatrix4(rider);
        }
        limb(null,anchor,elbow,body,.089);limb(null,elbow,hand,collar,.076);
        part(null,'cap',body,elbow.x,elbow.y,elbow.z,.082,.082,.082);
        part(null,'cap',charcoal,hand.x,hand.y,hand.z,.064,.086,.071);
        if(near){
          const wrist=p.lerpVectors(hand,elbow,.29),ax=wrist.x,ay=wrist.y,az=wrist.z;
          p.lerpVectors(hand,elbow,.35);
          span(null,'tube',helmet,ax,ay,az,p.x,p.y,p.z,.077);
          p.lerpVectors(hand,elbow,.21);
          span(null,'tube',rubber,ax,ay,az,p.x,p.y,p.z,.077);
        }
        if(!bike&&!board){
          const tip=p.set(side*(still?.49:.63),still?.006:.19+.13*beat,still?-.3:.86).applyMatrix4(base);
          const tx=tip.x,ty=tip.y,tz=tip.z;
          span(null,'tube',silver,hand.x,hand.y,hand.z,tx,ty,tz,.013);
          if(near)part(null,'cap',charcoal,tx,ty+.038,tz,.052,.012,.052);
        }
      }
    }
    const waiting=[
      [-8.9,2766.3,-1.29,2],[-10.8,2765.5,1.73,5],
      [8.54,2768.7,1.32,3],[10.58,2767.8,-1.74,1],
      [-44.5,851.5,-1.38,5],[-46.4,851,1.14,4]
    ].map(([x,z,heading,seed])=>({type:'lookout',x,y:terrain.getHeight(x,z),z,heading,seed,lean:0,opacity:1}));
    function draw(m,id,eye){
      const distance=Math.hypot(m.x-eye.x,m.z-eye.z,m.y-eye.y);
      fade=m.opacity*ease(1.25,3.20,distance)*ease(190,139,distance);
      if(fade<=.01)return;
      near=distance<52;
      guest(m,id);
    }
    function update(s,dt){
      clock+=dt;const eye=s.position;
      flutter(eye);
      for(const m of all)m.count=0;
      for(const visitor of waiting)draw(visitor,visitor.seed,eye);
      for(const line of routes){
        if(eye.z>line.top+190||eye.z<line.bottom-190)continue;
        for(const person of line.seats)draw(line.sample(clock+person.phase,person.pose),person.seed,eye);
      }
      for(const m of all){
        m.visible=m.count>0;
        if(!m.visible)continue;
        for(const attr of [m.instanceMatrix,m.instanceColor,m.geometry.attributes.crowdVisibility])attr.needsUpdate=true;
      }
    }
    return {update};
  }
  globalThis.ValleyLocals={create,patrols};
})();
