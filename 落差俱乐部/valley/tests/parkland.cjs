// One continuous field for the pine trail, curved take-offs, ford, street and pool.
'use strict';
const assert=require('node:assert/strict');
require('../terrain.js');
const terrain=globalThis.ValleyTerrain,p=terrain.park;
for(const [spawn,surface] of [[p.bikeSpawn,'dirt'],[p.skateSpawn,'concrete']]){
  assert.equal(terrain.getSurfaceType(spawn.x,spawn.z),surface);
  assert.ok(p.clearTrees(spawn.x,spawn.z));
}
for(let z=-181;z>=-704;z-=2){
  const x=p.trailX(z),normal=p.rideNormal(x,z);
  assert.ok(Math.abs(Math.hypot(normal.x,normal.y,normal.z)-1)<1e-7);
  assert.ok(p.clearTrees(x,z)||terrain.getSurfaceType(x,z)==='concrete');
}
for(const jump of p.jumps){
  const {x,z,heading}=jump,along=d=>[x+Math.sin(heading)*d,z-Math.cos(heading)*d];
  const lift=d=>{const [xx,zz]=along(d);return p.rideHeight(xx,zz)-terrain.getHeight(xx,zz)};
  assert.ok(Math.abs(lift(-jump.length))<.001);
  assert.ok(lift(-.01)>jump.height-.016);
  assert.equal(lift(1),0);
  const n=p.rideNormal(...along(-1));
  assert.ok(Math.abs(Math.hypot(n.x,n.y,n.z)-1)<1e-7);
}
assert.ok(p.isFord(-12,-372));assert.ok(!p.isFord(-12,-350));
assert.ok(terrain.getHeight(p.bowl.x,p.bowl.z)+3.8<terrain.getHeight(p.bowl.x+p.bowl.rx+1,p.bowl.z));
assert.equal(terrain.getSurfaceType(p.bowl.x,p.bowl.z),'concrete');
for(const r of p.rails){
  assert.ok(r.length>=10);let last=r.sample(0);
  for(let i=1;i<=40;i++){
    const t=i/40,q=r.sample(t),d=r.tangent(t);
    assert.ok(Math.abs(Math.hypot(d.x,d.y,d.z)-1)<1e-7);
    assert.ok(Math.abs(Math.hypot(q.x-last.x,q.y-last.y,q.z-last.z)-r.length/40)<.08);
    assert.ok(q.y>p.rideHeight(q.x,q.z)+.25);
    last=q;
  }
}
const block={position:{x:-7.7,y:23,z:-729},velocity:{x:-10,y:0,z:0},grounded:true};
p.resolveObstacle(block,{x:-6.6,y:23,z:-729});assert.ok(block.position.x>=-7.06&&block.velocity.x>=0);
console.log('Village and forest contacts passed for berms, wooden ramps, stream bed, bowl, stairs and street rails.');

const field=terrain.getMeshData();
const concreteArea=field.surfaceIds.reduce((count,id)=>count+Number(id===4),0)*field.spacing**2;
const priorConcreteArea=49792; // Measured on the same 4 m grid in ef5325d.
assert.ok(concreteArea>=2*priorConcreteArea&&concreteArea<2.2*priorConcreteArea);
assert.ok(p.rideHeight(p.secondBowl.x,p.secondBowl.z)<p.rideHeight(p.secondBowl.x+p.secondBowl.rx,p.secondBowl.z)-4.5);
const pipe=p.halfpipe;
for(const side of [-1,1]){
  assert.ok(terrain.getHeight(pipe.x+side*pipe.halfWidth,pipe.z)>terrain.getHeight(pipe.x,pipe.z)+5.0);
}
for(const snowRail of p.snowRails){
  assert.ok(snowRail.length>20);
  for(let i=0;i<=24;i++){
    const q=snowRail.sample(i/24);
    assert.equal(terrain.getSurfaceType(q.x,q.z),'groomed');
    assert.ok(q.y-terrain.getHeight(q.x,q.z)>.45);
  }
}

require('../physics.js');require('../sports.js');require('../challenges.js');
const sports=ValleySports.create(terrain,ValleyPhysics),bike=sports.create(p.forestSpawn,'bike');
const judge=ValleyChallenges.create(terrain);judge.reset(bike);
const fixedStep=ValleyPhysics.fixedStep,limit=(value,lo,hi)=>Math.min(hi,Math.max(lo,value));
const turn=a=>Math.atan2(Math.sin(a),Math.cos(a));
let crossedBridge=false,elapsed=0;
const lifted=new Set(),rodeDeck=new Set(),tandem=p.jumps.slice(2);
for(let i=0;i<100/fixedStep;i++){
  const {x,z}=bike.position,lookAhead=limit(bike.speed*.66,5,14);
  const yaw=turn(Math.atan2(p.forestX(z-lookAhead)-x,lookAhead)-bike.heading);
  const targetSpeed=Math.abs(yaw)>.55?8:14.5;
  const jump=tandem.find(j=>z<j.z+18&&z>j.z-6);
  const steering=jump?turn(Math.atan2(jump.x-x,8)-bike.heading)*2.7:yaw*2.2;
  sports.step(bike,{steer:bike.grounded?limit(steering,-1,1):0,fore:bike.speed<targetSpeed?1:0,
    brake:limit((bike.speed-targetSpeed)*.4,0,1),charge:jump&&z>jump.z+1&&z<jump.z+jump.length},fixedStep);
  judge.step(bike,fixedStep);
  const point=bike.position,height=point.y-terrain.getHeight(point.x,point.z);
  if(bike.grounded&&Math.abs(point.x-p.bridge.x)<3&&Math.abs(point.z-p.bridge.z)<12&&height>.8)crossedBridge=true;
  for(const j of tandem){
    if(bike.grounded&&Math.abs(point.x-j.x)<3&&point.z>j.z&&point.z<j.z+j.length&&height>.45)rodeDeck.add(j);
    if(!bike.grounded&&point.z<j.z+1&&point.z>j.z-20&&height>.8)lifted.add(j);
  }
  if(point.z<-565){elapsed=(i+1)*fixedStep;break}
}
assert.equal(judge.info.result?.route.id,'longwood','the bridge route must pass every real timing gate');
assert.ok(elapsed>40&&crossedBridge&&lifted.size===2&&rodeDeck.size===2);
console.log('Both ski rails, pipe lips, park terraces, wooden bridge and paired bike takeoffs passed.',{concreteArea,forestSeconds:+elapsed.toFixed(2)});

// Enter the right transition at downhill speed; contact follows the real pipe wall.
const skier=ValleyPhysics.create(terrain,{x:pipe.x,z:pipe.z+24,heading:1.04});
const forward={x:Math.sin(skier.heading),z:-Math.cos(skier.heading)};
forward.y=-(skier.normal.x*forward.x+skier.normal.z*forward.z)/skier.normal.y;
const intoPipe=21/Math.hypot(forward.x,forward.y,forward.z);
for(const k of ['x','y','z'])skier.velocity[k]=forward[k]*intoPipe;
let clearance=0;
for(let i=0;i<800;i++){
  const lateral=Math.abs(skier.position.x-pipe.x);
  ValleyPhysics.step(skier,{charge:lateral>10&&lateral<17},fixedStep,terrain);
  clearance=Math.max(clearance,skier.position.y-terrain.getHeight(skier.position.x,skier.position.z));
  if(skier.landingCount)break;
}
assert.ok(clearance>2&&skier.landingCount>0,'The ski transition launches and returns to real terrain');
