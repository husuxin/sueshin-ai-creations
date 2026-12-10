/* Three land disciplines. Simulation distances, model coordinates and course markers use metres. */
(() => {
  'use strict';
  const sports=window.ParkSports || (window.ParkSports={});
  const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
  const smooth=(value,target,rate,dt)=>value+(target-value)*(1-Math.exp(-rate*dt));
  const tau=2*Math.PI;
  const config={
    snowmobile:{
      id:'07',title:'白湾巡迹',english:'Whitewater Traverse',sportName:'雪地摩托',discipline:'浮雪穿越',
      length:864,color:'#bcdbdf',keyColor:'#216575',intro:'循着橘色高杆找浮雪槽。入槽前压油门，让履带带着速度穿出另一端。',
      detail:'从两根橘杆之间进入浮雪槽，保持路线和动力直到出口。深雪阻力大，提前加速或用强扭冲刺。轻抬板头可以越过风唇。大雪里浮雪更深，要补油并修正横风。',
      action:'油门',goal:'穿出雪槽',feature:'powder',medals:[430,920],cruise:13.2,
      controls:{fast:'油门',brake:'减速',primary:'抬板头',secondary:'强扭冲刺'},startHint:'跟橘色高杆进雪槽，提前压油门',
      layout:[[70,0],[166,3.2],[265,-3.2],[365,3.9],[465,-3.8],[571,-.7],[678,3.6],[783,-2]]
    },
    horse:{
      id:'08',title:'白桦猎径',english:'Birchwood Cross',sportName:'骑马',discipline:'越野跨栏',
      length:645,color:'#d0dea7',keyColor:'#577447',intro:'沿草甸上的白翼栏寻找起跳点。让马在栏前三到七米腾起，带着步幅越过木杆。',
      detail:'先对准两面白翼之间，距栏约 3–7 米点起跳。快跑时提前，慢跑时靠近一些。长时间催马消耗体力，收步可以恢复。湿草地需要多半步蹬伸，雨中提前约一米发出口令。',
      action:'催马',goal:'净越栏架',feature:'fence',medals:[395,850],cruise:8.4,
      controls:{fast:'催马',brake:'缓步',primary:'起跳',secondary:'收步'},startHint:'对准第一栏，距栏 3–7 米点起跳',
      layout:[[65,0],[143,2.7],[224,-2.8],[309,3.4],[389,-3.4],[475,.7],[570,-2.1]]
    },
    offroad:{
      id:'09',title:'赭石峡道',english:'Ochre Switchback',sportName:'越野车',discipline:'交叉轴攀越',
      length:740,color:'#e3bc97',keyColor:'#8d513c',intro:'两侧车轮会依次压上错开的石台。入石阵前切到低速挡，用细油门稳定车身。',
      detail:'从黄黑标柱中间驶入石阵，慢于 36 km/h，保持低速挡或开启差速锁，直到四轮驶出。高挡更适合石阵之间的快速接驳。风暴下石面变滑，进阵降到 33 km/h 以内。',
      action:'油门',goal:'稳过石阵',feature:'axle',medals:[430,900],cruise:10.5,
      controls:{fast:'油门',brake:'刹车',primary:'切换挡位',secondary:'差速锁'},startHint:'石阵前点切换挡位，用低速挡通过黄黑标柱',
      layout:[[64,0],[143,2.9],[228,-2.8],[315,3.6],[402,-3.7],[491,-.5],[577,3.4],[664,-2.5]]
    }
  };
  for(const r of Object.values(config))r.layout=r.layout.map(([d,x])=>[r.feature,d,x]);

  const exposure=s=>s.weather==='snowfall'?1:s.weather==='flurry'?.40:0;
  const safeRockSpeed=s=>10-.86*exposure(s);
  const span=k=>k==='snowmobile'?13:k==='offroad'?12:0;
  const halfWidth=k=>k==='horse'?2.55:k==='offroad'?2.25:2.65;
  function init(s){
    for(const feature of s.features || [])feature.w=halfWidth(s.sport);
    Object.assign(s,{speed:config[s.sport].cruise*.78,air:0,vy:0,grounded:true,vx:0,lean:0,
      time:0,distance:0,x:0,score:0,goals:0,chain:0,maxChain:0,next:0,longestAir:0,
      landSection:null, landStable:0, landDrive:0, landCooldown:0,landEnergy:1,landGait:0,
      landLow:false,landLock:0,landCollect:0,landGather:0,landBoost:0,landJump:0,landHit:0,landRoll:0,landGearText:'',landGearUntil:0});
  }
  function award(s,points,label,emit){
    s.chain=Math.min(5,s.chain+1);s.maxChain=Math.max(s.maxChain,s.chain);s.goals++;
    const score=Math.round(points*(1+.2*(s.chain-1)));s.score+=score;emit('score',label,score);
  }
  function miss(s,label,emit){
    s.chain=0;s.landHit=.78;s.speed*=.77;emit('miss',label,0);
  }
  function hint(s,msg,emit){
    s.landGearText=msg;s.landGearUntil=s.time+1.1;emit('land',msg,0);
  }
  function horseLeap(s,emit){
    const rhythm=.5+.5*Math.cos(s.landGait);
    s.vy=4.85+.82*rhythm+.45*s.landEnergy-.19*exposure(s);
    s.air=.025;s.grounded=false;s.landJump=0;s.landGather=0;
    s.landEnergy=Math.max(0,s.landEnergy-.025);emit('jump','起跳越栏',0);
  }
  function action(s,kind,emit){
    if(s.mode!=='running')return;
    if(s.sport==='snowmobile'){
      if(kind==='primary' && s.grounded){
        s.grounded=false;s.vy=2.9;s.air=.02;s.landJump=0;emit('jump','抬起前滑板',0);
      }else if(kind==='secondary' && s.landCooldown===0){
        s.landBoost=2.3;s.landCooldown=6.9;hint(s,'强扭冲刺',emit);
      }
    }else if(s.sport==='horse'){
      if(kind==='primary' && s.grounded && s.landGather===0){
        const wet=exposure(s);
        if(wet>0)s.landGather=.13*wet;
        else horseLeap(s,emit);
      }else if(kind==='secondary' && s.landCollect===0){
        s.landCollect=2.3;hint(s,'收步调息',emit);
      }
    }else if(kind==='primary'){
      s.landLow=!s.landLow;hint(s,s.landLow?'切入低速挡':'切入高速挡',emit);
    }else if(kind==='secondary' && s.landCooldown===0){
      s.landLock=3.1;s.landCooldown=5.2;hint(s,'锁止差速器',emit);
    }
  }
  function crossing(s,previous,emit) {
    const kind=s.sport, route=config[kind], f=route.layout[s.next];
    if(!f)return;
    const [,at,x]=f, w=halfWidth(kind), inside=Math.abs(s.x-x)<=w;
    if(kind==='horse'){
      if(previous<at && s.distance>=at){
        const hurdle=.66+.06*(s.next%3);
        if(inside && s.air>hurdle)award(s,138+Math.round(20*Math.min(1,s.air-hurdle)),'净越木栏',emit);
        else miss(s,inside?'碰掉栏杆':'绕过栏架',emit);
        if(s.features?.[s.next])s.features[s.next].done=true;
        s.next++;
      }
      return;
    }
    if(s.distance<at)return;
    if(!s.landSection){s.landSection=f;s.landStable=0;s.landDrive=0;}
    const effort=kind==='snowmobile'?s.speed>=13.4:(s.landLow||s.landLock>0)&&s.speed<=safeRockSpeed(s);
    const covered=Math.max(0,Math.min(s.distance,at+span(kind))-Math.max(previous,at));
    if(inside && effort)s.landStable+=covered;
    if(inside)s.landDrive+=covered;
    if(s.distance>=at+span(kind)){
      if(s.landStable>=span(kind)*.65 && s.landDrive>=span(kind)*.76) {
        const clean=s.landStable>span(kind)*.92;
        award(s,(kind==='snowmobile'?123:122)+(clean?22:0),kind==='snowmobile'?'冲出浮雪槽':'四轮稳过石阵',emit);
      }else miss(s,s.landDrive<span(kind)*.55?'偏离标记通道':kind==='snowmobile'?'履带失去冲力':'石阵速度或挡位不稳',emit);
      if(s.features?.[s.next])s.features[s.next].done=true;
      s.landSection=null;s.next++;
    }
  }
  function step(s,input,dt,emit){
    if(s.mode!=='running')return;
    const kind=s.sport, previous=s.distance, left=Number(Boolean(input.left)),right=Number(Boolean(input.right));
    const weather=exposure(s);
    const steering=right-left, active=s.landSection, onSection=active&&Math.abs(s.x-active[2])<halfWidth(kind);
    s.time+=dt;s.fast=Boolean(input.fast);s.landHit=Math.max(0,s.landHit-1.6*dt);s.hit=s.landHit;
    s.landCooldown=Math.max(0,s.landCooldown-dt);s.landBoost=Math.max(0,s.landBoost-dt);
    s.landLock=Math.max(0,s.landLock-dt);s.landCollect=Math.max(0,s.landCollect-dt);
    let target, response, agility;
    if(kind==='snowmobile'){
      target=input.fast?24.8:13.2;if(input.brake)target=6.2;
      if(onSection)target*=.75-.115*weather;if(s.landBoost>0)target+=7.1;
      response=input.brake?1.9:.67;agility=8.7;
    }else if(kind==='horse'){
      const gallop=input.fast&&!input.brake&&s.landCollect<=0;
      s.landEnergy=clamp(s.landEnergy+(gallop?-.022:s.landCollect>0?.080:.035)*dt,0,1);
      target=gallop?10.3+3.1*s.landEnergy:8.4;if(input.brake)target=4.4;
      if(s.landCollect>0)target=Math.min(target,7.4);
      if(gallop)target-=.50*weather;
      if(s.landGather>0){s.landGather=Math.max(0,s.landGather-dt);if(s.landGather===0)horseLeap(s,emit);}
      s.landGait+=dt*(2.1+s.speed*.52);
      response=1.16;agility=6.6;
    }else{
      target=s.landLow?(input.fast?8.6:6.8):(input.fast?17.5:10.5);
      if(s.landLock>0)target=Math.min(target,8.7);if(input.brake)target=3.8;
      response=input.brake?2.7*(1-.17*weather):s.landLow?1.35:.78;agility=s.landLow?5.0:7.6;
    }
    target-=Math.abs(s.lean)*(kind==='snowmobile'?1.45:.48);
    if(Math.abs(s.x)>6.8)target*=.79;
    s.speed=smooth(s.speed,target,response,dt);
    s.lean=smooth(s.lean,steering,kind==='snowmobile'?3.5:4.7,dt);
    const authority=s.grounded?1:.44;
    const grip=kind==='snowmobile'?2.65*(1-.15*weather):kind==='horse'?5.2*(1-.21*weather):
      4.3*(1-weather*(s.landLock>0?.08:onSection?.25:.17));
    const sideWind=kind==='snowmobile'?weather*(.57*Math.sin(s.time*.70)+.28*Math.sin(s.time*1.52+.9)):0;
    s.vx=smooth(s.vx,steering*agility*authority+sideWind,grip,dt);
    s.x=clamp(s.x+s.vx*dt,-8,8);
    s.distance=Math.min(config[kind].length,s.distance+s.speed*dt);
    if(!s.grounded){
      s.landJump+=dt;s.vy-=dt*(kind==='horse'?10.1:10.5);s.air+=s.vy*dt;
      if(s.air<=0){s.grounded=true;s.air=0;s.landingImpact=clamp(-s.vy/9,.2,1);
        s.vy=0;s.longestAir=Math.max(s.longestAir,s.landJump);emit('touchdown','',0);}
    }else s.landingImpact=(s.landingImpact||0)*Math.exp(-dt*8);
    const axle=kind==='offroad'&&onSection?Math.sin((s.distance-active[1])*1.12):0;
    s.landRoll=smooth(s.landRoll,axle*(s.landLock>0?.105:s.landLow?.155:.235)*(1+.18*weather),7,dt);
    crossing(s,previous,emit);
    if(s.distance>=config[kind].length){s.mode='finished';emit('finish','',0);}
  }
  function status(s){
    const k=s.sport,r=config[k],f=r.layout[s.next],wet=exposure(s);let motion,label,value,meter;
    if(k==='snowmobile'){motion=s.landBoost>0?'强扭冲刺':s.air>.15?'抬板腾起':'履带推进';label=s.landSection?(wet?'深浮雪动力':'槽内动力'):(wet?'横风 · 强扭准备':'强扭准备');
      meter=s.landSection?clamp(s.speed/19,0,1):1-s.landCooldown/6.9;value=s.landSection?(s.speed>=13.4?'冲力充足':'补油提速'):s.landCooldown>0?s.landCooldown.toFixed(1)+' s':'就绪';}
    else if(k==='horse'){motion=s.landGather>0?'湿地蓄步':s.air>.1?'越栏腾空':s.landCollect>0?'收步':s.speed>10?'伸展跑步':s.speed<6?'缓步':'工作跑步';
      label=wet?'湿草地 · 体力':'马匹体力';meter=s.landEnergy;value=Math.round(100*meter)+'%';}
    else{motion=s.landLock>0?'差速锁止':s.landLow?'低速挡':'高速挡';label=s.landSection?(wet?'湿岩安全车速':'入阵车速'):(wet?'湿岩 · 传动状态':'传动状态');meter=s.landSection?clamp(1-Math.abs(s.speed-7.5)/9,0,1):s.landLock>0?s.landLock/3.1:s.landLow?.66:1;
      value=s.landSection?Math.round(s.speed*3.6)+' / '+Math.round(safeRockSpeed(s)*3.6)+' km/h':s.landLock>0?'差速锁 '+s.landLock.toFixed(1)+' s':s.landLow?'低速四驱':'高速四驱';}
    let next='终点　'+Math.ceil(r.length-s.distance)+' m';
    if(f){const delta=f[1]-s.distance,side=Math.abs(f[2]-s.x)<1.3?'正前方':f[2]<s.x?'左侧':'右侧';
      const name=k==='horse'?'木栏':k==='offroad'?'石阵':'浮雪槽';
      next=delta<0?'出口　'+Math.max(0,Math.ceil(delta+span(k)))+' m':side+' · '+name+'　'+Math.ceil(delta)+' m';
      if(k==='horse'&&delta>=1.6 && delta<=Math.max(3.0,s.speed*(.47+wet*.13)) && s.grounded && Math.abs(f[2]-s.x)<halfWidth(k))next=wet?'湿地提前起跳！':'现在起跳！';
    }
    return {motion,next,label,value,meter:clamp(meter,0,1)};
  }

  function rand(n){const h=Math.sin(n*91.719+1.517)*43758.547;return h-Math.floor(h);}
  function bend(k,d){
    return k==='snowmobile'?6.8*Math.sin(d*.018)+2.4*Math.sin(d*.047):
      k==='horse'?5.6*Math.sin(d*.023)+2.0*Math.sin(d*.049):8*Math.sin(d*.021)+2.6*Math.sin(d*.055);
  }
  function altitude(k,d){
    return k==='snowmobile'?2.6*Math.sin(d*.022)+1.0*Math.sin(d*.057)-d*.014:
      k==='horse'?1.8*Math.sin(d*.025)+.70*Math.sin(d*.048):2.7*Math.sin(d*.03)+.52*Math.sin(d*.092)+d*.009;
  }
  function ground(k,d,x){
    const out=Math.max(0,Math.abs(x)-8), bank=.025*Math.sin(d*.037)*x;
    const rim=k==='offroad'?out*.24+out*.23*(.5+.5*Math.sin(d*.047+x*.075)):
      k==='snowmobile'?out*(x<0?.07:.23)+out*.12*Math.sin(d*.051+x*.050):
      out*.075+out*.057*Math.sin(d*.042+x*.09);
    return altitude(k,d)+bank+rim;
  }
  function point(k,d,x,up=0){return [bend(k,d)+x,ground(k,d,x)+up,-d];}
  const roadColors={
    snowmobile:['#cbe0e3','#d9e9e6','#dfede8','#b7d5d9','#c7dfe0','#b5d0d6'],
    horse:['#75994e','#85a353','#93aa59','#a99963','#9f8755','#69894e'],
    offroad:['#a36342','#bb7950','#c99162','#b67e53','#b57549','#92583f']
  };
  const groundPaint=new Set([...Object.values(roadColors).flat(),'#bfd4d6','#a29161','#b5764b','#aa724d','#b4cbce','#ccddde','#b8cfd3','#e1e8e5','#a1c9d1','#b1d3d9']);
  const meadowPaint=new Set(['#75994e','#85a353','#93aa59','#69894e']);
  // Static course sectors and each articulated body part occupy a single indexed draw group.
  // The finish ID is written into the original mesh batch so a wheel, visor and jacket
  // can share a draw call while retaining different microfacet responses.
  const finishes=new Map();
  const finish=(id,colors)=>colors.split(' ').forEach(c=>finishes.set('#'+c,id));
  finish(1,'965438 82482f 9a5939 a36142 aa6947 9d5d40 97563b 8d5034 75513b 75442f ccb594 443a32 513e32 584333 493b32 4c3d31 584537 d8ba93');
  finish(2,'654630 70513a 69533e 50473b 4d4638 594938 514235 3c352e 2d414a 684b3d');
  finish(3,'35413d 39453e 43524a 33403d 273c40 263a3c 314343 273d41 30464c 28383b 384942 424b43');
  finish(4,'607273 738581 c6c5a6 c2bc99 b6b5a0 9ba58c 485a52 617064 87927c 647667 90a695 d3bf96 4b5b55 354b49 394f4c 384d48 52706a 3b5159 425358 3d514a bdc5ab 7c8475');
  finish(5,'fae8a6 78a8ad 437b8b f4dfa3 e6d5a4 bc5a41 302f2a 314d54 93b3b2 ce7053 d7dfcb');
  finish(6,'34464c 426369 327b82 52a5a0 f2ac43 e1853b 377d80 334c54 38484a 405b59 34736d 6c9c80 d7be83 d4ab6f 467b71 3e5755 d4ac75 bf9d70 4f8b80 50857a');
  const finishAtlas=[
    [.88,.00],[.44,.00],[.44,.01],[.82,.015],[.30,.70],[.125,.05],[.34,.20]
  ];
  function tile(T,bytes,size){
    const tex=new T.DataTexture(bytes,size,size,T.RGBAFormat);
    tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
    tex.generateMipmaps=true;tex.anisotropy=4;tex.needsUpdate=true;return tex;
  }
  function lightProbe(T){return {landWet:{value:0},landRim:{value:new T.Color()},landZenith:{value:new T.Color()}};}
  // A world-oriented sky/land probe follows the visible sky palette. Dielectrics
  // use grazing-angle Fresnel; polished metal also reflects at normal incidence.
  const probeGlsl=`
    uniform float landWet;uniform vec3 landRim,landZenith;
    vec3 reflectedLand(vec3 n,vec3 v,float rough){
      vec3 r=inverseTransformDirection(reflect(-v,n),viewMatrix);
      float ridge=.065+.095*sin(r.x*9.0+r.z*2.0)+.033*sin(r.z*21.0+r.x*9.0);
      float blur=.018+.32*rough;
      vec3 sky=mix(landRim,landZenith,smoothstep(.02,.66,r.y));
      return mix(landRim*.22,sky,smoothstep(ridge-blur,ridge+blur,r.y));
    }`;
  function gearMaterial(T,probe){
    const size=128,bytes=new Uint8Array(size*size*4);
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const i=(y*size+x)*4,a=rand((x>>1)+(y>>3)*256),b=rand(x+(y>>2)*256);
      bytes[i]=255*(.54*a+.32*b+.14*rand(x*5+y*113));
      bytes[i+1]=255*(.52*rand(x+y*133)+.48*rand((x>>1)+(y>>1)*145));
      bytes[i+2]=(x%8<2 || y%8<2)?64:195;bytes[i+3]=255;
    }
    const atlas=tile(T,bytes,size),mat=new T.MeshStandardMaterial({vertexColors:true});
    mat.userData.detailMap=atlas;
    mat.onBeforeCompile=sh=>{
      Object.assign(sh.uniforms,probe,{gearAtlas:{value:atlas}});
      sh.vertexShader='attribute vec3 finishData;varying vec3 vFinish;varying vec3 vGearPos;\n'+sh.vertexShader;
      sh.vertexShader=sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvGearPos=position;vFinish=finishData;');
      sh.fragmentShader='varying vec3 vFinish;varying vec3 vGearPos;uniform sampler2D gearAtlas;\n'+sh.fragmentShader;
      sh.fragmentShader=sh.fragmentShader.replace('void main() {',probeGlsl+'\nvoid main() {')
        .replace('#include <color_fragment>',`#include <color_fragment>
          vec2 coord=vec2(vGearPos.z+.47*vGearPos.x,vGearPos.y+.23*vGearPos.x);
          vec3 grain=texture2D(gearAtlas,coord*vec2(1.8,2.1)).rgb;
          float id=vFinish.z,coat=1.0-step(.4,abs(id-1.)),leather=1.0-step(.4,abs(id-2.));
          float rubber=1.0-step(.4,abs(id-3.)),glass=1.0-step(.4,abs(id-5.));
          diffuseColor.rgb*=1.+(grain.r-.5)*coat*.32+(grain.g-.5)*(rubber*.22+leather*.30)+(grain.b-.5)*.11*(1.-step(.4,id));`)
        .replace('#include <roughnessmap_fragment>',`float roughnessFactor=clamp(vFinish.x+.13*(grain.g-.5)-landWet*(.08+.11*rubber+.09*coat),.10,.96);`)
        .replace('#include <metalnessmap_fragment>','float metalnessFactor=vFinish.y;')
        .replace('#include <opaque_fragment>',`vec3 V=normalize(vViewPosition);
          float fres=pow(1.-max(0.,dot(normal,V)),5.);
          float mirror=(.027+.47*vFinish.y+.09*glass)+(.43+.32*glass)*fres;
          outgoingLight+=reflectedLand(normal,V,roughnessFactor)*mirror*(1.-roughnessFactor*.91);
          #include <opaque_fragment>`);
    };
    mat.customProgramCacheKey=()=>'land-gear-finish-3';return mat;
  }
  function modelKit(T,probe){
    const proto={
      box:new T.BoxGeometry(1,1,1),ball:new T.SphereGeometry(1,10,7),
      stone:new T.DodecahedronGeometry(1,0), cyl:new T.CylinderGeometry(1,1,1,12),
      pole:new T.CylinderGeometry(1,1,1,7), cone:new T.ConeGeometry(1,1,7),
      taper:new T.CylinderGeometry(.56,1,1,8), mesa:new T.CylinderGeometry(.77,1,1,8),
      tyre:new T.TorusGeometry(1,.22,6,18)
    };
    const mat=gearMaterial(T,probe),normalMatrix=new T.Matrix3(),nv=new T.Vector3();
    const color=new T.Color(),vert=new T.Vector3(),pos=new T.Vector3(),sc=new T.Vector3(),mat4=new T.Matrix4();
    const q=new T.Quaternion(),e=new T.Euler(),axis=new T.Vector3(0,1,0),dir=new T.Vector3();
    class Batch{
      constructor(actor=false){this.p=[];this.c=[];this.f=actor?[]:null;this.n=actor?[]:null;this.g=actor?null:[];}
      tri(a,b,c,col){color.set(col);this.p.push(...a,...b,...c);
        for(let i=0;i<3;i++)this.c.push(color.r,color.g,color.b);
        if(this.g){const g=meadowPaint.has(col)?3:groundPaint.has(col)?1:0;this.g.push(g,g,g);}
        if(this.f){const id=finishes.get(col)||0;
          T.Triangle.getNormal(pos.fromArray(a),sc.fromArray(b),vert.fromArray(c),nv);
          for(let i=0;i<3;i++){this.f.push(...finishAtlas[id],id);this.n.push(nv.x,nv.y,nv.z);}}}
      quad(a,b,c,d,col){this.tri(a,b,c,col);this.tri(a,c,d,col);}
      form(type,at,size,col,rot){
        const geom=proto[type],p=geom.attributes.position,index=geom.index;
        if(rot?.isQuaternion)q.copy(rot);else q.setFromEuler(e.set(...(rot||[0,0,0])));
        mat4.compose(pos.fromArray(at),q,sc.fromArray(size));color.set(col);
        const len=index?index.count:p.count,id=this.f?(finishes.get(col)||0):0,g=type==='stone'||type==='mesa'?2:0;
        if(this.f)normalMatrix.getNormalMatrix(mat4);
        for(let i=0;i<len;i++){vert.fromBufferAttribute(p,index?index.getX(i):i).applyMatrix4(mat4);
          this.p.push(vert.x,vert.y,vert.z);this.c.push(color.r,color.g,color.b);
          if(this.g)this.g.push(g);
          if(this.f){nv.fromBufferAttribute(geom.attributes.normal,index?index.getX(i):i).applyNormalMatrix(normalMatrix);
            this.n.push(nv.x,nv.y,nv.z);this.f.push(...finishAtlas[id],id);}}
      }
      box(at,size,col,rot){this.form('box',at,size,col,rot);}
      oval(at,size,col,rot){this.form('ball',at,size,col,rot);}
      rock(at,size,col,rot){this.form('stone',at,size,col,rot);}
      rod(a,b,r,col,type='pole'){
        dir.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);const len=dir.length();
        const quat=new T.Quaternion().setFromUnitVectors(axis,dir.normalize());
        this.form(type,[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],[r,len,r],col,quat);
      }
      mesh(surface){const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
        geo.setAttribute('color',new T.Float32BufferAttribute(this.c,3));
        if(this.f){geo.setAttribute('finishData',new T.Float32BufferAttribute(this.f,3));geo.setAttribute('normal',new T.Float32BufferAttribute(this.n,3));}
        else geo.computeVertexNormals();geo.computeBoundingSphere();
        if(surface){
          const uv=new Float32Array(this.p.length/3*2);
          const ns=geo.attributes.normal.array;
          for(let i=0,j=0;i<this.p.length;i+=3,j+=2){
            const vertex=i/3,wall=this.g[vertex]===2&&Math.abs(ns[i+1])<.58;
            const x=this.p[i],y=this.p[i+1],z=this.p[i+2];
            if(wall){const faceX=Math.abs(ns[i])>Math.abs(ns[i+2]);this.g[vertex]=faceX?4:5;
              uv[j]=(faceX?z:x)*.073;uv[j+1]=y*.073;
            }else {uv[j]=(x+y*.18)*.073;uv[j+1]=(z+y*.29)*.073;}
          }
          geo.setAttribute('uv',new T.BufferAttribute(uv,2));geo.setAttribute('groundKind',new T.Uint8BufferAttribute(this.g,1));
        }
        return new T.Mesh(geo,surface||mat);}
    }
    return {Batch,gear:mat};
  }
  function surfaceMaterial(T,k,probe){
    // One linear tile packs albedo, two slopes and depression depth. Mipmapping
    // averages the fine normals into a broad highlight at distance.
    const dim=256, data=new Uint8Array(dim*dim*4),height=new Float32Array(dim*dim);
    const noiseGrids=[4,8,16,32,64].map((n,q)=>Float32Array.from({length:n*n},(_,i)=>rand(i+q*891+337)));
    function value(u,v,oct){
      const n=4<<oct,xf=u*n,zf=v*n,ix=Math.floor(xf),iz=Math.floor(zf),grid=noiseGrids[oct];
      const at=(a,b)=>grid[((a%n+n)%n)+n*((b%n+n)%n)];
      const a=xf-ix,b=zf-iz,fx=a*a*(3-2*a),fz=b*b*(3-2*b);
      return (at(ix,iz)*(1-fx)+at(ix+1,iz)*fx)*(1-fz)+(at(ix,iz+1)*(1-fx)+at(ix+1,iz+1)*fx)*fz;
    }
    for(let y=0;y<dim;y++)for(let x=0;x<dim;x++){
      const u=x/dim,v=y/dim,broad=value(u,v,0),cloud=value(u+.13,v,2),grain=rand(y*dim+x);
      let shade,h,pool;
      if(k==='snowmobile'){
        const wave=.5+.5*Math.sin(tau*(7*u+2*v)+4.7*value(u,v,1));
        const fold=Math.pow(wave,6)*(.24+.76*cloud);
        shade=.85+.12*broad+.07*grain-.19*fold;
        h=fold*2.1+grain*.18+cloud*.28;pool=clamp(fold+.37*cloud,0,1);
      }else if(k==='horse'){
        const stubble=Math.pow(value(u*2+v,v,4),4);
        shade=.66+.23*broad+.14*cloud+.15*grain+.10*stubble;
        h=.45*stubble+.30*grain+.78*cloud;pool=clamp(.97-1.1*cloud+.28*broad,0,1);
      }else{
        const mineral=Math.pow(value(u,v,4),3),bed=value(u+.12,v,1);
        shade=.63+.21*broad+.19*bed+.15*grain+.19*mineral;
        h=mineral*.83+grain*.40+.47*bed;pool=clamp(1.53-1.17*cloud-.56*bed,0,1);
      }
      const i=y*dim+x;height[i]=h;data[4*i]=Math.min(255,shade*255);data[4*i+3]=pool*255;
    }
    for(let y=0;y<dim;y++)for(let x=0;x<dim;x++){
      const i=y*dim+x,dx=height[y*dim+(x+1)%dim]-height[y*dim+(x+dim-1)%dim];
      const dz=height[((y+1)%dim)*dim+x]-height[((y+dim-1)%dim)*dim+x];
      data[i*4+1]=128+clamp(dx*174,-124,124);data[i*4+2]=128+clamp(dz*174,-124,124);
    }
    const map=tile(T,data,dim);
    const mat=new T.MeshLambertMaterial({vertexColors:true,map});
    const snow=k==='snowmobile',rock=k==='offroad';
    const scans=!snow && typeof Image!=='undefined' && window.ParkScans;
    const scanKey=rock?'rock':'grass';
    mat.onBeforeCompile=sh=>{
      Object.assign(sh.uniforms,probe);
      if(scans){sh.uniforms.scanAlbedo={value:scans.texture(T,scanKey+'-diff')};
        sh.uniforms.scanNormal={value:scans.texture(T,scanKey+'-nor')};}
      sh.vertexShader='attribute float groundKind;varying float vGroundKind;\n'+sh.vertexShader;
      sh.vertexShader=sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvGroundKind=groundKind;');
      sh.fragmentShader=(scans?'uniform sampler2D scanAlbedo,scanNormal;\n':'')+'varying float vGroundKind;\n'+sh.fragmentShader;
      sh.fragmentShader=sh.fragmentShader.replace('void main() {',probeGlsl+'\nvoid main() {')
        .replace('#include <map_fragment>',`float range2=dot(vViewPosition,vViewPosition);
          vec2 luv=vMapUv+0.027*sin(vMapUv.yx*3.1);
          vec4 landA=texture2D(map,luv),landB=landA;
          if(range2<1600.)landB=texture2D(map,mat2(1.71,.67,-.67,1.71)*luv+vec2(.34,.19));
          float bed=step(.5,vGroundKind),rockFace=step(1.5,vGroundKind);
          float wet=landWet*bed*${snow?'(.15+.16*landA.a)':rock?'mix(smoothstep(.63,.88,landA.a)*.66,.54+.46*landA.a,rockFace)':'smoothstep(.61,.9,landA.a)*.57'};
          diffuseColor.rgb*=1.08*(.74*landA.r+.26*landB.r)*(1.-.24*wet);
          vec2 scanSlope=vec2(0.);
          ${scans?`if(range2<4900. && ${rock?'vGroundKind>1.5':'vGroundKind>2.5 && vGroundKind<3.5'}){
            vec2 scanUV=vMapUv*${rock?'6.9':'9.4'};vec3 realColor=texture2D(scanAlbedo,scanUV).rgb;
            float lum=dot(realColor,vec3(.2126,.7152,.0722));
            diffuseColor.rgb*=mix(vec3(1.),clamp(realColor*${rock?'3.6':'4.9'}+lum*.40,vec3(.36),vec3(1.72)),.80);
            vec2 nxy=texture2D(scanNormal,scanUV).xy*2.-1.;
            scanSlope=nxy*${rock?'.64':'.36'};
          }`:''}`)
        .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
          vec2 slope=(landA.gb-.502)*.57+(landB.gb-.502)*.20+scanSlope;
          vec3 basis=vGroundKind>4.5?vec3(slope.x,slope.y,0.):vGroundKind>3.5?vec3(0.,slope.y,slope.x):vec3(slope.x,0.,slope.y);
          vec3 delta=mat3(viewMatrix)*basis;
          normal=normalize(normal+(delta-normal*dot(delta,normal))*bed*(1.-wet*.78));`)
        .replace('#include <opaque_fragment>',`if(range2<2040. && bed>.5 ${snow?'':'&& wet>.015'}){
          vec3 V=normalize(vViewPosition);
          float rough=${snow?'.88-.30*landA.a':'mix(.85,.23,wet)'},ndv=max(.0,dot(normal,V));
          float mirror=${snow?'.015+.032*landA.a':'.005+.50*wet'}*(.11+.89*pow(1.-ndv,3.));
          outgoingLight+=reflectedLand(normal,V,rough)*mirror;
          #if NUM_DIR_LIGHTS > 0
          float nh=max(0.,dot(normal,normalize(directionalLights[0].direction+V)));
          outgoingLight+=directionalLights[0].color*pow(nh,mix(13.,130.,1.-rough))*
            ${snow?'(.027+.053*landA.a)':'(.012+.15*wet)'};
          #endif
        }
        #include <opaque_fragment>`);
    };
    mat.customProgramCacheKey=()=>'fallline-land-grain-'+k+(scans?'scan':'');return mat;
  }
  function winterRidge(T,texture){
    // Sample the collection's USGS 3DEP raster along a different transect from the ski trail.
    // The recessed foreground leaves the physical snowmobile course fully traversable.
    const survey=window.RidgeRelief, nx=132,nz=82,dx=6.2,dz=6.6;
    const pos=[],coverages=[],uv=[],indices=[];
    function height(x,d){
      const u=clamp(.470+x/1310,.01,.99),v=clamp(.818-d/1240,.01,.99);
      const h=survey?(survey.height(u,v)-3215)*.151:
        38+27*Math.sin(x*.037+d*.022)+17*Math.cos(x*.065-d*.051);
      const radius=Math.hypot(x,d*.44),q=clamp((radius-63)/123,0,1),blend=q*q*(3-2*q);
      return (-12-.025*d)*(1-blend)+(h+12*Math.sin(x*.018))*blend;
    }
    for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
      const x=(i-nx/2)*dx,d=(j-16)*dz,h=height(x,d);
      const xx=(height(x+2.4,d)-height(x-2.4,d))/4.8,zz=(height(x,d+2.4)-height(x,d-2.4))/4.8;
      const slope=Math.hypot(xx,zz),bands=Math.sin(h*.65+d*.071+.65*Math.sin(x*.081));
      const cover=clamp(1.03-slope*.63-xx*.20+.082*bands,-.04,1);
      pos.push(x,h,-d);coverages.push(cover);uv.push(x*.018,d*.018);
      if(i<nx&&j<nz){const a=j*(nx+1)+i,b=a+1,c=a+nx+2,e=c-1;indices.push(a,b,c,a,c,e);}
    }
    const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geometry.setAttribute('snowRetention',new T.Float32BufferAttribute(coverages,1));
    geometry.setIndex(indices);geometry.computeVertexNormals();
    const material=new T.MeshLambertMaterial({map:texture});
    material.onBeforeCompile=sh=>{
      sh.vertexShader='attribute float snowRetention;varying float cover;varying vec3 crag;\n'+sh.vertexShader;
      sh.vertexShader=sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncover=snowRetention;crag=position;');
      sh.fragmentShader='varying float cover;varying vec3 crag;\n'+sh.fragmentShader;
      sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',[
        'vec2 wall=vec2(crag.x+.63*crag.z,crag.y+.18*crag.z);',
        'float frost=(texture2D(map,wall*.031).r-.85)*4.9;',
        'float flakes=(texture2D(map,wall*.123+vec2(.39,.16)).r-.85)*3.6;',
        'float ledge=.5+.5*sin(wall.y*.50+wall.x*.078+1.6*frost+flakes);',
        'float shadowBand=smoothstep(.63,.94,ledge);',
        'float mask=smoothstep(.46,.67,cover+.55*frost+.20*flakes-.088*shadowBand);',
        'vec3 granite=mix(vec3(.17,.230,.252),vec3(.40,.46,.465),clamp(.57+frost+flakes*.34,0.0,1.0))*(1.0-.26*shadowBand);',
        'vec3 powder=vec3(.86,.92,.92)*(.94+.10*flakes+.07*frost);',
        'diffuseColor.rgb*=mix(granite,powder,mask);'
      ].join('\n'));
    };
    material.customProgramCacheKey=()=>'land-stratified-pass';
    return new T.Mesh(geometry,material);
  }
  function canopyAtlas(T){
    const cv=document.createElement('canvas');cv.width=cv.height=160;
    const g=cv.getContext('2d'),pal=['#537345','#647e43','#789347','#8eab56','#a6b95c','#bfca72'];
    for(let j=0;j<430;j++){
      const angle=tau*rand(j*7+2),r=Math.sqrt(rand(j*7+3)),x=78+Math.cos(angle)*r*64,y=80+Math.sin(angle)*r*56;
      const light=clamp((1-r*.38)*.27+(1-y/160)*.49+(1-x/160)*.12+rand(j*7+4)*.31,0,.99);
      const radius=(1-r*.43)*(4.8+rand(j*7+5)*7.9);
      g.fillStyle=pal[Math.floor(light*pal.length)];g.beginPath();g.ellipse(x,y,radius,radius*(.53+.27*rand(j+64)),angle+.56,0,tau);g.fill();
    }
    const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex;
  }
  function canopy(leaves,p,w,h,seed){
    for(let j=0;j<3;j++){
      const angle=seed*1.49+j*Math.PI/3,dx=Math.cos(angle)*w,dz=Math.sin(angle)*w;
      const [x,y,z]=p,low=y-h,high=y+h;
      const a=[x-dx,low,z-dz],b=[x+dx,low,z+dz],c=[x+dx,high,z+dz],d=[x-dx,high,z-dz];
      leaves.xyz.push(...a,...b,...c,...a,...c,...d);leaves.uv.push(0,0,1,0,1,1,0,0,1,1,0,1);
      const gain=.78+.22*rand(j+seed);for(let q=0;q<6;q++)leaves.rgb.push(gain,gain,gain);
    }
  }
  function pine(b,p,h,snow){
    const [x,y,z]=p;b.rod([x,y,z],[x,y+h*.87,z],h*.049,snow?'#62584c':'#605842');
    for(let i=0;i<3;i++){
      const r=h*(.30-i*.060),ht=h*(.54-i*.058),yy=y+h*(.35+i*.215);
      b.form('cone',[x,yy,z],[r,ht,r*.93],i%2?'#3b665d':'#3d7364',[0,i*.53,0]);
      if(snow)b.form('cone',[x,yy+ht*.13,z],[r*.80,ht*.78,r*.75],i===1?'#bdd8d7':'#e3eee7',[0,i*.53,0]);
    }
  }
  function birch(b,p,h,n,leaves){
    const [x,y,z]=p, tilt=(rand(n+.2)-.5)*.7;
    b.rod([x,y,z],[x+tilt,y+h*.81,z],h*.040,'#e9dcc1');
    for(let i=0;i<3;i++)b.box([x+tilt*i*.25,y+h*(.15+.16*i),z+.02],[h*.072,.10,h*.067],'#655f47',[0,i*.9,.13]);
    for(let i=0;i<5;i++){
      const a=i*2.40+n,dx=Math.sin(a)*h*.235, dz=Math.cos(a)*h*.19;
      b.rod([x+tilt*.5,y+h*.48,z],[x+dx,y+h*.78,z+dz],h*.023,'#b3a886');
      const yy=y+h*(.74+.13*(i%3)/2);
      const crown=[x+dx+tilt,yy,z+dz],small=leaves?.62:1;
      b.rock(crown,[h*.247*small,h*.235*small,h*.217*small],['#64814a','#73904d','#8d9d53','#759047','#859b52'][i],[0,n+i,0]);
      if(leaves)canopy(leaves,crown,h*.31,h*.29,n+i);
      else b.rock([x+dx*1.22+tilt-h*.05,yy+h*.086,z+dz],[h*.178,h*.156,h*.16],i%2?'#b4b96a':'#93a75b',[.18,n+i*3,.26]);
    }
  }
  function cactus(b,p,h){
    const [x,y,z]=p;b.rod([x,y,z],[x,y+h,z],h*.075,'#527667');b.oval([x,y+h,z],[h*.075,h*.071,h*.075],'#648372');
    for(const side of [-1,1]){const yy=y+h*(side===1?.37:.60),xx=x+side*h*.20;
      b.rod([x,yy,z],[xx,yy+h*.10,z],h*.048,'#587b67');b.rod([xx,yy+h*.08,z],[xx,yy+h*.28,z],h*.050,'#648572');}
  }
  function cabin(b,p,kind){
    const [x,y,z]=p,snow=kind==='snowmobile';
    b.box([x,y+1.1,z],[3.7,2.2,4.6],snow?'#497479':'#a65641');
    for(const side of [-1,1]){
      b.box([x+side*.95,y+2.58,z],[2.32,.19,5.05],snow?'#d6e5dd':'#654d40',[0,0,side*-.37]);
      b.box([x+side*1.08,y+1.31,z+2.31],[.63,.65,.05],'#d4bd7c');
      b.box([x+side*1.08,y+1.32,z+2.34],[.47,.48,.025],'#496b71');
    }
    b.box([x,y+.74,z+2.32],[.67,1.48,.07],snow?'#ca7547':'#ead7af');
    b.box([x+1.14,y+2.77,z-.6],[.34,1.09,.35],'#685448');
  }
  function landscape(b,kind,start,end,winter){
    const colors=roadColors[kind],xs=[-105,-60,-35,-20,-12,-8,-6,-3,0,3,6,8,12,20,35,60,105];
    for(let d=start;d<end;d+=4){
      const next=Math.min(end,d+4);
      for(let i=0;i<xs.length-1;i++){
        const a=xs[i],z=xs[i+1],mid=(a+z)/2;
        let color;
        if(Math.abs(mid)<7.5)color=kind==='snowmobile'?(Math.abs(mid)<4.5?colors[1]:colors[2]):
          kind==='horse'?(Math.abs(mid)<4.5?colors[3]:colors[2]):(Math.abs(mid)<4.5?colors[2]:colors[3]);
        else color=colors[rand(Math.floor(d/16)*17+i)<.40?0:Math.abs(mid)>30?5:1];
        b.quad(point(kind,d,a),point(kind,d,z),point(kind,next,z),point(kind,next,a),color);
      }
      for(const sign of [-1,1]){
        const x=sign*(kind==='horse'?2.25:2.8)+.33*Math.sin(d*.075),delta=kind==='snowmobile'?.17:.31;
        const mark=kind==='snowmobile'?'#bfd4d6':kind==='horse'?'#a29161':'#b5764b';
        b.quad(point(kind,d,x,.021),point(kind,d,x+delta,.021),point(kind,next,x+delta,.021),point(kind,next,x,.021),mark);
      }
    }
    for(let d=start+2;d<end;d+=9){
      const id=Math.floor(d);
      for(const side of [-1,1]){
        const n=id*5+side,dd=d+rand(n)*5,xx=side*(10+rand(n+1)*16), p=point(kind,dd,xx);
        if(kind==='snowmobile'){
          if(side>0||rand(n+.2)>.53){
            const height=3+rand(n+2)*5;
            if(winter)window.RidgeAlpine.conifer(winter.bark,winter.leaves,p,height,Math.abs(n));
            else pine(b,p,height,true);
          }
          else b.rock(p,[1.65,.6,1.02],rand(n+.4)>.5?'#acbfc2':'#a3b9bd',[0,n,0]);
          if(n%3===0){
            const ridge=point(kind,dd,side*(28+rand(n+6)*22)),r=2+rand(n+9)*3;
            b.rock(ridge,[r*1.8,r*.71,r*.94],'#80969a',[.12,n,.18]);
            b.rock([ridge[0]-.37,ridge[1]+r*.34,ridge[2]],[r*1.59,r*.46,r*.83],'#d6e4e2',[.12,n,.18]);}
        }else if(kind==='horse'){
          if(rand(n+.3)>.29)birch(b,p,3.3+3.2*rand(n+2),n,winter?.leaves);
          else b.rock(p,[1,.5,.7],'#799554',[0,n,0]);
          if(side===1 && id%3===0){
            const a=point(kind,dd,9.2),c=point(kind,dd+4.9,9.2);
            for(const pt of [a,c])b.box([pt[0],pt[1]+.52,pt[2]],[.12,1.05,.12],'#8b724b');
            for(const h of [.37,.79])b.rod([a[0],a[1]+h,a[2]],[c[0],c[1]+h,c[2]],.053,'#c9ad79');
          }
        }else{
          if(rand(n+.3)>.65)cactus(b,p,1.4+1.8*rand(n+6));
          else b.rock(p,[1.5,.86+rand(n),1.26],n%2?'#a15f44':'#b47755',[0,n,0]);
          if(n%3===0){
            const mesa=point(kind,dd,side*(28+rand(n+1)*20)),h=5+rand(n+2)*7;
            b.form('mesa',[mesa[0],mesa[1]+h*.37,mesa[2]],[8,h*1.24,8],'#a35d45',[0,n,0]);
            b.form('mesa',[mesa[0],mesa[1]+h*.94,mesa[2]],[6.45,h*.21,6.38],'#cb8d63',[0,n,0]);
            for(const [level,radius,shade] of [[.23,7.73,'#9e664c'],[.42,7.38,'#c18b64'],[.68,6.94,'#925e49']]){
              b.form('mesa',[mesa[0],mesa[1]+h*level,mesa[2]],[radius,h*.048,radius],shade,[0,n,0]);}
          }
        }
      }
      vergeDetail(b,kind,d,id);
      for(let j=0;j<3;j++){
        const ln=(rand(id*3+j)*2-1)*8,dd=d+rand(id+j+7)*6,p=point(kind,dd,ln,.028);
        if(kind==='snowmobile')b.quad(p,point(kind,dd+.12,ln+.54,.031),point(kind,dd+.18,ln+.61,.031),point(kind,dd+.06,ln+.02,.031),'#ccddde');
        else b.rock(p,[.055+rand(id+j)*.10,.035,.075],kind==='horse'?'#90885b':'#a87351',[0,j+id,0]);
      }
    }
    if(kind!=='offroad' && Math.floor((start+64)/144)>Math.floor(start/144)){
      cabin(b,point(kind,start+24,kind==='horse'?-16:17),kind);
    }
  }
  function vergeDetail(b,k,d,id){
    if(k==='horse'){
      for(let j=0;j<23;j++){
        const n=id*31+j,sg=j%2?1:-1,ln=sg*(4.1+rand(n)*9.0),dd=d+rand(n+1.5)*8.5;
        const [x,y,z]=point(k,dd,ln,.035),h=.10+rand(n+3)*.27;
        for(let blade=0;blade<3;blade++){
          const shift=(blade-1)*.064,yy=h*(.73+.24*rand(n+blade));
          b.tri([x+shift-.034,y,z],[x+shift+.035,y,z],[x+shift+.052*sg,y+yy,z-.036],blade%2?'#84944f':'#76864d');
          b.tri([x+shift+.035,y,z],[x+shift-.034,y,z],[x+shift+.052*sg,y+yy,z-.036],'#8d9a54');
        }
        if(j%4===0){const tint=j%3?'#e4c66e':'#e8e0bb';
          for(let q=0;q<3;q++){const off=(q-1)*.074;b.rock([x+off,y+h*(.85+.15*(q%2)),z+off*.32],[.048,.029,.045],tint);}}
      }
    }else if(k==='snowmobile'){
      for(let j=0;j<9;j++){
        const n=id*17+j,dd=d+rand(n+1)*8,ln=(rand(n)-.5)*19,l=.56+rand(n+4)*2.3;
        b.quad(point(k,dd,ln,.042),point(k,dd+.19,ln+l*.50,.043),point(k,dd+.34,ln+l,.045),
          point(k,dd+.22,ln+l*.39,.044),j%3?'#b8cfd3':'#e1e8e5');
      }
      for(let j=0;j<10;j++){
        const dd=d+.16+j*.43,ln=1.64+.32*Math.sin(dd*.075);
        b.quad(point(k,dd,ln-.28,.039),point(k,dd+.08,ln+.28,.039),point(k,dd+.14,ln+.27,.039),point(k,dd+.06,ln-.27,.039),'#b4cbce');
      }
    }else{
      for(let j=0;j<19;j++){
        const n=id*47+j,sg=j%2?1:-1,dd=d+rand(n+3)*8,ln=sg*(2.8+rand(n+2)*8.7);
        const r=.042+rand(n)*.15;b.rock(point(k,dd,ln,.038),[r*(1+rand(n+1)),r*.56,r],j%3?'#8c684f':'#c59067',[0,n,0]);
      }
      for(let j=0;j<7;j++)for(const sg of [-1,1]){
        const dd=d+j*.59,ln=sg*2.8+.33*Math.sin(dd*.075);
        b.quad(point(k,dd,ln-.145,.039),point(k,dd+.10,ln+.16,.039),point(k,dd+.18,ln+.155,.039),point(k,dd+.073,ln-.14,.039),'#aa724d');
      }
    }
  }
  function post(b,k,d,x,h,main,color){
    const p=point(k,d,x);b.rod(p,[p[0],p[1]+h,p[2]],.071,main);
    b.rod([p[0],p[1]+h*.65,p[2]],[p[0],p[1]+h*.87,p[2]],.074,color);
    return p;
  }
  function arrow(b,k,d,x,col){
    b.quad(point(k,d,x-.72,.05),point(k,d+.48,x,.05),point(k,d+.74,x,.05),point(k,d+.19,x-.72,.05),col);
    b.quad(point(k,d+.48,x,.05),point(k,d,x+.72,.05),point(k,d+.19,x+.72,.05),point(k,d+.74,x,.05),col);
  }
  function obstacle(b,k,f,i){
    const [,d,x]=f,w=halfWidth(k);
    if(k==='horse'){
      const h=.66+.06*(i%3),L=point(k,d,x-w),R=point(k,d,x+w);
      for(const sign of [-1,1]){
        const p=point(k,d,x+sign*w);
        for(const off of [0,sign*.63])b.box([p[0]+off,p[1]+.62,p[2]],[.14,1.24,.19],'#eee5ce');
        b.box([p[0]+sign*.32,p[1]+.34,p[2]],[.74,.12,.14],'#668253');
        b.rod([p[0],p[1]+1.1,p[2]],[p[0]+.61*sign,p[1]+.37,p[2]],.056,'#e5dab9');
        b.box([p[0],p[1]+1.27,p[2]],[.20,.14,.20],sign<0?'#e9e0c7':'#ce6047');
        for(let j=0;j<3;j++)b.rock([p[0]+sign*(.35+j*.25),p[1]+.18,p[2]+.35],[.25,.22,.26],j%2?'#be8359':'#e7c465');
      }
      if(i%3===0){
        const [bx,by,bz]=point(k,d+2.2,x+6.5);
        for(const j of [-1,1])for(const m of [-1,1]){
          b.rod([bx+j*.88,by,bz+m*.64],[bx+j*.88,by+1.91,bz+m*.64],.046,'#8c7953');}
        b.box([bx,by+1.85,bz],[2.11,.11,1.63],'#f2e6b6');
        for(let j=0;j<5;j++)b.box([bx-.86+j*.43,by+1.918,bz],[.26,.034,1.61],'#597e70');
        b.box([bx,by+.79,bz-.17],[1.44,.10,.67],'#8f7050');
        b.oval([bx+.07,by+1.04,bz-.31],[.16,.28,.14],'#c67c50');
        b.oval([bx+.07,by+1.37,bz-.34],[.121,.129,.111],'#c99570');
        b.oval([bx+.07,by+1.45,bz-.34],[.137,.053,.121],'#49685c');
        for(let j=0;j<3;j++){const hp=point(k,d+1+j*.88,x-6.5);
          b.box([hp[0],hp[1]+.30,hp[2]],[1.0,.59,.72],j%2?'#c9a660':'#b59854',[0,.17*j,0]);
          b.box([hp[0],hp[1]+.31,hp[2]],[.069,.61,.75],'#ae894e',[0,.17*j,0]);}
      }
      for(const hh of [h*.46,h]){b.rod([L[0],L[1]+hh,L[2]],[R[0],R[1]+hh,R[2]],.085,'#ac6c49');
        for(let j=0;j<5;j++){const xx=x-w+.65+j*.89;const a=point(k,d,xx,hh),c=point(k,d,xx+.26,hh);b.rod(a,c,.087,'#e9d5ac');}}
    }else if(k==='snowmobile'){
      for(const delta of [0,span(k)]){
        for(const sign of [-1,1]){
          const p=post(b,k,d+delta,x+sign*w,2.37,'#df693e','#f8e6a7');
          const dz=delta===0?.12:.05;b.quad([p[0],p[1]+2.27,p[2]+dz],[p[0]+sign*.62,p[1]+2.11,p[2]+dz],
            [p[0]+sign*.52,p[1]+1.83,p[2]+dz],[p[0],p[1]+1.88,p[2]+dz],delta===0?'#f07a3e':'#83a9a3');
        }
      }
      for(let j=0;j<6;j++){
        const at=d+1+j*2.03;
        b.quad(point(k,at,x-w,.04),point(k,at+.32,x+w,.052),point(k,at+.9,x+w,.07),point(k,at+.60,x-w,.07),j%2?'#a1c9d1':'#b1d3d9');
        for(const sign of [-1,1])b.rock(point(k,at+.68,x+sign*(w+.2),.08),[.70,.24,.94],'#dce9e5',[0,j,0]);
      }
      arrow(b,k,d-4.4,x,'#85aab3');
    }else{
      for(const delta of [0,span(k)])for(const sign of [-1,1]){
        const p=post(b,k,d+delta,x+sign*w,1.36,'#384d47','#ebc76a');
        b.box([p[0],p[1]+1.08,p[2]],[.40,.19,.15],delta===0?'#e5bc64':'#7d9a77');
      }
      for(let j=0;j<5;j++){
        const ln=x+(j%2?-.82:.82),at=d+1.0+j*2.23;
        b.rock(point(k,at,ln,.17),[.76,.52,.97],j%2?'#8f674f':'#9c7052',[0,j*.56+.17,0]);
        b.rock(point(k,at+.41,ln+(j%2?-.48:.49),.065),[.44,.28,.52],'#ac805b',[0,j,0]);
      }
      arrow(b,k,d-3.6,x,'#dfba78');
    }
  }
  function finishArch(b,k,length){
    const L=point(k,length,-5),R=point(k,length,5);
    for(const p of [L,R])b.box([p[0],p[1]+1.85,p[2]],[.28,3.7,.30],k==='horse'?'#725b40':'#415b59');
    for(let i=0;i<18;i++)for(let j=0;j<2;j++){
      const xx=-5+(i+.5)*10/18,p=point(k,length,xx,3.42+j*.22);
      b.box(p,[.56,.22,.2],(i+j)%2?'#31454a':'#f0e2c6');
    }
  }

  function solid(Batch,fn){const b=new Batch(true);fn(b);return b.mesh();}
  function shell(b,sections,paints){
    const rings=sections.map(([z,w,y,h])=>[
      [-w*.72,y-h,z],[w*.72,y-h,z],[w,y-.16*h,z],[w*.78,y+h*.66,z],
      [w*.38,y+h,z],[-w*.38,y+h,z],[-w*.78,y+h*.66,z],[-w,y-.16*h,z]
    ]);
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<8;j++){
      const n=(j+1)%8;b.quad(rings[i][j],rings[i][n],rings[i+1][n],rings[i+1][j],paints[j]);
    }
    const a=rings[0],c=rings[rings.length-1];
    for(let i=1;i<7;i++){b.tri(a[0],a[i+1],a[i],paints[3]);b.tri(c[0],c[i],c[i+1],paints[0]);}
  }
  function pilot(Batch,horse=false){
    return solid(Batch,b=>{
      const coat=horse?'#394f43':'#f2b64f',shade=horse?'#2c413d':'#cd6c3c',pants=horse?'#d0b58c':'#324854';
      b.oval([0,.04,.03],[.20,.255,.151],coat,[-.23,0,0]);
      b.oval([0,.252,-.064],[.078,.080,.077],'#c99068');
      b.oval([0,.358,-.081],[.128,.151,.129],horse?'#ac7855':'#374951');
      b.oval([0,.423,-.067],[.143,.108,.151],horse?'#293b37':'#eee2bc');
      b.box([0,.385,-.192],[.201,.029,.094],horse?'#273c38':'#d69835',[-.13,0,0]);
      if(horse){
        b.box([0,.113,.136],[.116,.094,.012],'#dbcfac');
        b.box([0,.113,.144],[.018,.063,.007],'#4d604b');
        for(const sign of [-1,1])b.rod([sign*.102,.396,-.060],[sign*.075,.283,-.125],.009,'#534d3f');
      }
      if(!horse){b.oval([0,.348,-.174],[.116,.050,.052],'#437b8b');b.box([0,.408,.075],[.072,.031,.020],'#dd7347');}
      else b.box([0,.18,.125],[.19,.043,.026],'#8a9e76');
      for(const side of [-1,1]){
        b.rod([side*.066,.24,.094],[side*.123,-.077,.161],.012,horse?'#8a9e76':'#615e50');
        b.rod([side*.133,.054,.13],[side*.143,.026,.122],.009,'#bdc5ab');
        b.box([side*.177,.142,.047],[.015,.062,.066],horse?'#c2ac76':'#e9ddab',[.13,0,side*.16]);
        b.rod([side*.143,.191,-.013],[side*.228,.087,-.134],.061,coat);
        b.rod([side*.228,.087,-.134],[side*(horse?.16:.242),.02,-.324],.050,shade);
        b.oval([side*(horse?.16:.242),.021,-.327],[.055,.047,.062],'#2a3839');
        b.rod([side*.123,-.098,.044],[side*(horse?.234:.25),-.248,-.199],.085,pants);
        b.rod([side*(horse?.234:.25),-.248,-.199],[side*(horse?.254:.245),-.495,-.092],.061,horse?'#3c352e':'#34454b');
        b.oval([side*(horse?.254:.245),-.505,-.137],[.077,.060,.125],'#28383b');
      }
    });
  }
  function sled(T,Batch){
    const root=new T.Group(),body=new T.Group(),front=[];root.add(body);
    body.add(solid(Batch,b=>{
      // Long continuous rear track, bogie wheels, belt lugs and two independent front runners.
      b.box([0,.245,.43],[.46,.33,1.02],'#273c40');
      for(const z of [-.10,.95])b.form('cyl',[0,.245,z],[.173,.46,.173],'#263a3c',[0,0,Math.PI/2]);
      for(const sign of [-1,1])for(const z of [-.07,.20,.49,.75,.94]){
        b.form('cyl',[sign*.239,.230,z],[.116,.025,.116],'#607273',[0,0,Math.PI/2]);
        b.form('cyl',[sign*.254,.23,z],[.057,.013,.057],'#304750',[0,0,Math.PI/2]);
      }
      for(let j=0;j<13;j++){b.box([0,.069,-.07+j*.083],[.50,.032,.040],'#314343');
        if(j>7)b.box([0,.417,-.07+j*.083],[.49,.022,.035],'#273d41');}
      shell(b,[[-1.24,.16,.52,.064],[-1.11,.38,.57,.14],[-.82,.48,.65,.208],[-.43,.45,.71,.23],[-.21,.34,.65,.20],[.19,.30,.54,.13],[.88,.29,.48,.08]],
        ['#34464c','#426369','#327b82','#52a5a0','#f2ac43','#e1853b','#377d80','#334c54']);
      for(const s of [-1,1]){
        b.box([s*.22,.686,-1.065],[.163,.047,.07],'#fae8a6',[-.30,s*.22,0]);
        b.box([s*.222,.684,-1.077],[.171,.057,.039],'#304b50',[-.29,s*.20,0]);
        for(let j=0;j<3;j++)b.oval([s*(.177+j*.044),.687,-1.103],[.021,.018,.010],j===1?'#fae8a6':'#d7dfcb');
        b.rod([s*.343,.672,-1.02],[s*.423,.812,-.60],.019,'#e6dbad');
        for(let i=0;i<3;i++)b.box([s*.443,.673,-.70+i*.072],[.035,.107,.035],'#304b50',[.34,0,s*.16]);
        b.box([s*.337,.42,.18],[.182,.049,.74],'#738581');
        for(let j=0;j<6;j++)b.box([s*.34,.448,-.095+j*.096],[.12,.015,.028],'#354b51');
        b.rod([s*.27,.59,-.64],[s*.50,.22,-.70],.025,'#c6c5a6');
        b.rod([s*.25,.52,-.99],[s*.48,.196,-.71],.029,'#617064');
        b.rod([s*.26,.50,-.38],[s*.48,.196,-.71],.029,'#617064');
        b.rod([s*.38,.49,-.698],[s*.466,.275,-.708],.057,'#43524a');
        for(let j=0;j<3;j++)b.rod([s*(.399+j*.019),.452-j*.047,-.702],[s*(.406+j*.019),.434-j*.047,-.703],.060,'#b6b5a0');
        b.rod([s*.408,.753,-.68],[s*.354,.741,-.39],.014,'#d7dfcb');
      }
      b.oval([0,.667,.181],[.275,.126,.39],'#2d414a');
      b.box([0,.58,.69],[.52,.065,.32],'#4b6265');
      b.box([0,.679,.714],[.388,.15,.25],'#d07942');b.box([0,.685,.716],[.064,.16,.26],'#5d6155');
      b.box([0,.99,-.434],[.51,.217,.034],'#78a8ad',[-.40,0,0]);
      b.rod([-.248,1.081,-.474],[.248,1.081,-.474],.012,'#93b3b2');
      b.box([0,.932,-.35],[.162,.086,.059],'#30464c',[-.36,0,0]);
      b.box([0,.950,-.315],[.122,.049,.008],'#93b3b2',[-.36,0,0]);
      for(let j=0;j<3;j++)b.box([-.039+j*.033,.952,-.307],[.016,.027,.008],'#425358',[-.36,0,0]);
      b.rod([0,.73,-.24],[0,.95,-.39],.035,'#3b5159');b.rod([-.28,.944,-.40],[.28,.944,-.40],.024,'#425358');
    }));
    for(const side of [-1,1]){
      const rail=solid(Batch,b=>{
        const pts=[[0,.074,.36],[0,.042,.20],[0,.035,-.25],[0,.072,-.49],[0,.153,-.62],[0,.204,-.66]];
        for(let i=0;i<pts.length-1;i++){
          const a=pts[i],z=pts[i+1],w=i<3?.084:i===3?.071:.047;
          const A=[-w,a[1],a[2]],B=[w,a[1],a[2]],C=[w,z[1],z[2]],D=[-w,z[1],z[2]];
          b.quad(A,B,C,D,'#30464c');b.rod(a,z,.034,'#273d41');}
        b.rod([0,.088,-.44],[0,.231,-.562],.016,'#d69835');
        b.rod([0,.231,-.562],[0,.199,-.651],.016,'#d69835');
        b.rod([0,.087,-.45],[0,.19,-.59],.020,'#e5a542');
        b.rod([0,.06,0],[0,.285,-.03],.041,'#c2bc99');
      });rail.position.set(side*.48,0,-.68);front.push(rail);root.add(rail);
    }
    const person=pilot(Batch);body.add(person);person.position.set(0,.916,-.053);
    return {root,pads:front,hidePilot(v){person.visible=!v;},update(s){
      body.rotation.x=(s.air||0)*.23+(s.landBoost>0?.04:0);
      body.rotation.z=-s.lean*.09;person.rotation.set(-.06-(s.fast?.13:0),0,-s.lean*.21);
      for(const rail of front)rail.rotation.y=-s.lean*.28;
    }};
  }
  function horseModel(T,Batch){
    const root=new T.Group(),frame=new T.Group(),head=new T.Group(),legs=[];root.add(frame);frame.add(head);
    frame.add(solid(Batch,b=>{
      const coat='#965438',heavy='#82482f',mane='#443a32';
      b.oval([0,1.24,.04],[.343,.408,.707],coat,[-.045,0,0]);
      b.oval([0,1.24,.457],[.333,.421,.365],heavy);
      b.oval([0,1.31,-.443],[.310,.449,.329],coat);
      b.oval([0,1.57,-.635],[.218,.475,.231],coat,[-.48,0,0]);
      for(let i=0;i<6;i++)b.oval([0,1.49+i*.079,-.48-i*.046],[.091,.11,.116],mane,[-.5,0,0]);
      b.oval([0,1.566,.075],[.324,.116,.350],'#d3b67c');
      b.oval([0,1.574,.064],[.311,.116,.342],'#405c53');
      for(const sign of [-1,1]){
        b.oval([sign*.315,1.473,.11],[.031,.109,.198],'#4d6152',[-.06,0,.05*sign]);
        b.rod([sign*.321,1.428,-.027],[sign*.322,1.421,.225],.015,'#d6b77e');
        for(let j=0;j<4;j++){
          const z=-.04+j*.076;
          b.rod([sign*.333,1.455,z],[sign*.335,1.51,z+.055],.006,'#9e946b');
        }
        for(let j=0;j<3;j++){
          b.oval([sign*(.301+j*.001),1.30+j*.068,.48-j*.043],[.022,.048,.054],j===1?'#aa6947':'#9d5d40');
        }
      }
      b.oval([0,1.636,.05],[.249,.099,.263],'#654630');
      b.box([0,1.77,.214],[.33,.054,.072],'#70513a');
      for(const side of [-1,1]){
        b.rod([side*.312,1.42,-.032],[side*.315,1.057,-.005],.035,'#69533e');
        b.rod([side*.239,1.63,.18],[side*.287,1.09,-.04],.014,'#50473b');
        b.box([side*.298,1.05,-.06],[.095,.021,.112],'#b6b5a0');
        b.rod([side*.30,1.05,-.117],[side*.283,1.127,-.057],.009,'#b6b5a0');
        b.rod([side*.30,1.05,.002],[side*.283,1.127,-.057],.009,'#b6b5a0');
      }
    }));
    head.position.set(0,1.85,-.79);
    head.add(solid(Batch,b=>{
      b.oval([0,.074,-.10],[.167,.230,.236],'#9a5939',[-.24,0,0]);
      b.oval([0,-.038,-.29],[.137,.138,.245],'#a36142',[-.25,0,0]);
      b.oval([0,-.094,-.446],[.129,.108,.099],'#684b3d');
      b.box([0,.105,-.276],[.050,.207,.032],'#d8ba93',[-.63,0,0]);
      for(const side of [-1,1]){
        b.form('cone',[side*.077,.307,-.005],[.055,.224,.058],'#75442f',[-.25,0,side*-.22]);
        b.oval([side*.147,.106,-.14],[.024,.033,.041],'#302f2a');
        b.rod([side*.144,.184,-.053],[side*.132,-.057,-.329],.014,'#4d4638');
        b.rod([side*.131,-.064,-.308],[side*.106,-.074,-.445],.014,'#594938');
        b.form('tyre',[side*.145,-.071,-.31],[.035,.035,.029],'#bdc5ab',[0,Math.PI/2,0]);
        b.oval([side*.17,.111,-.151],[.005,.008,.009],'#d7dfcb');
        b.oval([side*.086,-.087,-.512],[.026,.024,.014],'#3f372e');
      }
    }));
    const tail=solid(Batch,b=>{
      b.rod([0,.005,.006],[0,-.16,.095],.103,'#513e32','taper');
      for(let j=-2;j<=2;j++){
        const a=j*.028,tip=[a*1.21,-.56-.042*(2-Math.abs(j)),.21+.014*j];
        const mid=[a,-.27,.135+.012*j];
        b.rod([a*.55,-.078,.059],mid,.050,j%2?'#584333':'#493b32');
        b.rod(mid,tip,.043,j%2?'#4c3d31':'#584537','taper');
      }
    });tail.position.set(0,1.44,.73);frame.add(tail);
    for(let i=0;i<4;i++){
      const a=solid(Batch,b=>{b.form('taper',[0,.5,0],[.123,1,.129],i<2?'#97563b':'#8d5034');});
      const lower=solid(Batch,b=>{b.form('taper',[0,.5,0],[.069,1,.071],i===1?'#ccb594':'#75513b');});
      const hoof=solid(Batch,b=>{b.oval([0,.051,-.028],[.082,.073,.124],'#473f37');
        b.oval([0,.016,-.037],[.080,.021,.111],'#393e39');});
      root.add(a,lower,hoof);legs.push({a,lower,hoof});
    }
    const person=pilot(Batch,true);person.position.set(0,1.82,.028);frame.add(person);
    const reins=[-1,1].map(side=>{const line=solid(Batch,b=>b.form('cyl',[0,.5,0],[.008,1,.008],'#514235'));root.add(line);return line;});
    const A=new T.Vector3(),B=new T.Vector3(),C=new T.Vector3(),D=new T.Vector3(),axis=new T.Vector3(0,1,0);
    function link(mesh,a,b){D.subVectors(b,a);mesh.position.copy(a);mesh.scale.y=D.length();mesh.quaternion.setFromUnitVectors(axis,D.normalize());}
    return {root,pads:legs.map(leg=>leg.hoof),hidePilot(v){person.visible=!v;},update(s){
      const phase=s.landGait||0,air=clamp(s.air||0,0,1),pace=(s.speed||8)/11;
      frame.position.y=.040*Math.sin(phase*2)*pace+.067*air;
      frame.rotation.x=.044*Math.cos(phase)*pace-.085*air;
      frame.rotation.z=-s.lean*.055;frame.updateMatrix();
      head.rotation.x=.048*Math.sin(phase)+.110*air;head.updateMatrix();
      tail.rotation.set(.15+.12*Math.cos(phase)+.23*air,0,.17*Math.sin(phase*.7));
      person.rotation.x=-.17*air-.043*Math.sin(phase);person.rotation.z=-s.lean*.10;person.updateMatrix();
      for(let i=0;i<4;i++){
        const leg=legs[i],side=i%2?1:-1,fore=i<2,z=fore?-.43:.49;
        const angle=phase+[0,2.45,3.67,5.28][i],lift=Math.max(0,Math.sin(angle))*.28*pace;
        A.set(side*.206,1.21,z).applyMatrix4(frame.matrix);
        C.set(side*.195,.015+lift+air*(fore?.42:.31),z+.32*Math.cos(angle)*pace+(fore?.19:-.15)*air);
        B.set(side*.215,.59+.39*lift+.17*air,(A.z+C.z)/2+(fore?-.11:.18)-.06*Math.sin(angle));
        link(leg.a,A,B);link(leg.lower,B,C);leg.hoof.position.copy(C);
      }
      for(let i=0;i<2;i++){const side=i?1:-1;
        A.set(side*.16,.02,-.324).applyMatrix4(person.matrix).applyMatrix4(frame.matrix);
        B.set(side*.135,-.068,-.314).applyMatrix4(head.matrix).applyMatrix4(frame.matrix);link(reins[i],A,B);}
    }};
  }

  function axleRock(d,x,route){
    for(const [,at,lane] of route.layout){
      if(d<at-2||d>at+span('offroad')+1)continue;
      let height=0;
      for(let j=0;j<5;j++){
        const dz=(d-(at+1+j*2.23))/1.14,dx=(x-(lane+(j%2?-.82:.82)))/.91;
        height=Math.max(height,.51*Math.max(0,1-dz*dz-dx*dx));
      }
      return height;
    }
    return 0;
  }
  function truck(T,Batch){
    const root=new T.Group(), frame=new T.Group(), wheels=[];root.add(frame);
    frame.add(solid(Batch,b=>{
      b.box([0,.60,.02],[1.28,.18,2.62],'#354648');
      shell(b,[[-1.58,.58,.75,.16],[-1.35,.74,.90,.221],[-.54,.75,.94,.239],[-.27,.71,.94,.20],
        [.57,.73,.88,.17],[1.24,.72,.83,.19],[1.41,.61,.84,.14]],
        ['#38484a','#405b59','#34736d','#6c9c80','#d7be83','#d4ab6f','#467b71','#3e5755']);
      b.box([0,.72,-1.56],[1.49,.13,.15],'#425557');
      b.box([0,.98,-1.487],[.68,.135,.037],'#384c49');
      for(let i=0;i<6;i++)b.box([-.264+i*.107,.981,-1.511],[.034,.112,.025],'#90a695');
      for(const side of [-1,1]){
        b.box([side*.514,1.02,-1.39],[.22,.113,.089],'#f4dfa3',[-.23,0,0]);
        b.box([side*.514,.99,-1.435],[.224,.099,.029],'#39453e',[-.23,0,0]);
        for(let j=0;j<2;j++)b.oval([side*(.463+.101*j),.995,-1.450],[.041,.034,.012],j?'#d7dfcb':'#f4dfa3');
        b.box([side*.54,.79,-1.61],[.151,.072,.066],'#c77343');
        b.box([side*.77,.92,-.95],[.181,.13,.81],'#d4ac75');
        b.box([side*.77,.89,.92],[.179,.13,.83],'#bf9d70');
        b.box([side*.735,.74,.03],[.104,.15,.95],'#4f8b80');
        b.rod([side*.731,.62,-.45],[side*.731,.62,.64],.046,'#4b5b55');
        b.box([side*.693,1.02,.034],[.074,.25,.60],'#50857a');
        b.box([side*.734,1.077,-.063],[.009,.067,.178],'#dbcfac');
        for(let j=0;j<2;j++)b.box([side*.741,1.078,-.11+j*.072],[.008,.043,.017],'#405b59',[.22,0,0]);
        b.box([side*.737,1.044,.087],[.035,.037,.13],'#d3bf96');
        b.rod([side*.659,1.052,-.44],[side*.598,1.68,-.22],.038,'#394f4c');
        b.rod([side*.598,1.68,-.22],[side*.608,1.64,.64],.041,'#354b49');
        b.rod([side*.608,1.64,.64],[side*.658,1.04,1.06],.041,'#354b49');
        b.box([side*.59,.96,1.39],[.201,.104,.054],'#bc5a41');
        b.rod([side*.65,1.16,-.37],[side*.84,1.24,-.33],.021,'#3c5250');
        b.box([side*.849,1.24,-.32],[.137,.079,.061],'#304746');
        b.box([side*.849,1.24,-.285],[.114,.057,.012],'#93b3b2',[0,side*.08,0]);
        for(let j=0;j<3;j++)b.box([side*(.55+j*.043),.967,1.427],[.018,.065,.008],j===1?'#ce7053':'#bc5a41');
      }
      b.rod([-.60,1.68,-.22],[.60,1.68,-.22],.041,'#384d48');
      b.rod([-.61,1.64,.64],[.61,1.64,.64],.041,'#384d48');
      b.box([0,1.68,.18],[1.21,.064,.79],'#ab9c72');
      for(let i=0;i<3;i++){b.form('cyl',[-.31+i*.31,1.744,-.260],[.081,.061,.081],'#3d514a',[Math.PI/2,0,0]);
        b.form('cyl',[-.31+i*.31,1.746,-.297],[.065,.024,.065],'#e6d5a4',[Math.PI/2,0,0]);}
      b.rod([-.66,1.08,-.45],[.66,1.08,-.45],.045,'#52706a');
      b.box([-.27,.727,1.42],[.39,.12,.026],'#ddd2a7');
      for(let j=0;j<4;j++)b.box([-.41+j*.077,.726,1.439],[.034,.067,.012],j%2?'#41645b':'#614f40',[0,0,.16]);
      for(const side of [-1,1]){
        b.box([side*.56,.646,1.36],[.16,.075,.16],'#b96c42');
        b.rod([side*.45,.62,-1.05],[side*.54,.59,.93],.057,'#47574d');
        b.box([side*.738,.842,-.03],[.026,.048,.49],'#d1b67e',[.06,0,0]);
      }
      for(const sign of [-1,1])b.box([sign*.31,1.08,.23],[.40,.42,.17],'#53605a',[-.10,0,0]);
      b.box([0,1.018,1.04],[1.06,.09,.44],'#745f48');
      b.form('tyre',[.10,1.046,1.43],[.278,.278,.398],'#33403d');
      b.form('cyl',[.10,1.046,1.44],[.21,.17,.21],'#87927c',[Math.PI/2,0,0]);
      for(let i=0;i<6;i++){
        const a=tau*i/6;
        b.rod([.10+.055*Math.cos(a),1.046+.055*Math.sin(a),1.539],[.10+.161*Math.cos(a),1.046+.161*Math.sin(a),1.539],.013,'#647667');
      }
      b.box([-.40,1.12,1.01],[.33,.19,.37],'#b87a48');b.box([-.40,1.13,1.01],[.05,.21,.38],'#647262');
    }));
    const driver=solid(Batch,b=>{
      b.oval([-.31,1.24,.13],[.164,.22,.13],'#d0a158');
      b.oval([-.31,1.47,.11],[.121,.134,.113],'#526868');b.box([-.31,1.47,.007],[.190,.050,.035],'#314d54');
      for(const side of [-1,1])b.rod([-.31+side*.107,1.32,.082],[-.31+side*.106,1.21,-.20],.046,'#ae854c');
    });frame.add(driver);
    const steeringWheel=solid(Batch,b=>b.form('tyre',[-.31,1.21,-.237],[.132,.122,.118],'#384942',[-.56,0,0]));frame.add(steeringWheel);
    for(let i=0;i<4;i++){
      const side=i%2?1:-1,z=i<2?-.98:.96,mount=new T.Group();
      const wheel=solid(Batch,b=>{
        b.form('tyre',[0,0,0],[.387,.387,.51],'#35413d',[0,Math.PI/2,0]);
        b.form('cyl',[0,0,0],[.348,.175,.348],'#39453e',[0,0,Math.PI/2]);
        b.form('cyl',[side*.102,0,0],[.233,.039,.233],'#9ba58c',[0,0,Math.PI/2]);
        b.form('cyl',[side*.13,0,0],[.088,.036,.088],'#485a52',[0,0,Math.PI/2]);
        b.form('tyre',[side*.11,0,0],[.274,.274,.13],'#424b43',[0,Math.PI/2,0]);
        for(let j=0;j<6;j++){const a=tau*j/6;
          b.form('pole',[side*.149,.123*Math.sin(a),.123*Math.cos(a)],[.017,.016,.017],'#bdc5ab',[0,0,Math.PI/2]);}
        for(let j=0;j<22;j++){const a=tau*j/22;
          b.box([0,.451*Math.sin(a),.451*Math.cos(a)],[.176,.092,.035],'#43524a',[-a,0,j%2?.16:-.16]);
          const sg=j%2?1:-1;
          b.box([sg*.078,.425*Math.sin(a+.033),.425*Math.cos(a+.033)],[.060,.094,.039],'#424b43',[-a,0,sg*.32]);
          if(j%3===0)b.rod([side*.133,.09*Math.sin(a),.09*Math.cos(a)],[side*.133,.195*Math.sin(a),.195*Math.cos(a)],.016,'#617064');
        }
      });
      mount.position.set(side*.815,.48,z);mount.add(wheel);root.add(mount);wheels.push({mount,wheel,side,z});
    }
    return {root,pads:wheels.map(w=>w.mount),hidePilot(v){driver.visible=!v;},update(s){
      let left=0,right=0,front=0,rear=0;
      for(let i=0;i<4;i++){const w=wheels[i],h=axleRock(s.distance-w.z,s.x+w.side*.815,config.offroad);
        w.mount.position.y=.48+h;w.mount.rotation.y=i<2?-s.lean*.31:0;w.wheel.rotation.x=-s.distance/.47;
        if(w.side>0)right+=h;else left+=h;if(i<2)front+=h;else rear+=h;
      }
      frame.position.y=(front+rear)*.22;
      frame.rotation.set((front-rear)*.13+.008*Math.sin(s.distance*1.7),0,
        (right-left)*.18+(s.landRoll||0)*.22-s.lean*.042);
    }};
  }
  function movingTracks(T,k){
    const max=42, marks=[],data=new Float32Array(max*3*6*3),uvs=new Float32Array(max*3*6*2);
    const attr=new T.BufferAttribute(data,3);attr.setUsage(T.DynamicDrawUsage);
    const geo=new T.BufferGeometry();geo.setAttribute('position',attr);geo.setDrawRange(0,0);
    const trailUV=new T.BufferAttribute(uvs,2).setUsage(T.DynamicDrawUsage);geo.setAttribute('uv',trailUV);
    const snow=k==='snowmobile',hoof=k==='horse';
    const ink=new T.Color(snow?'#718e9c':hoof?'#59452e':'#6a4733'),lip=new T.Color(snow?'#e7f0e8':'#c58e64');
    const mesh=new T.Mesh(geo,new T.ShaderMaterial({uniforms:{ink:{value:ink},lip:{value:lip},wet:{value:0}},
      vertexShader:'varying vec2 path;void main(){path=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec2 path;uniform vec3 ink,lip;uniform float wet;
        void main(){float edge=abs(path.x*2.-1.),pulse=.5+.5*cos(path.y*${snow?'39.':'28.'}+abs(path.x-.5)*4.);
        float cleat=smoothstep(.21,.62,pulse),rim=smoothstep(.69,.91,edge);
        float alpha=(1.-smoothstep(.81,1.,edge))*(.16+.26*cleat+.18*rim+.07*wet);
        ${hoof?'alpha*=1.-smoothstep(.64,1.,length(vec2(path.x*2.-1.,path.y*2.-1.)));':''}
        gl_FragColor=vec4(mix(ink,lip,rim*step(.5,path.x)),alpha);
        #include <colorspace_fragment>
      }`,
      transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2}));
    mesh.frustumCulled=false;
    const lanes=k==='snowmobile'?[[0,.205],[-.48,.034],[.48,.034]]:k==='offroad'?[[-.815,.102],[.815,.102]]:[];
    function update(s){
      mesh.material.uniforms.wet.value=exposure(s);
      if(s.mode==='preview' || (marks.length && s.distance<marks[marks.length-1].d-.01)){marks.length=0;geo.setDrawRange(0,0);}
      if(s.mode!=='running')return;
      const d=s.distance,last=marks[marks.length-1];
      if(last && d-last.d<(k==='horse'?.80:.40))return;
      marks.push({d,x:s.x,ground:s.grounded!==false});
      if(marks.length>max)marks.shift();
      let idx=0;
      function quad(a,b,c,e,start,end){
        let u=idx/3*2;
        for(const [pt,x,z] of [[a,0,start],[b,1,start],[c,1,end],[a,0,start],[c,1,end],[e,0,end]]){
          data[idx++]=pt[0];data[idx++]=pt[1];data[idx++]=pt[2];uvs[u++]=x;uvs[u++]=z;}}
      for(let i=1;i<marks.length;i++){
        const a=marks[i-1],z=marks[i];
        if(!a.ground || !z.ground || z.d-a.d>2.6)continue;
        if(k==='horse'){
          const side=Math.floor(z.d/.80)%2?-.21:.21;
          quad(point(k,z.d-.10,z.x+side-.071,.047),point(k,z.d-.10,z.x+side+.071,.047),
            point(k,z.d+.085,z.x+side+.06,.047),point(k,z.d+.085,z.x+side-.06,.047),0,1);
        }else for(const [side,w] of lanes){
          quad(point(k,a.d,a.x+side-w,.047),point(k,a.d,a.x+side+w,.047),
            point(k,z.d,z.x+side+w,.047),point(k,z.d,z.x+side-w,.047),a.d,z.d);
        }
      }
      geo.setDrawRange(0,idx/3);attr.needsUpdate=true;trailUV.needsUpdate=true;
    }
    return {mesh,update};
  }
  function contactShadow(T,k,model){
    const snow=k==='snowmobile',hoof=k==='horse',count=1+model.pads.length+(snow?1:0);
    const geometry=new T.BufferGeometry(),coords=new Float32Array(count*18),uvs=new Float32Array(count*18);
    const pos=new T.BufferAttribute(coords,3).setUsage(T.DynamicDrawUsage),mask=new T.BufferAttribute(uvs,3).setUsage(T.DynamicDrawUsage);
    geometry.setAttribute('position',pos);geometry.setAttribute('padMask',mask);
    const mesh=new T.Mesh(geometry,new T.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,
      vertexShader:'attribute vec3 padMask;varying vec3 mask;void main(){mask=padMask;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec3 mask;void main(){float q=dot(mask.xy,mask.xy);gl_FragColor=vec4(.065,.082,.077,mask.z*(1.-smoothstep(.13,1.,q)));}'
    }));mesh.frustumCulled=false;const center=new T.Vector3();
    const corners=[[-1,-1],[1,1],[1,-1],[-1,-1],[-1,1],[1,1]];
    function update(yaw,air){
      let cursor=0;const cs=Math.cos(yaw),sn=Math.sin(yaw);model.root.updateMatrix();
      function pad(x,z,w,l,strength){
        for(const [u,v] of corners){
          const dx=u*w,dz=v*l,wx=x+cs*dx+sn*dz,wz=z+cs*dz-sn*dx;
          coords[cursor]=wx;uvs[cursor++]=u;
          coords[cursor]=ground(k,-wz,wx-bend(k,-wz))+.063;uvs[cursor++]=v;
          coords[cursor]=wz;uvs[cursor++]=strength;
        }
      }
      pad(model.root.position.x,model.root.position.z,hoof?.55:snow?.74:1.18,hoof?1.03:snow?1.42:1.74,.25/(1+air*.64));
      for(const obj of model.pads){
        center.copy(obj.position).applyMatrix4(model.root.matrix);
        const gap=Math.max(0,center.y-ground(k,-center.z,center.x-bend(k,-center.z))-(hoof||snow?.04:.48));
        pad(center.x,center.z,hoof?.11:snow?.105:.18,hoof?.15:snow?.49:.28,.53/(1+gap*7));
      }
      if(snow){center.set(0,0,.37).applyMatrix4(model.root.matrix);pad(center.x,center.z,.32,.70,.52/(1+air*5));}
      pos.needsUpdate=true;mask.needsUpdate=true;
    }
    return {mesh,update};
  }
  function sceneFor(k,ctx){
    const T=ctx.T, camera=ctx.camera, parent=ctx.root, route=config[k],probe=lightProbe(T),{Batch,gear}=modelKit(T,probe);
    const sectors=[],group=new T.Group();parent.add(group);
    const surface=surfaceMaterial(T,k,probe);
    const detailedTrees=k==='snowmobile' && typeof document!=='undefined' && window.RidgeAlpine;
    const branchMap=detailedTrees?window.RidgeAlpine.branchAtlas(T):k==='horse'&&typeof document!=='undefined'?canopyAtlas(T):null;
    const needles=branchMap?new T.MeshLambertMaterial({map:branchMap,vertexColors:true,alphaTest:.31,side:T.DoubleSide}):null;
    const massif=k==='snowmobile'?winterRidge(T,surface.map):null;
    if(massif)group.add(massif);
    const chunk=64;
    for(let d=-chunk;d<route.length+150;d+=chunk){
      const b=new Batch(),leaves=needles?{xyz:[],uv:[],rgb:[]}:null;
      const winter=leaves?{leaves,bark:{rod(a,z,r,col){b.rod(a,z,r,col);}}}:null;
      landscape(b,k,d,d+chunk,winter);
      for(let idx=0;idx<route.layout.length;idx++){
        const f=route.layout[idx];if(f[1]>=d && f[1]<d+chunk)obstacle(b,k,f,idx);
      }
      if(route.length>=d && route.length<d+chunk)finishArch(b,k,route.length);
      const mesh=b.mesh(surface),sector=new T.Group();sector.add(mesh);
      if(leaves && leaves.xyz.length){
        const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(leaves.xyz,3));
        geo.setAttribute('uv',new T.Float32BufferAttribute(leaves.uv,2));geo.setAttribute('color',new T.Float32BufferAttribute(leaves.rgb,3));
        geo.computeVertexNormals();geo.computeBoundingSphere();sector.add(new T.Mesh(geo,needles));
      }
      group.add(sector);sectors.push({d,mesh:sector});
    }
    const model=k==='snowmobile'?sled(T,Batch):k==='horse'?horseModel(T,Batch):truck(T,Batch);
    const marks=movingTracks(T,k);group.add(model.root,marks.mesh);
    const shadow=contactShadow(T,k,model);group.add(shadow.mesh);
    const pos=new T.Vector3(),look=new T.Vector3(),axis=new T.Vector3(0,1,0),anchor=new T.Vector3();
    const size=k==='horse'?1.00:k==='offroad'?1.26:1.00;
    let lastWeather,lastLight;
    function local(out,x,y,z,angle){return out.set(x,y,z).applyAxisAngle(axis,angle).add(anchor);}
    function render(s){
      // Families have no side effects on the simulation during selection and camera inspection.
      if(s.weather!==lastWeather||s.light!==lastLight){
        lastWeather=s.weather;lastLight=s.light;const wet=exposure(s);probe.landWet.value=wet;
        probe.landRim.value.copy(ctx.scene.fog?.color||probe.landRim.value.set('#c3d8da'));
        probe.landZenith.value.set(({night:'#223749',bluehour:'#5c6f93',sunset:'#9e9ca7'})[s.light]||'#75a5bb');
        probe.landZenith.value.lerp(probe.landRim.value,wet*.56);
        surface.color.setRGB(1-wet*(k==='snowmobile'?.027:.15),1-wet*(k==='snowmobile'?.018:.12),1-wet*(k==='snowmobile'?0:.09));
      }
      const menu=s.mode==='preview', hero=menu&&!s.inspectView;
      const d=menu?35:s.distance||0, x=menu?0:s.x||0,t=s.time||0;
      const y=ground(k,d,x), air=s.air||0, roll=s.lean||0;
      const yaw=-Math.atan((bend(k,d+.35)-bend(k,d-.35))/.70);
      const pitch=Math.atan((ground(k,d+.35,x)-ground(k,d-.35,x))/.70);
      model.root.position.set(bend(k,d)+x,y+air+.02,-d);model.root.rotation.set(pitch,yaw-roll*(k==='horse'?.14:.12),0,'YXZ');
      const pose=menu?{...s,distance:d,x,landGait:t*2.0,lean:Math.sin(t*.55)*.054,air:0}:s;
      model.update(pose);marks.update(s);
      const helmet=!hero&&s.cameraMode==='helmet';model.hidePilot(helmet);
      shadow.update(model.root.rotation.y,air);
      if(massif)massif.position.set(bend(k,d)*.82,y-1.20,-d);
      for(const part of sectors)part.mesh.visible=part.d+chunk>d-52 && part.d<d+245;
      anchor.copy(model.root.position);
      const portrait=camera.aspect<1.10;
      if(hero){
        local(pos,3.30*size,1.47*size,3.50*size,yaw);local(look,0,k==='horse'?1.14:.81,-.10,yaw);
        camera.fov=portrait?54:46;
        if(camera.setViewOffset){const h=1000,w=h*camera.aspect;camera.setViewOffset(w,h,-w*(portrait?.095:.18),h*(portrait?.10:.012),w,h);}
      }else{
        camera.clearViewOffset();
        if(helmet){
          if(k==='horse'){local(pos,.06,2.21+.023*Math.sin((s.landGait||0)*2),-.01,yaw);local(look,0,.13,-9,yaw);}
          else if(k==='offroad'){local(pos,-.31,1.49,-.05,yaw);local(look,-.12,.12,-9.5,yaw);}
          else{local(pos,.025,1.39,-.07,yaw);local(look,0,-.75,-8.4,yaw);}
          camera.fov=k==='horse'?91:k==='offroad'?85:97;
        }else if(s.cameraMode==='wide'){
          local(pos,portrait?-1.5:-2.7,4.5+air*.06,portrait?10.8:13.8,yaw);
          local(look,0,.47,-4.4,yaw);camera.fov=portrait?59:52;
        }else if(s.cameraMode==='side'){
          local(pos,portrait?2.62:3.85,2.26,4.5,yaw);local(look,0,.78,-2.0,yaw);camera.fov=portrait?68:62;
        }else{
          local(pos,.58,k==='horse'?2.72:2.31,k==='offroad'?5.65:4.6,yaw);local(look,0,.49,-7.75,yaw);
          camera.fov=(portrait?65:59)+Math.min(4,s.speed*.16);
        }
        if(!helmet){pos.y-=air*.57;look.y-=air*.56;}look.y+=Math.sin(pitch)*(look.distanceTo(anchor))*.70;
      }
      camera.position.copy(pos);camera.lookAt(look);camera.updateProjectionMatrix();
    }
    return {render,dispose(){gear.userData.detailMap.dispose();}};
  }
  for(const k of Object.keys(config)){
    sports[k]={route:config[k],init,step,action,status,scene:ctx=>sceneFor(k,ctx)};
  }
})();
