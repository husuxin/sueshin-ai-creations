// Fly the signposted route using ordinary pitch/bank inputs and the public sports API.
'use strict';
const assert=require('node:assert/strict');
require('../terrain.js');require('../physics.js');require('../sports.js');require('../cableway.js');require('../challenges.js');
const t=ValleyTerrain,world=ValleySports.create(t,ValleyPhysics),dt=ValleyPhysics.fixedStep;
const judge=ValleyChallenges.create(t),cable=ValleyCableway.create(t);
judge.fitHaulRope(cable);
const line=judge.routes.find(r=>r.id==='flight'),s=world.create(line.spawn,'wingsuit'),clip=x=>Math.max(-1,Math.min(1,x));
judge.reset(s);let passed=0;
for(let i=0;i<7200&&!judge.info.result;i++){
  const target=line.points[passed],p=s.position,v=s.velocity;
  const dx=target.x-p.x,dz=target.z-p.z,desired=Math.atan2(dx,-dz);
  const error=Math.atan2(Math.sin(desired-s.heading),Math.cos(desired-s.heading));
  const speed=Math.hypot(v.x,v.z),targetHeight=t.getHeight(target.x,target.z)+(target.high+target.low)*.5;
  const vertical=(targetHeight-p.y)/Math.max(1.2,Math.hypot(dx,dz)/speed);
  world.step(s,{fore:clip((v.y-vertical)*.20+.20*(1-speed/26)),steer:clip(2.4*error-.65*s.lean)},dt);
  judge.step(s,dt);passed=Math.max(passed,judge.info.gate);
  assert.equal(s.gear,'wingsuit');
}
assert.equal(passed,6);assert.equal(judge.info.result.route.id,'flight');
assert.ok(judge.info.result.time>25&&judge.info.result.time<45);
const gate=line.points.at(-1),{span,point}=gate.wire;
cable.sample(span,(s.position.z-span.a.z)/(span.b.z-span.a.z),-1,point);
assert.ok(s.position.y<point.y-1.4,'The finish must be under the actual descending branch');
for(const gear of ['snowboard','bike','skate','ski']){
  const velocity={...s.velocity},position={...s.position},heading=s.heading;
  world.equip(s,gear);assert.deepEqual(s.position,position);assert.deepEqual(s.velocity,velocity);assert.equal(s.heading,heading);
  world.equip(s,'wingsuit');assert.deepEqual(s.velocity,velocity);assert.equal(s.gear,'wingsuit');
}
const flat={min:-1000,max:1000,minZ:-1000,maxZ:1000,spawn:{x:0,z:0,heading:0},getHeight:()=>0,getSurfaceType:()=>'powder',
  getNormal:(_,__,n={})=>Object.assign(n,{x:0,y:1,z:0})};
const sports=ValleySports.create(flat,ValleyPhysics);
function exit(height,speed,gear='snowboard'){
  const rider=sports.create(flat.spawn,gear);rider.grounded=false;rider.position.y=height;rider.velocity.z=-speed;
  return sports.equip(rider,'wingsuit');
}
assert.equal(sports.equip(sports.create(flat.spawn),'wingsuit').gear,'ski');
assert.equal(exit(2,25).gear,'snowboard');
const near=exit(6,28),race=ValleyChallenges.create(flat);race.reset(near);
for(let i=0;i<55;i++){sports.step(near,{},dt);race.step(near,dt)}
assert.ok(near.flyChain>.4&&race.info.score>4);
const dive=exit(120,37),flare=exit(120,37);
for(let i=0;i<140;i++){sports.step(dive,{fore:1},dt);sports.step(flare,{fore:-1},dt)}
assert.ok(dive.speed>flare.speed&&flare.velocity.y>0&&flare.position.y>120);
const slow=exit(6,7);sports.step(slow,{},dt);assert.equal(slow.proximity,0);
const high=exit(60,28);sports.setCanopy(()=>4);sports.step(high,{},dt);assert.ok(high.proximity>0);
sports.setCanopy(()=>Infinity);
const crash=exit(4,21,'bike');crash.velocity.y=-13;
for(let i=0;i<90&&crash.gear==='wingsuit';i++)sports.step(crash,{fore:1},dt);
assert.equal(crash.gear,'bike');assert.equal(crash.lastLanding,'crash');assert.ok(crash.grounded&&crash.stumble>.8);
console.log('Six airborne gates, below-rope finish in '+judge.info.result.time+' s, five-way inertia, proximity, flare and crash recovery passed.');
