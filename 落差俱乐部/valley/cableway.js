/* The rendered rope, circulating carriers and passenger all sample this metric loop.
   Distances increase on the uphill side. Stations share the same haul rope. */
(() => {
  'use strict';
  const half=2.65,speed=7.8,clearance=4.05;
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  const memo=new WeakMap();
  function stations(terrain){
    if(memo.has(terrain))return memo.get(terrain);
    const peak=terrain.peaks?.[0]||terrain.spawn;
    const stops=[
      ['town-lift','镇口总站',-4,-699],['snowline-lift','雪线站',-9,-166],
      ['ridge-lift','半山站',-47,850],['summit-lift','雪冠峰站',peak.x-12,peak.z-15]
    ].filter((s,i)=>i===3||s[3]<peak.z-60);
    const result=stops.map(([id,name,x,z],i)=>Object.freeze({id,name,x,z,ax:x-12.2,az:z-14,heading:0,terminal:i===stops.length-1}));
    memo.set(terrain,result);return result;
  }
  function centerX(stops,z){
    for(let i=1;i<stops.length;i++){
      const a=stops[i-1],b=stops[i];
      if(z>b.az&&i<stops.length-1)continue;
      const u=clamp((z-a.az)/(b.az-a.az),0,1),s=u*u*(3-2*u);
      return a.ax+(b.ax-a.ax)*s;
    }
    return stops[0].ax;
  }
  function create(terrain,relief=()=>0){
    const stops=stations(terrain),peak=terrain.peaks?.[0]||terrain.spawn;
    const ground=(x,z)=>terrain.getHeight(x,z)+relief(x,z);
    const supports=[],stationWire=[],stationD=[];
    function append(z,station=-1){
      const x=centerX(stops,z);
      supports.push({x,z,y:station>=0?stationWire[station]:ground(x,z)+16.8,base:ground(x,z),station});
    }
    for(const stop of stops){
      // The platform spans the two rope branches. Both sides of its floor clear the actual slope.
      let top=-Infinity;
      for(const dx of [-5,0,5])for(const dz of [-10,-5,0,5,10])top=Math.max(top,ground(stop.ax+dx,stop.az+dz));
      stationWire.push(top+4.27);
    }
    for(let i=0;i<stops.length;i++){
      const z=stops[i].az;
      if(i>0)append(z-8,i);
      append(z,i);
      if(i<stops.length-1){
        append(z+8,i);
        const last=stops[i+1].az-8,span=last-z-8,n=Math.ceil(span/112);
        // Low approach sheaves separate line speed from the platform's low boarding floor.
        for(let j=1;j<n;j++)append(z+8+j*span/n);
      }
    }
    const spans=[],cum=[0];
    function sample(span,u,side,out){
      const {a,b,sag,rx,rz}=span;
      out.x=a.x+(b.x-a.x)*u+side*half*rx;
      out.y=a.y+(b.y-a.y)*u-4*sag*u*(1-u);
      out.z=a.z+(b.z-a.z)*u+side*half*rz;
      return out;
    }
    const p={};
    for(let i=1;i<supports.length;i++){
      const a=supports[i-1],b=supports[i],dx=b.x-a.x,dz=b.z-a.z,h=Math.hypot(dx,dz);
      const stationSpan=a.station>=0&&a.station===b.station;
      const span={a,b,rx:dz/h,rz:-dx/h,dx:dx/h,dz:dz/h,sag:stationSpan?0:Math.min(3.7,h*.025),stationSpan};
      spans.push(span);
      // Test both rope branches and the outside of the cabin. Raise ordinary pylons,
      // never the platform. Ramp the additional wire clearance away from the station.
      for(let k=0;k<=Math.ceil(h);k++){
        const u=k/Math.ceil(h);
        for(const side of [-1.49,-1,0,1,1.49]){
          sample(span,u,side,p);
          const desired=ground(p.x,p.z)+clearance+(stationSpan?0:Math.min(4.8,
            a.station<0?4.8:h*u*.045,b.station<0?4.8:h*(1-u)*.045));
          const missing=desired-p.y;
          if(missing<=0||stationSpan)continue;
          if(a.station>=0&&u>.0001)b.y+=missing/u;
          else if(b.station>=0&&u<.9999)a.y+=missing/(1-u);
          else if(a.station<0&&b.station<0){a.y+=missing;b.y+=missing}
        }
      }
    }
    for(const span of spans){
      span.length=Math.hypot(span.b.x-span.a.x,span.b.z-span.a.z,span.b.y-span.a.y);
      cum.push(cum[cum.length-1]+span.length);
    }
    for(const stop of stops)stationD.push(cum[supports.findIndex(p=>p.z===stop.az)]);
    const length=cum[cum.length-1],arc=Math.PI*half,loop=2*(length+arc),count=Math.ceil(loop/70),spacing=loop/count;
    let travel=0,ride=null;
    const wrap=d=>(d%loop+loop)%loop;
    function poseAt(d,out){
      const u=wrap(d),up=u<=length,down=u>=length+arc&&u<=2*length+arc;
      if(up||down){
        const along=up?u:2*length+arc-u;
        let lo=0,hi=spans.length-1;
        while(lo<hi){const mid=(lo+hi)>>1;if(cum[mid+1]<along)lo=mid+1;else hi=mid}
        const s=spans[lo];sample(s,(along-cum[lo])/s.length,up?1:-1,out);
        out.yaw=Math.atan2(-s.dx,-s.dz)+(up?0:Math.PI);
      }else{
        const top=u<length+arc,s=spans[top?spans.length-1:0],t=top?s.b:s.a;
        const angle=(u-(top?length:2*length+arc))/half,sign=top?1:-1;
        out.x=t.x+sign*half*(s.rx*Math.cos(angle)+s.dx*Math.sin(angle));
        out.z=t.z+sign*half*(s.rz*Math.cos(angle)+s.dz*Math.sin(angle));
        out.y=t.y;
        out.yaw=Math.atan2(-s.dx,-s.dz)-angle+(top?0:Math.PI);
      }
      return out;
    }
    function near(s){
      if(!s.grounded||s.grinding)return null;
      return stops.find(stop=>!stop.terminal&&Math.hypot(s.position.x-stop.x,s.position.z-stop.z)<19&&
        Math.abs(s.position.y-terrain.getHeight(stop.x,stop.z))<14)||null;
    }
    function board(s){
      if(ride)return false;
      const stop=near(s);if(!stop)return false;
      const aim=stationD[stops.indexOf(stop)];
      // Board a real incoming carrier. An already-passing cabin within doorway reach is available.
      let wait=Infinity,cabin=-1;
      for(let i=0;i<count;i++){
        const d=wrap(aim-travel-i*spacing);
        const waitM=d>loop-1.35?0:d;
        if(waitM<wait){wait=waitM;cabin=i}
      }
      const startD=wait===0?wrap(travel+cabin*spacing):aim;
      ride={station:stop,destination:stops[stops.length-1],cabin,waitM:wait,startD,
        moved:0,progress:0,remaining:(length-startD+wait)/speed,waiting:wait>.05,name:stop.name,boarding:0};
      return true;
    }
    function exit(){
      if(!ride)return null;
      ride=null;
      return {x:peak.x,z:peak.z,heading:peak.heading||0};
    }
    function skip(){
      if(!ride)return null;
      travel=wrap(length-ride.cabin*spacing);
      return exit();
    }
    function advance(dt){
      const meters=Math.max(0,dt)*speed;
      if(ride&&meters>=ride.waitM+length-ride.startD-ride.moved)return skip();
      travel=wrap(travel+meters);
      if(!ride)return null;
      const waiting=Math.min(ride.waitM,meters);
      ride.waitM-=waiting;ride.waiting=ride.waitM>.03;ride.moved+=meters-waiting;
      ride.boarding=clamp(ride.moved/5.4,0,1);
      const total=length-ride.startD;
      ride.progress=clamp(ride.moved/total,0,1);
      ride.remaining=(total-ride.moved+ride.waitM)/speed;
      return ride.moved>=total?exit():null;
    }
    function cabinPose(i,out){
      poseAt(travel+i*spacing,out);
      out.roll=.008*Math.sin(i*2.7+travel*.064);return out;
    }
    function platformHeight(stop){return stationWire[stops.indexOf(stop)]-3.72}
    return {stations:stops,supports,spans,length,loop,count,half,speed,stationD,poseAt,sample,cabinPose,platformHeight,
      near,board,advance,skip,get active(){return !!ride},get info(){return ride}};
  }
  globalThis.ValleyCableway={stations,centerX,create};
})();
