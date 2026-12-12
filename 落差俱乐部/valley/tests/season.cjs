'use strict';
const assert=require('node:assert/strict');
for(const module of ['terrain','physics','sports','challenges','season'])require('../'+module+'.js');
const t=ValleyTerrain,h=ValleyPhysics.fixedStep;
const world=ValleySports.create(t,ValleyPhysics),game=ValleyChallenges.create(t);
const saved=new Map();
globalThis.localStorage={getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v)};
const cup=ValleySeason.create(t,world);
const clip=n=>Math.max(-1,Math.min(1,n));
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
function ride(event){
  const {spawn,id}=event,s=world.create(spawn,spawn.gear);
  cup.begin(id,s);game.reset(s);
  let old=0;
  for(let i=0;i<Math.ceil((event.limit+1)/h)&&cup.run;i++){
    const r=cup.run,{x,y,z}=s.position,g=event.points[r.gate],v=s.velocity;
    const speed=s.speed;
    const steer=(tx,look,gain=2.3)=>s.grounded?clip(wrap(Math.atan2(tx-x,look)-s.heading)*gain):0;
    let input={};
    if(id==='pursuit'){
      let d=Math.max(18,s.speed*1.2);
      input={fore:1,steer:steer(t.westX(z-d)-2.5,d)};
    }
    if(id==='slalom')input={fore:1,steer:steer(g.x,Math.max(17,z-g.z))};
    if(id==='glide'){
      const dx=g.x-x,dz=g.z-z;
      const err=wrap(Math.atan2(dx,-dz)-s.heading),air=Math.hypot(v.x,v.z);
      const height=t.getHeight(g.x,g.z)+g.alt,vy=(height-y)/Math.max(1.2,Math.hypot(dx,dz)/air);
      input={fore:clip((v.y-vy)*.20+.20*(1-air/26)),steer:clip(2.4*err-.65*s.lean)};
    }
    if(id==='session'){
      const clock=i*h;
      input={fore:s.grounded&&clock<1.6?1:0,charge:clock>1.7&&clock<2.6,grab:!s.grounded&&s.airtime>.06&&s.airtime<.3,brake:clock>4?1:0};
    }
    if(id==='cross'||id==='express'){
      if(s.gear==='ski'&&z<=-162)world.equip(s,'bike');
      if(s.gear==='bike'&&z<=-687)world.equip(s,'skate');
      if(s.gear==='ski')input={fore:1,steer:steer(z>820?t.mainX(z-37):z<290?-5:0,32,2.2)};
      if(s.gear==='bike'){
        const d=Math.max(5.5,Math.min(13,speed*.9));
        const tx=z< -644?14.5:z<-185&&z>-246?-5:t.park.trailX(z-d);
        let target=z<-665?5.8:z>-285?19.5:15.3;
        input={steer:steer(tx,d),fore:speed<target-.5?1:0,brake:Math.max(0,clip((speed-target)*.5))};
      }
      if(s.gear==='skate')input={steer:steer(14.5,6),fore:1};
    }
    world.step(s,input,h);game.step(s,h,true);cup.step(s,h,game.info.score);
    if(cup.run?.gate!==old&&process.env.TRACE){old=cup.run?.gate;console.log(id,old,cup.run?.hits,Math.round(x),Math.round(z),Math.round(y-t.getHeight(x,z)),Math.round(speed),r.rivalTime)}
  }
  const q=cup.result;
  assert.ok(q?.rank>=1,id+' did not finish');
  assert.equal(q.rank,id==='session'?1:3);
  assert.equal(q.improved,true);
  console.log(id,q?.rank,q?.label,q?.reason,q?.elapsed.toFixed(2),s.gear,Math.round(s.position.z),s.lastLanding);
}
for(const e of cup.events)ride(e);

const repeat=ValleySeason.create(t,world);
assert.equal(Object.keys(repeat.records).length,6);
const test=cup.events[0],rider=world.create(test.spawn,'ski');
cup.begin(test.id,rider);world.equip(rider,'bike');cup.step(rider,h,0);
assert.equal(cup.result.rank,0);
assert.equal(cup.records.pursuit.rank,3);
cup.leave();assert.equal(cup.result,null);
