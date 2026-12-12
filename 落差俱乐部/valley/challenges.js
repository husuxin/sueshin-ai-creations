// Race clocks, trick judging and ghost recordings observe the fixed physics step.
(() => {
  'use strict';
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
  const legacyStride=12,stride=21,recordLimit=300,samplePeriod=.10;
  const gearNames=['ski','bike','skate','snowboard','wingsuit'];
  const poseFields=['frontTravel','rearTravel','whip','boardRoll','railBalance','drive','cadence'];
  const styleFields=['airFlip','airAxis','trickId','trickPose','barSpin','boardYaw','manual','manualBalance','switchStance'];
  const prefix='sueshin.valley.records.v1.';
  function course(id,name,english,color,kind,description,spawn,coordinates,corridor){
    const points=coordinates.map(([x,z,width])=>({x,z,width}));
    let length=0;
    for(let i=0;i<points.length;i++){
      const p=points[i],a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];
      const dx=b.x-a.x,dz=b.z-a.z,dist=Math.hypot(dx,dz);
      p.nx=dx/dist;p.nz=dz/dist;p.rx=-p.nz;p.rz=p.nx;
      if(i)length+=Math.hypot(p.x-a.x,p.z-a.z);
      p.distance=length;
    }
    return {id,name,english,color,kind,description,spawn,points,corridor,length};
  }
  const snowRoutes=[
    course('speed','冰斗极速速降','CIRQUE DESCENT','#e47d4f','time','穿过东侧雪碗四道分段门，最短用时胜出。',{x:208,z:504,heading:-.06},
      [[205,465,9],[197,378,21],[199,294,22],[216,219,23],[244,146,20],[263,105,16]],66),
    course('park','雪脊双台连击','TWIN TABLES','#399cb6','tricks','在两座桌台抓板、转体，稳稳落地串起连击。每台计分一次。',{x:0,z:820,heading:0},
      [[0,773,9],[0,664,24],[1,492,34],[22,349,32],[37,248,24],[49,141,23]],70),
    course('forest','云杉野雪穿行','SPRUCE GLADE','#bba546','time','依次穿过林间五道旗门，选更快的转弯线。',{x:-165,z:249,heading:-.13},
      [[-170,212,9],[-190,148,12],[-200,91,12],[-184,31,12],[-214,-24,13],[-213,-81,12],[-204,-141,12]],47)
  ];
  function crossing(a,b,g){
    const before=(a.x-g.x)*g.nx+(a.z-g.z)*g.nz;
    const after=(b.x-g.x)*g.nx+(b.z-g.z)*g.nz;
    if(before>=0||after<0)return -1;
    const f=-before/(after-before);
    const x=a.x+(b.x-a.x)*f-g.x,z=a.z+(b.z-a.z)*f-g.z;
    return Math.abs(x*g.rx+z*g.rz)<=g.width?f:-1;
  }
  function pointDistance(p,a,b){
    const dx=b.x-a.x,dz=b.z-a.z,px=p.x-a.x,pz=p.z-a.z;
    const u=clamp((dx*px+dz*pz)/(dx*dx+dz*dz),0,1);
    return Math.hypot(px-u*dx,pz-u*dz);
  }
  function bestOf(route,a,b){
    if(!b)return true;
    if(route.kind==='tricks'&&a.points!==b.points)return a.points>b.points;
    return a.time<b.time;
  }
  function read(route,terrain){
    try{
      const b=JSON.parse(globalThis.localStorage.getItem(prefix+route.id));
      if(!b||!Number.isFinite(b.time)||b.time<=0||b.time>recordLimit||!Number.isSafeInteger(b.points)||b.points<0)return null;
      const f=b.frames,width=b.stride??legacyStride;
      if(![legacyStride,stride].includes(width)||!Array.isArray(f)||f.length<width*2||f.length%width||f.length>width*(recordLimit*30+5))return null;
      for(let i=0;i<f.length;i+=width){
        for(let j=0;j<width;j++)if(!Number.isSafeInteger(f[i+j]))return null;
        if((i?f[i]<=f[i-width]:f[i]!==0)||f[i+1]<terrain.min*100-2||f[i+1]>terrain.max*100+2||f[i+3]<(terrain.minZ??terrain.min)*100-2||f[i+3]>(terrain.maxZ??terrain.max)*100+2||Math.abs(f[i+2])>200000)return null;
        if(width===stride&&!gearNames[f[i+12]])return null;
      }
      if(Math.abs(f[f.length-width]-b.time*1000)>2)return null;
      if(width===legacyStride){
        const migrated=[];
        for(let i=0;i<f.length;i+=width)migrated.push(...f.slice(i,i+width),0,0,0,0,0,0,0,0,0);
        b.frames=migrated;b.stride=stride;
      }
      if(b.style&&(!Array.isArray(b.style)||b.style.length!==b.frames.length/stride*styleFields.length||!b.style.every(Number.isSafeInteger)))delete b.style;
      // Replays recorded before split timing still work. Without a measured
      // crossing time a gate simply shows its number.
      if(!Array.isArray(b.splits)||b.splits.length!==route.points.length||
         !b.splits.every((t,i)=>Number.isFinite(t)&&t>=0&&t<=b.time+.001&&(!i||t>=b.splits[i-1])))delete b.splits;
      return b;
    }catch{return null}
  }
  // The first 12 integers retain the old ski format. Gear, rail contact and pose follow.
  function record(run,time,s){
    const {frames,style}=run;
    const t=Math.round(time*1000);
    if(frames.length&&frames[frames.length-stride]===t){frames.length-=stride;style.length-=styleFields.length}
    for(const field of styleFields)style.push(Math.round((s[field]||0)*1000));
    frames.push(t,Math.round(s.position.x*100),Math.round(s.position.y*100),Math.round(s.position.z*100),
      Math.round(s.heading*1000),Math.round(s.pitch*1000),Math.round(s.lean*1000),
      Math.round(s.compression*1000),Math.round(s.grab*1000),Math.round(s.fore*1000),Math.round(s.stumble*1000),s.grounded?1:0,
      Math.max(0,gearNames.indexOf(s.gear)),s.grinding?1:0);
    for(const field of poseFields)frames.push(Math.round((s[field]||0)*1000));
  }
  function create(terrain){
    const routes=[...snowRoutes];
    if(terrain.park){
      const park=terrain.park,path=park.guide.filter(p=>p.z<=-225&&p.z>=-645);
      routes.push(course('timber','林道至镇口','TIMBER RUN','#9d5332','time','从木飞包出发，经浅溪和连续弯道进镇。途中可以换装备。',{...park.bikeSpawn,gear:'bike'},
        [[park.trailX(-201),-201,9],...path.map(p=>[p.x,p.z,19]),[8,-677,17]],76));
      const firstZ=park.forestSpawn.z-16;
      const forestGates=park.forestGuide.filter(p=>p.z<firstZ-12&&p.z>=-510).map(p=>[p.x,p.z,22]);
      routes.push(course('longwood','栈桥长林线','CEDAR TRAVERSE','#7e7141','time','从高位林道越过栈桥和连续飞包，在与下林道汇合前冲线。',{...park.forestSpawn,gear:'bike'},
        [[park.forestX(firstZ),firstZ,11],...forestGates,[park.forestX(-559),-559,15]],65));
      routes.push(course('street','站前街式线','RAIL YARD','#9f7640','tricks','过街口起点后做 Ollie、翻板或磨杆，穿过末门结算。',{...park.skateSpawn,gear:'skate'},
        [[8,-712,6],[8,-744,11],[9,-769,19],[12,-795,20]],42));
    }
    if(terrain.peaks?.[1]){
      // The last gate straddles the actual upper haul rope, below its catenary.
      const z=1725,rope=globalThis.ValleyCableway;
      const x=rope?rope.centerX(rope.stations(terrain),z):-44;
      const line=course('flight','翼装峡谷掠飞','NEEDLE PASS','#77b9c3','time','从冰针峰跃出，穿过峡谷风标，在索道下合拢航线。',{...terrain.peaks[1],heading:-.443,gear:'wingsuit'},
        [[339,2517,24],[292,2410,38],[236,2280,45],[152,2110,45],[63,1910,38],[x,z,7]],99);
      const windows=[[1,28],[4,95],[5,112],[3,78],[3,65],[2,23]];
      line.points.forEach((p,i)=>{[p.low,p.high]=windows[i]});
      routes.push(line);
    }
    function fitHaulRope(line){
      const finish=routes.find(r=>r.id==='flight')?.points.at(-1);
      if(!finish||!line)return;
      const branch=line.spans.find(s=>s.a.z<=finish.z&&s.b.z>=finish.z);
      if(!branch)return;
      const u=(finish.z-branch.a.z)/(branch.b.z-branch.a.z),wire={};
      line.sample(branch,u,-1,wire);
      finish.x=wire.x;finish.z=wire.z;finish.nx=-branch.rx;finish.nz=-branch.rz;
      finish.rx=-finish.nz;finish.rz=finish.nx;
      finish.wire={span:branch,line,point:{}};
      finish.high=Math.min(finish.high,wire.y-terrain.getHeight(wire.x,wire.z)-1.5);
    }
    const records=Object.fromEntries(routes.map(r=>[r.id,read(r,terrain)]));
    const info={active:null,elapsed:0,progress:0,gate:0,totalGates:0,score:0,runScore:0,combo:0,airScore:0,airtime:0,spin:0,
      comboLeft:0,grabTime:0,landing:'',notice:'',noticeId:0,best:null,result:null,peakSpeed:0};
    const prev={x:0,y:0,z:0};
    let ready=false,wasAir=false,landings=0,prevHeading=0,takeoffX=0,takeoffZ=0;
    let twist=0,held=0,comboWindow=0,landingWindow=0,noticeWindow=0,seenTrick=0;
    let run=null,progressObserver=null;
    function observeProgress(observer){progressObserver=observer}
    function tell(message,seconds=4){info.notice=message;info.noticeId++;noticeWindow=seconds}
    function best(id){const b=records[id];return b?{time:b.time,points:b.points}:null}
    function reset(s){
      progressObserver?.reset(s);
      run=null;wasAir=!s.grounded;landings=s.landingCount;prevHeading=s.heading;
      twist=held=comboWindow=landingWindow=noticeWindow=0;Object.assign(prev,s.position);
      takeoffX=prev.x;takeoffZ=prev.z;ready=true;
      seenTrick=s.trickSerial||0;
      Object.assign(info,{active:null,elapsed:0,progress:0,gate:0,totalGates:0,score:0,runScore:0,combo:0,airScore:0,
        airtime:0,spin:0,comboLeft:0,grabTime:0,landing:'',notice:'',best:null,result:null,peakSpeed:0});info.noticeId++;
    }
    function start(route,s){
      progressObserver?.breakChain();
      run={route,next:1,splits:[0],frames:[],style:[],nextSample:samplePeriod,clock:0,outside:0,awarded:new Set(),ghostFrame:0,ghostTakeoff:0,gear:s.gear||'ski'};
      record(run,0,s);
      comboWindow=landingWindow=0;
      Object.assign(info,{active:route,elapsed:0,progress:0,gate:1,totalGates:route.points.length,
        runScore:0,combo:0,comboLeft:0,landing:'',best:best(route.id),result:null,peakSpeed:s.speed*3.6});
      tell(route.kind==='tricks'?'技巧挑战开始':'计时开始',2);
    }
    function cancel(reason='已退出挑战 · 自由滑行'){
      if(!run)return;
      progressObserver?.breakChain();
      run=null;comboWindow=landingWindow=0;
      Object.assign(info,{active:null,elapsed:0,progress:0,gate:0,totalGates:0,runScore:0,combo:0,comboLeft:0,landing:'',best:null,result:null});tell(reason);
    }
    function finish(s){
      const route=run.route,time=Math.max(.001,Math.round(run.clock*1000)/1000),points=info.runScore;
      const reference=records[route.id]?.time;
      record(run,time,s);
      const b={time,points,frames:run.frames,style:run.style,stride,splits:run.splits};
      const eligible=route.kind!=='tricks'||points>0;
      let improved=false;
      if(eligible){
        // A second tab may have completed a faster run while this one was open.
        const latest=read(route,terrain);if(latest&&bestOf(route,latest,records[route.id]))records[route.id]=latest;
        if(bestOf(route,b,records[route.id])){
          records[route.id]=b;improved=true;
          try{globalThis.localStorage.setItem(prefix+route.id,JSON.stringify(b))}catch{/* Session best still works offline or when storage is full. */}
        }
      }
      run=null;info.result={route,time,points,improved,ghostDelta:reference==null?null:Math.round((time-reference)*1000)/1000};info.active=null;info.best=best(route.id);
      progressObserver?.finish(route,points);
      info.gate=info.totalGates;info.progress=1;info.elapsed=time;
      noticeWindow=0;info.notice='';
    }
    function parkFeature(){
      for(let i=0;i<2;i++){
        const lip=terrain.lips[i],dx=takeoffX-lip.x,dz=takeoffZ-lip.z;
        const along=dx*Math.sin(lip.heading)-dz*Math.cos(lip.heading),cross=dx*Math.cos(lip.heading)+dz*Math.sin(lip.heading);
        if(Math.abs(cross)<lip.halfWidth+6&&along> -34*lip.length&&along<24*lip.length)return i;
      }
      return -1;
    }
    function baseScore(air,spin,grab){return air*48+Math.abs(spin)*180/Math.PI*1.25+Math.min(grab,6)*115+(grab>=.25?55:0)}
    function tricks(s,dt){
      const air=!s.grounded&&!s.grinding;
      if(info.combo){
        if(s.grinding||s.manual>.05)comboWindow=Math.max(comboWindow,4);
        else if(!air)comboWindow=Math.max(0,comboWindow-dt);
        if(!comboWindow){info.combo=0;progressObserver?.breakChain()}
      }
      if(landingWindow>0){landingWindow-=dt;if(landingWindow<=0)info.landing='';}
      if(air){
        if(!wasAir){twist=held=0;takeoffX=prev.x;takeoffZ=prev.z;info.landing='';}
        twist+=wrap(s.heading-prevHeading);if((!s.gear||s.gear==='ski'||s.gear==='snowboard')&&s.grab>.50)held+=dt;
        info.airtime=s.airtime;info.spin=Math.round(Math.abs(twist)*180/Math.PI);info.grabTime=held;
        info.airScore=s.airtime>=.24?Math.round(baseScore(s.airtime,twist,held)*Math.min(10,info.combo+1)):0;
      }
      const landed=s.landingCount!==landings,hasEvent=!!s.trickSerial&&s.trickSerial!==seenTrick;
      if(landed||hasEvent){
        if(hasEvent)seenTrick=s.trickSerial;
        if(landed&&wasAir)twist+=wrap(s.heading-prevHeading);
        const crash=landed&&s.lastLanding==='crash',clean=landed&&s.lastLanding==='clean';
        const isPark=info.active?.id==='park';
        const feature=isPark?parkFeature():-1;
        const countable=!isPark||feature>=0&&!run.awarded.has(feature);
        const airScore=landed&&s.lastAirtime>=.24;
        const align=clamp(1-(s.lastLandingAlignment||0)/.50,0,1),incidence=clamp(1-(s.lastLandingIncidence||0)/.78,0,1);
        const quality=crash?0:clean?.92+.42*(.65*align+.35*incidence):.40;
        const airBase=airScore?baseScore(s.lastAirtime,twist,held)*quality:0;
        const separate=hasEvent&&(s.trickKind==='grind'||s.trickKind==='manual'||!landed);
        const scored=countable||separate;
        if(crash||(landed&&!clean)){info.combo=0;comboWindow=0;progressObserver?.breakChain()}
        else if(scored&&(clean&&airScore||hasEvent)){
          info.combo=Math.min(10,info.combo+1);
          comboWindow=isPark?32:5;
        }
        const stance=landed&&s.lastSwitchTakeoff?1.5:1;
        const bonus=hasEvent&&!crash?(s.trickPoints||0):0;
        const points=Math.round((airBase+bonus)*Math.max(1,info.combo)*stance);
        if(progressObserver&&scored&&!crash){
          const kind=hasEvent?s.trickKind:'';
          const styled=kind==='air'||held>=.25||Math.abs(twist)>Math.PI*.83;
          const airPoints=clean&&airScore&&styled?Math.round((airBase+(separate?0:bonus))*Math.max(1,info.combo)*stance):0;
          progressObserver.award(s,kind,info.combo,airPoints,clean&&kind==='air');
        }
        info.score+=points;
        if(run&&scored){
          info.runScore+=points;
          if(isPark&&feature>=0&&landed)run.awarded.add(feature);
        }
        if(airScore||hasEvent||crash){
          const verdict=crash?'摔倒':landed?(clean?(align>.6&&incidence>.40?'完美落地':'顺坡落地'):'搓雪落地'):'';
          info.landing=[hasEvent&&!crash?s.trickName:'',stance>1&&!crash?'Switch ×1.5':'',verdict].filter(Boolean).join(' · ')+(points&&scored?' +'+points:'');
          landingWindow=2.8;
        }
        landings=s.landingCount;
      }
      info.comboLeft=comboWindow;
      if(s.grounded||s.grinding){info.airScore=info.airtime=info.spin=info.grabTime=0}
      prevHeading=s.heading;wasAir=!s.grounded&&!s.grinding;
    }
    function flightGate(a,b,g,f){
      if(f<0)return false;
      const y=a.y+(b.y-a.y)*f-terrain.getHeight(a.x+(b.x-a.x)*f,a.z+(b.z-a.z)*f);
      if(g.wire){
        const {span,line,point}=g.wire,z=a.z+(b.z-a.z)*f;
        line.sample(span,clamp((z-span.a.z)/(span.b.z-span.a.z),0,1),-1,point);
        if(a.y+(b.y-a.y)*f>point.y-1.5)return false;
      }
      return y>=g.low&&y<=g.high;
    }
    function step(s,dt,practice=false){
      if(!ready){reset(s);return}
      if(dt<=0)return;
      const wasFree=!run;
      noticeWindow-=dt;if(noticeWindow<=0)info.notice='';
      if(s.gear==='wingsuit'){
        info.score+=s.flyAward||0;if(run)info.runScore+=s.flyAward||0;
        info.airScore=info.spin=info.grabTime=0;info.airtime=s.airtime;
        wasAir=true;prevHeading=s.heading;twist=held=0;
      }else{
        if(run?.route.id==='flight')cancel('收翼 · 返回自由探索');
        tricks(s,dt);
      }
      let remaining=dt;
      if(!run&&!practice){
        for(const route of routes){
          const gate=route.points[0],f=crossing(prev,s.position,gate);
          if(route.id==='flight'){
            if(s.gear!=='wingsuit'||!flightGate(prev,s.position,gate,f))continue;
          }else if(s.gear==='wingsuit'||f<0||s.position.y>terrain.getHeight(s.position.x,s.position.z)+4.5)continue;
          start(route,s);remaining=dt*(1-f);break;
        }
      }
      if(run){
        const {route,next}=run,p=s.position,a=route.points[next-1],b=route.points[next];
        const cross=crossing(prev,p,b),f=route.id==='flight'&&!flightGate(prev,p,b,cross)?-1:cross,finishGate=next===route.points.length-1;
        run.clock+=f>=0&&finishGate?remaining*f:remaining;
        info.elapsed=run.clock;info.peakSpeed=Math.max(info.peakSpeed,s.speed*3.6);
        if(f>=0){
          const split=run.clock-(finishGate?0:remaining*(1-f));
          run.splits.push(Math.round(split*1000)/1000);
          run.next++;info.gate=run.next;
          if(!finishGate){
            const old=records[route.id]?.splits?.[next];
            const delta=old==null?null:Math.round((split-old)*100)/100;
            const gap=delta===null?'':delta===0?'  ·  与幽灵持平':
              '  ·  '+(delta<0?'领先 ':'落后 ')+Math.abs(delta).toFixed(2)+' 秒';
            tell('通过旗门 '+next+' / '+(route.points.length-2)+gap,1.4);
          }
          if(finishGate){finish(s);progressObserver?.travel(s,dt,false);Object.assign(prev,p);return}
        }
        const dx=b.x-a.x,dz=b.z-a.z,len=b.distance-a.distance;
        const along=clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/len,0,len);
        info.progress=clamp((a.distance+along)/route.length,0,1);
        const missed=(p.x-b.x)*b.nx+(p.z-b.z)*b.nz>16&&f<0;
        if(missed||pointDistance(p,a,b)>route.corridor)run.outside+=dt;else run.outside=0;
        if(run.outside>.75||run.clock>=recordLimit)cancel('离开挑战线 · 自由滑行');
        else if(run.clock>=run.nextSample||run.gear!==(s.gear||'ski')){
          record(run,run.clock,s);run.gear=s.gear||'ski';
          if(run.clock>=run.nextSample)run.nextSample+=samplePeriod;
        }
      }
      progressObserver?.travel(s,dt,wasFree&&!run);
      Object.assign(prev,s.position);
    }
    function sampleGhost(out){
      if(!run)return false;
      const record=records[run.route.id];if(!record||run.clock>record.time+.3)return false;
      const f=record.frames,t=run.clock*1000,last=f.length-stride;
      let i=run.ghostFrame;
      while(i+stride<last&&f[i+stride]<=t){
        if(f[i+11]||f[i+13])run.ghostTakeoff=(f[i]+f[i+stride])*.5;
        i+=stride;
      }
      run.ghostFrame=i;
      const j=i+stride;
      const d=Math.max(1,f[j]-f[i]),u=clamp((t-f[i])/d,0,1);
      function interp(k,factor){return (f[i+k]+u*(f[j+k]-f[i+k]))*factor}
      const p=out.position,v=out.velocity;
      p.x=interp(1,.01);p.y=interp(2,.01);p.z=interp(3,.01);
      out.heading=.001*f[i+4]+u*wrap(.001*(f[j+4]-f[i+4]));out.pitch=interp(5,.001);out.lean=interp(6,.001);
      out.compression=interp(7,.001);out.grab=interp(8,.001);out.fore=interp(9,.001);out.stumble=interp(10,.001);
      out.grounded=!!f[(u<.5?i:j)+11];
      const at=u<1?i:j;
      out.gear=gearNames[f[at+12]];out.grinding=!!f[at+13];
      const takeoff=f[i+11]||f[i+13]?(f[i]+f[j])*.5:run.ghostTakeoff;
      out.airtime=out.grounded||out.grinding?0:Math.max(0,t-takeoff)*.001;
      const sameGear=f[i+12]===f[j+12];
      for(let k=0;k<poseFields.length;k++){
        const field=poseFields[k],a=f[i+14+k]*.001,b=f[j+14+k]*.001;
        out[field]=sameGear?(field==='boardRoll'?a+u*wrap(b-a):interp(14+k,.001)):.001*f[at+14+k];
      }
      for(let k=0;k<styleFields.length;k++){
        const field=styleFields[k],style=record.style,base=i/stride*styleFields.length+k;
        if(!style){out[field]=0;continue}
        const a=style[base]*.001,b=style[base+styleFields.length]*.001;
        if(field==='trickId'||field==='switchStance'||!sameGear)out[field]=u<1?a:b;
        else if(field==='airFlip'||field==='barSpin'||field==='boardYaw')out[field]=a+u*wrap(b-a);
        else out[field]=a+(b-a)*u;
      }
      v.x=(f[j+1]-f[i+1])*10/d;v.y=(f[j+2]-f[i+2])*10/d;v.z=(f[j+3]-f[i+3])*10/d;
      out.speed=Math.hypot(v.x,v.y,v.z);
      if(out.grounded&&!out.grinding&&out.gear==='ski')p.y=terrain.getHeight(p.x,p.z);
      return true;
    }
    return {routes,info,best,reset,step,cancel,tell,fitHaulRope,sampleGhost,observeProgress};
  }
  globalThis.ValleyChallenges={create};
})();
