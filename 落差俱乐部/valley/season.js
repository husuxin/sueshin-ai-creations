// Invitations are independent of the automatic arch races. Every event runs
// on the real valley heightfield and advances only on fixed simulation ticks.
(() => {
  'use strict';
  const clip=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));
  const key='sueshin.valley.tour.v1';
  function itinerary(t){
    const crown=t.peaks[0],west=t.peaks[2],park=t.park;
    const rows=(zs,center,width)=>zs.map((z,i)=>({x:center(z,i),z,width}));
    function event(id,name,place,gear,spawn,points,objective,medals,limit){
      const origin={...spawn,gear,invitation:id};
      let length=0;
      points.forEach((point,i)=>{
        const before=points[i-1]||spawn,after=points[i+1]||point;
        const dx=after.x-before.x,dz=after.z-before.z,leg=Math.hypot(dx,dz);
        point.rx=-dz/leg;point.rz=dx/leg;
        length+=Math.hypot(point.x-before.x,point.z-before.z);
        point.distance=length;
      });
      return {id,name,place,gear,spawn:origin,points,objective,medals,limit,length,color:'#fa8c43'};
    }
    const westRace=rows([2570,2440,2330,2210,2100,2010,1920,1840,1760,1670],t.westX,21);
    const sky=rows([2580,2450,2320,2190,2070,1960,1870,1800],t.westX,24);
    sky.forEach((p,i)=>{
      p.alt=[19,36,42,35,32,34,36,32][i];p.width=i===0?15:23;
      p.low=p.alt-p.width;p.high=p.alt+p.width;
    });
    const slalom=rows([2665,2565,2465,2365,2265,2165,2065,1965,1865,1765],(z,i)=>t.mainX(z)+(i%2?10:-10),8.5);
    const courier=rows([-231,-298,-366,-436,-502,-552,-612,-675],park.trailX,16);
    const relay=[...rows([2590,2310,2050,1810,1580,1330,1100,860,610],t.mainX,65),
      ...rows([350,85,-168],()=>-5,65),...rows([-287,-424,-560,-687],park.trailX,38),
      ...rows([-731,-803],()=>14,27)];
    return [
      event('pursuit','西岚追风','西岚峰 · 对决','ski',{...west,x:west.x-1.5},westRace,
        '和阿岚并排出发。顺着橙旗穿过风切峡，抢先滑过吊桥下方的终点。','不漏门且赢下对决获金牌，50 秒内获银牌。漏门加 3 秒。',100),
      event('slalom','蓝门回旋','雪冠大道 · 单板','snowboard',crown,slalom,
        '交替切换脚尖刃和脚跟刃，穿过十组蓝旗。保持节奏，提前瞄下一道门。','全中获金牌，8 门获银牌，6 门获铜牌。',80),
      event('glide','峡谷穿环','西岚峰 · 翼装','wingsuit',west,sky,
        '在双翼下方找准峡谷，A / D 倾翼，W 俯冲，S 拉起。穿过吊桥下的末环。','命中 8 / 6 / 4 环可获金 / 银 / 铜牌。收翼即结束。',70),
      event('express','松针快递','木场林道 · 山地车','bike',park.bikeSpawn,courier,
        '护送一盒胶片穿过林道。稳住落地，按顺序经过补给旗，送到小镇路口。','保留 90 / 70 / 1 点完好度。摔倒扣 25 点，漏门扣 15 点。',65),
      event('session','街头短片','东埠广场 · 滑板','skate',{x:185,z:-748,heading:0},[],
        '在东埠拍一条 60 秒短片。自由选线，翻板、磨杆、Manual 都能入镜。每种新招额外加 200 分。','累计 1,800 / 1,000 / 300 分。保持在东埠街区内。',60),
      event('cross','雪镇大接力','雪冠峰至老站 · 三项','ski',crown,relay,
        '一路滑到站前广场。在提示区按 2 换车，进镇前按 3 换滑板，沿途可用单板代替双板。','200 / 245 / 320 秒内完赛。漏门加 5 秒，必须完成两次交接。',320)
    ];
  }
  function create(t,world){
    const events=itinerary(t),records={};
    function read(){
      try{
        const data=JSON.parse(localStorage.getItem(key));
        for(const item of events){
          const r=data?.[item.id];
          if(!r||![1,2,3].includes(r.rank)||!Number.isFinite(r.value)||r.value<0||typeof r.label!=='string')continue;
          if(!records[item.id]||better(item,r,records[item.id]))records[item.id]=r;
        }
      }catch{}
    }
    function better(item,r,best){
      if(r.rank!==best.rank)return r.rank>best.rank;
      return ['cross','pursuit'].includes(item.id)?r.value<best.value:r.value>best.value;
    }
    read();
    let run=null,result=null;
    function leave(){run=null;result=null}
    function begin(id,s){
      leave();
      const route=events.find(r=>r.id===id);if(!route)return;
      const rival=id==='pursuit'?world.create({...t.peaks[2],x:t.peaks[2].x+1.5},'ski'):null;
      run={route,rival,rivalTime:null,rivalGate:0,rivalMiss:0,countdown:2.5,elapsed:0,gate:0,hits:0,
        integrity:100,tricks:new Set(),style:0,serial:s.trickSerial,landings:s.landingCount,
        outside:0,previous:{...s.position},split:0,feedback:'',tipLeft:0,progress:0};
    }
    function finish(rank,value,label,reason){
      const {route,elapsed}=run;
      const row={rank,value,label};
      read();
      const best=records[route.id];
      const improved=rank>0&&(!best||better(route,row,best));
      if(improved){
        records[route.id]=row;
        try{localStorage.setItem(key,JSON.stringify(records))}catch{}
      }
      result={...row,route,reason,improved,elapsed};
      run=null;
    }
    function fail(reason){finish(0,0,'未完赛',reason)}
    function racer(dt){
      const {rival:r,route}=run;
      const p=r.position,z=p.z,x=p.x,look=clip(r.speed*1.19,18,40);
      const aim=Math.atan2(t.westX(z-look)+2.8+4.8*Math.sin(z*.046)-x,look);
      const error=Math.atan2(Math.sin(aim-r.heading),Math.cos(aim-r.heading));
      // The opponent has no access to the player's speed or position.
      world.step(r,{fore:.18,steer:r.grounded?clip(error*2.25,-1,1):0},dt);
      const g=route.points[run.rivalGate];
      if(p.z<=g.z){
        if(Math.abs(p.x-g.x)>g.width)run.rivalMiss++;
        run.rivalGate++;
        if(run.rivalGate===route.points.length)run.rivalTime=run.elapsed+3*run.rivalMiss;
      }
    }
    function notices(message){run.feedback=message;run.tipLeft=1.45}
    function step(s,dt,score){
      if(!run||dt<=0)return;
      const r=run,{route}=r,{id,limit,points}=route,p=s.position;
      r.elapsed+=dt;r.tipLeft-=dt;
      if(r.rival&&r.rivalTime===null)racer(dt);
      if(id!=='cross'&&s.gear!==route.gear){fail(id==='glide'?'已收翼，保持飞行直到末环。':'请使用本场指定装备。');return}
      if(id==='session'){
        if(p.x<112||p.x>343||p.z< -944||p.z> -680)r.outside+=dt;
        else r.outside=0;
        if(r.outside>3){fail('离开东埠场地超过 3 秒。');return}
        if(s.trickSerial!==r.serial){
          r.serial=s.trickSerial;
          const name=s.trickName?.replace(/\s+[\d.]+\s*m$/,'');
          if(name&&!r.tricks.has(name)&&s.trickPoints>0){
            r.tricks.add(name);notices('新招入镜 · '+name+' +200');
          }
        }
        r.style=score+200*r.tricks.size;r.progress=r.elapsed/limit;
        if(r.elapsed>=limit)finish(tier(r.style,1800,1000,300),r.style,r.style+' 分',r.tricks.size+' 种动作入镜');
        return;
      }
      if(r.elapsed>limit){fail('时间用完了。按 R 重试。');return}
      if(id==='express'&&r.landings!==s.landingCount){
        r.landings=s.landingCount;
        if(s.lastLanding==='crash'){r.integrity-=25;notices('摔倒 · 胶片受损 −25')}
      }
      const g=points[r.gate],a=r.previous;
      const prior=points[r.gate-1]||route.spawn;
      const u=clip((prior.z-p.z)/(prior.z-g.z),0,1);
      r.progress=((prior.distance||0)+(g.distance-(prior.distance||0))*u)/route.length;
      if(id==='cross'){
        const snowboard=s.gear==='ski'||s.gear==='snowboard';
        if(p.z> -115&&!snowboard||p.z<=-260&&p.z> -640&&s.gear!=='bike'||p.z<=-720&&s.gear!=='skate'||s.gear==='wingsuit'){
          fail('错过交接。进入提示区后换装，雪道接林道再接广场。');return;
        }
      }
      if(a.z>g.z&&p.z<=g.z){
        const f=(a.z-g.z)/(a.z-p.z);
        const dx=a.x+(p.x-a.x)*f-g.x;
        const dy=id==='glide'?a.y+(p.y-a.y)*f-t.getHeight(g.x,g.z)-g.alt:0;
        const hit=dx*dx+dy*dy<=g.width*g.width;
        if(hit)r.hits++;
        else if(id==='express')r.integrity-=15;
        r.gate++;
        notices(hit?(id==='glide'?'穿环成功':'通过旗门'):
          ({express:'漏门 · 完好度 −15',pursuit:'漏门 · +3 秒',cross:'漏门 · +5 秒',glide:'错过光环',slalom:'漏门'})[id]);
        if(r.gate===points.length){
          const time=r.elapsed-dt*(1-f)+(r.gate-r.hits)*(id==='cross'?5:id==='pursuit'?3:0);
          if(id==='slalom'||id==='glide'){
            finish(id==='glide'?tier(r.hits,8,6,4):tier(r.hits,10,8,6),r.hits,r.hits+' / '+points.length+(id==='glide'?' 环':' 门'),'用时 '+time.toFixed(2)+' 秒');
          }else if(id==='pursuit'){
            const won=r.gate===r.hits&&(r.rivalTime===null||time<r.rivalTime);
            finish(won?3:time<=50?2:1,time,time.toFixed(2)+' 秒',won?'率先抵达 · 胜过阿岚':'通过 '+r.hits+' 门 · 含漏门罚时');
          }else if(id==='express'){
            const quality=Math.max(0,r.integrity);
            finish(tier(quality,90,70,1),quality,quality+'% 完好','送达镇口 · '+time.toFixed(2)+' 秒');
          }else finish(time<=200?3:time<=245?2:time<=320?1:0,time,time.toFixed(2)+' 秒','雪板 → 山地车 → 滑板 · 含漏门罚时');
          return;
        }
      }
      if(id==='express'&&r.integrity<=0){fail('胶片损坏了。稳住落地，再送一次。');return}
      Object.assign(a,p);
    }
    function tier(n,gold,silver,bronze){return n>=gold?3:n>=silver?2:n>=bronze?1:0}
    return {events,begin,leave,step,records,get run(){return run},get result(){return result}};
  }
  globalThis.ValleySeason={create,itinerary};
})();
