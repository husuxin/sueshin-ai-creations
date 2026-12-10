// Race clocks, trick judging and ghost recordings observe the fixed physics step.
(() => {
  'use strict';
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
  const stride=12, recordLimit=300, samplePeriod=.10;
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
  const routes=[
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
  function read(route){
    try{
      const b=JSON.parse(globalThis.localStorage.getItem(prefix+route.id));
      if(!b||!Number.isFinite(b.time)||b.time<=0||b.time>recordLimit||!Number.isSafeInteger(b.points)||b.points<0)return null;
      const f=b.frames;
      if(!Array.isArray(f)||f.length<stride*2||f.length%stride||f.length>stride*(recordLimit/samplePeriod+4))return null;
      for(let i=0;i<f.length;i+=stride){
        for(let j=0;j<stride;j++)if(!Number.isSafeInteger(f[i+j]))return null;
        if((i?f[i]<=f[i-stride]:f[i]!==0)||Math.abs(f[i+1])>100000||Math.abs(f[i+3])>100000||Math.abs(f[i+2])>200000)return null;
      }
      if(Math.abs(f[f.length-stride]-b.time*1000)>2)return null;
      return b;
    }catch{return null}
  }
  // Each sample is [ms, cm x/y/z, mrad heading/pitch/lean, permille flex/grab/fore/stumble, grounded].
  function record(frames,time,s){
    const t=Math.round(time*1000);
    if(frames.length&&frames[frames.length-stride]===t)frames.length-=stride;
    frames.push(t,Math.round(s.position.x*100),Math.round(s.position.y*100),Math.round(s.position.z*100),
      Math.round(s.heading*1000),Math.round(s.pitch*1000),Math.round(s.lean*1000),
      Math.round(s.compression*1000),Math.round(s.grab*1000),Math.round(s.fore*1000),Math.round(s.stumble*1000),s.grounded?1:0);
  }
  function create(terrain){
    const records=Object.fromEntries(routes.map(r=>[r.id,read(r)]));
    const info={active:null,elapsed:0,progress:0,gate:0,totalGates:0,score:0,runScore:0,combo:0,airScore:0,airtime:0,spin:0,
      grabTime:0,landing:'',notice:'',noticeId:0,best:null,result:null,peakSpeed:0};
    const prev={x:0,y:0,z:0};
    let ready=false,wasAir=false,landings=0,prevHeading=0,takeoffX=0,takeoffZ=0;
    let twist=0,held=0,comboWindow=0,landingWindow=0,noticeWindow=0;
    let run=null;
    function tell(message,seconds=4){info.notice=message;info.noticeId++;noticeWindow=seconds}
    function best(id){const b=records[id];return b?{time:b.time,points:b.points}:null}
    function reset(s){
      run=null;wasAir=!s.grounded;landings=s.landingCount;prevHeading=s.heading;
      twist=held=comboWindow=landingWindow=noticeWindow=0;Object.assign(prev,s.position);
      takeoffX=prev.x;takeoffZ=prev.z;ready=true;
      Object.assign(info,{active:null,elapsed:0,progress:0,gate:0,totalGates:0,score:0,runScore:0,combo:0,airScore:0,
        airtime:0,spin:0,grabTime:0,landing:'',notice:'',best:null,result:null,peakSpeed:0});info.noticeId++;
    }
    function start(route,s){
      run={route,next:1,frames:[],nextSample:samplePeriod,clock:0,outside:0,awarded:new Set(),ghostFrame:0};
      record(run.frames,0,s);
      comboWindow=landingWindow=0;
      Object.assign(info,{active:route,elapsed:0,progress:0,gate:1,totalGates:route.points.length,
        runScore:0,combo:0,landing:'',best:best(route.id),result:null,peakSpeed:s.speed*3.6});
      tell(route.kind==='tricks'?'双台连击开始':'计时开始',2);
    }
    function cancel(reason='已退出挑战 · 自由滑行'){
      if(!run)return;
      run=null;comboWindow=landingWindow=0;
      Object.assign(info,{active:null,elapsed:0,progress:0,gate:0,totalGates:0,runScore:0,combo:0,landing:'',best:null,result:null});tell(reason);
    }
    function finish(s){
      const route=run.route,time=Math.max(.001,Math.round(run.clock*1000)/1000),points=info.runScore;
      record(run.frames,time,s);
      const b={time,points,frames:run.frames};
      const eligible=route.kind!=='tricks'||points>0;
      let improved=false;
      if(eligible){
        // A second tab may have completed a faster run while this one was open.
        const latest=read(route);if(latest&&bestOf(route,latest,records[route.id]))records[route.id]=latest;
        if(bestOf(route,b,records[route.id])){
          records[route.id]=b;improved=true;
          try{globalThis.localStorage.setItem(prefix+route.id,JSON.stringify(b))}catch{/* Session best still works offline or when storage is full. */}
        }
      }
      run=null;info.result={route,time,points,improved};info.active=null;info.best=best(route.id);
      info.gate=info.totalGates;info.progress=1;info.elapsed=time;
      const value=route.kind==='tricks'?points+' 分':time.toFixed(2)+' 秒';
      tell((improved?'个人最佳':'完赛')+' · '+value,6);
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
      comboWindow=Math.max(0,comboWindow-dt);if(!comboWindow)info.combo=0;
      if(landingWindow>0){landingWindow-=dt;if(landingWindow<=0)info.landing='';}
      if(!s.grounded){
        if(!wasAir){twist=held=0;takeoffX=prev.x;takeoffZ=prev.z;info.landing='';}
        twist+=wrap(s.heading-prevHeading);if(s.grab>.50)held+=dt;
        info.airtime=s.airtime;info.spin=Math.round(Math.abs(twist)*180/Math.PI);info.grabTime=held;
        info.airScore=s.airtime>=.24?Math.round(baseScore(s.airtime,twist,held)):0;
      }
      if(s.landingCount!==landings){
        if(wasAir)twist+=wrap(s.heading-prevHeading);
        const isPark=info.active?.kind==='tricks';
        const feature=isPark?parkFeature():-1;
        const countable=!isPark||feature>=0&&!run.awarded.has(feature);
        if(s.lastAirtime>=.24){
          const clean=s.lastLanding==='clean',crash=s.lastLanding==='crash';
          const align=clamp(1-s.lastLandingAlignment/.50,0,1),incidence=clamp(1-s.lastLandingIncidence/.78,0,1);
          const perfect=clean&&align>.60&&incidence>.40;
          const quality=crash?0:clean?.92+.42*(.65*align+.35*incidence):.40;
          if(countable){
            info.combo=clean?Math.min(5,info.combo+1):0;
            comboWindow=clean?(isPark?32:6):0;
          }
          const points=Math.round(baseScore(s.lastAirtime,twist,held)*quality*(1+.25*Math.max(0,info.combo-1)));
          info.score+=points;
          if(run&&countable){
            info.runScore+=points;
            if(isPark)run.awarded.add(feature);
          }
          info.landing=(crash?'摔倒':perfect?'完美落地':clean?'顺坡落地':'搓雪落地')+(points&&(!isPark||countable)?' +'+points:'');
          landingWindow=2.8;
        }
        landings=s.landingCount;
      }
      if(s.grounded){info.airScore=info.airtime=info.spin=info.grabTime=0}
      prevHeading=s.heading;wasAir=!s.grounded;
    }
    function step(s,dt){
      if(!ready){reset(s);return}
      if(dt<=0)return;
      noticeWindow-=dt;if(noticeWindow<=0)info.notice='';
      tricks(s,dt);
      let remaining=dt;
      if(!run){
        for(const route of routes){
          const gate=route.points[0],f=crossing(prev,s.position,gate);
          if(f<0||s.position.y>terrain.getHeight(s.position.x,s.position.z)+4.5)continue;
          start(route,s);remaining=dt*(1-f);break;
        }
      }
      if(run){
        const {route,next}=run,p=s.position,a=route.points[next-1],b=route.points[next];
        const f=crossing(prev,p,b),finishGate=next===route.points.length-1;
        run.clock+=f>=0&&finishGate?remaining*f:remaining;
        info.elapsed=run.clock;info.peakSpeed=Math.max(info.peakSpeed,s.speed*3.6);
        if(f>=0){
          run.next++;info.gate=run.next;
          if(finishGate){finish(s);Object.assign(prev,p);return}
        }
        const dx=b.x-a.x,dz=b.z-a.z,len=b.distance-a.distance;
        const along=clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/len,0,len);
        info.progress=clamp((a.distance+along)/route.length,0,1);
        const missed=(p.x-b.x)*b.nx+(p.z-b.z)*b.nz>16&&f<0;
        if(missed||pointDistance(p,a,b)>route.corridor)run.outside+=dt;else run.outside=0;
        if(run.outside>.75||run.clock>=recordLimit)cancel('离开挑战线 · 自由滑行');
        else if(run.clock>=run.nextSample){
          record(run.frames,run.clock,s);run.nextSample+=samplePeriod;
        }
      }
      Object.assign(prev,s.position);
    }
    function sampleGhost(out){
      if(!run)return false;
      const record=records[run.route.id];if(!record||run.clock>record.time+.3)return false;
      const f=record.frames,t=run.clock*1000,last=f.length-stride;
      let i=run.ghostFrame;
      while(i+stride<last&&f[i+stride]<=t)i+=stride;
      run.ghostFrame=i;
      const j=i+stride;
      const d=Math.max(1,f[j]-f[i]),u=clamp((t-f[i])/d,0,1);
      function interp(k,factor){return (f[i+k]+u*(f[j+k]-f[i+k]))*factor}
      const p=out.position,v=out.velocity;
      p.x=interp(1,.01);p.y=interp(2,.01);p.z=interp(3,.01);
      out.heading=.001*f[i+4]+u*wrap(.001*(f[j+4]-f[i+4]));out.pitch=interp(5,.001);out.lean=interp(6,.001);
      out.compression=interp(7,.001);out.grab=interp(8,.001);out.fore=interp(9,.001);out.stumble=interp(10,.001);
      out.grounded=!!f[(u<.5?i:j)+11];
      v.x=(f[j+1]-f[i+1])*10/d;v.y=(f[j+2]-f[i+2])*10/d;v.z=(f[j+3]-f[i+3])*10/d;
      if(out.grounded)p.y=terrain.getHeight(p.x,p.z);
      return true;
    }
    return {routes,info,best,reset,step,cancel,sampleGhost};
  }
  globalThis.ValleyChallenges={create};
})();
