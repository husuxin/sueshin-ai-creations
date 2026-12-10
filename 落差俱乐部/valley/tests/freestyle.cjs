'use strict';
const assert=require('node:assert/strict');
require('../terrain.js');require('../physics.js');require('../sports.js');require('../challenges.js');
const dt=ValleyPhysics.fixedStep,wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
const flat={min:-500,max:500,spawn:{x:0,z:0,heading:0},getHeight:()=>0,getSurfaceType:()=> 'groomed',
  getNormal:(x,z,n={})=>Object.assign(n,{x:0,y:1,z:0})};
flat.getContactNormal=flat.getNormal;
const world=ValleySports.create(flat,ValleyPhysics);
function take(gear,controls){
  const s=world.create(flat.spawn,gear);
  // Same launch vector on every discipline, at the beginning of a ballistic segment.
  s.grounded=false;s.position.y=.12;s.velocity.z=-23;s.velocity.y=7.95;
  let i=0;
  while(i<450&&!s.grounded){world.step(s,controls(s,i*dt),dt);i++}
  assert.ok(s.grounded&&s.landingCount===1);
  return s;
}
const gears=['ski','bike','skate','snowboard'],chords=[[0,0],[1,0],[-1,0],[0,-1],[0,1]];
const expected=[
  ['Indy','Nose Grab','Tail Grab','Mute','Method'],
  ['Whip 甩尾','Barspin','Superman','Toboggan','Whip 甩尾'],
  ['Kickflip 翻板','360 Flip','Pop Shuvit','Heelflip','Kickflip 翻板'],
  ['Indy','Nose Grab','Tail Grab','Melon','Method']
];
for(const [index,gear] of gears.entries()){
  for(const [slot,[fore,steer]] of chords.entries()){
    const s=take(gear,(_,t)=>({grab:t>.2&&t<.47,fore:t>.2&&t<.47?fore:0,steer:t>.2&&t<.4?steer:0}));
    assert.equal(s.lastLanding,'clean',gear+' '+slot);
    assert.equal(s.trickName,expected[index][slot]);assert.equal(s.trickKind,'air');assert.equal(s.trickSerial,1);
    world.step(s,{grab:true},dt);assert.equal(s.trickSerial,1);
  }
  for(const sign of [1,-1]){
    const s=take(gear,(s,t)=>({fore:t>.1&&Math.abs(s.airFlip)<5.84?sign:0}));
    assert.equal(s.lastLanding,'clean');assert.equal(s.trickName,sign>0?'Frontflip':'Backflip');
  }
  const short=take(gear,(_,t)=>({fore:t>1.0?1:0}));
  assert.equal(short.lastLanding,'crash');assert.equal(short.trickSerial,0);assert.ok(short.stumble>.7);
}
{
  const s=world.create(flat.spawn,'skate');s.velocity.z=-8;
  for(let i=0;i<67;i++)world.step(s,{fore:1,charge:true},dt);
  world.step(s,{fore:1},dt);assert.ok(!s.grounded);
  for(let i=0;i<16;i++)world.step(s,{fore:1,grab:i>3},dt);
  assert.equal(s.trickId,11);assert.equal(s.airFlip,0,'Carried W selects a 360 Flip chord without starting a body flip');
}
for(const sign of [1,-1]){
  const s=take('ski',(s,t)=>({fore:t>.06&&Math.abs(s.airFlip)<5.84?sign:0,steer:t>.06&&t<.21?.74:0}));
  assert.equal(s.trickName,sign>0?'Cork':'Rodeo');
}
const sw=take('ski',(_,t)=>({steer:t<.812?1:0}));
assert.equal(sw.lastLanding,'clean');assert.ok(sw.switchStance);
for(let i=0;i<72;i++)world.step(sw,{charge:true},dt);
assert.ok(Math.abs(wrap(sw.heading-Math.atan2(sw.velocity.x,-sw.velocity.z)))>2.8);
world.step(sw,{},dt);assert.ok(sw.switchTakeoff);
for(let i=0;i<250&&!sw.grounded;i++)world.step(sw,{grab:i>5&&i<42},dt);
assert.equal(sw.lastLanding,'clean');assert.ok(sw.lastSwitchTakeoff);
assert.match(sw.trickName,/Switch.*Indy/);
for(const gear of ['bike','skate']){
  const s=take(gear,()=>({}));world.step(s,{fore:-1},dt);assert.ok(s.manualActive);
  for(let i=0;i<84;i++)world.step(s,{fore:gear==='bike'?-1:0,steer:-s.manualBalance*.8},dt);
  assert.ok(s.manual>.95);assert.ok(Math.abs(s.manualBalance)<.4);
  if(gear==='bike'){
    world.step(s,{},dt);assert.equal(s.manualActive,false);assert.equal(s.trickKind,'manual');
  }else{
    for(let i=0;i<68;i++)world.step(s,{charge:true,steer:-s.manualBalance*.8},dt);
    world.step(s,{},dt);assert.ok(!s.grounded&&!s.manualActive);assert.equal(s.trickKind,'manual');
  }
}
{
  const terrain=ValleyTerrain,rails=terrain.park.snowRails,mtn=ValleySports.create(terrain,ValleyPhysics);
  for(const gear of ['ski','snowboard'])for(const rail of rails){
    const top=rail.sample(.12),tangent=rail.tangent(.12),s=mtn.create({x:top.x,z:top.z,heading:Math.atan2(tangent.x,-tangent.z)},gear);
    Object.assign(s.position,top);s.position.y+=.42;
    s.grounded=false;s.airtime=.25;
    Object.assign(s.velocity,{x:8*tangent.x,y:8*tangent.y-1.5,z:8*tangent.z});
    let meters=0,angle=0;
    for(let i=0;i<600;i++){
      mtn.step(s,{steer:s.grinding?-s.railBalance:0},dt);
      if(s.grinding){meters=Math.max(meters,s.railMeters);angle=Math.abs(wrap(s.heading-Math.atan2(s.velocity.x,-s.velocity.z)))}
      if(meters&&!s.grinding)break;
    }
    assert.ok(meters>8&&angle>1.2,rail.id+' '+meters+' m');
    assert.equal(s.trickKind,'grind');assert.match(s.trickName,gear==='snowboard'?/Boardslide/:rail.kind==='box'?/Snow Box/:/Railslide/);
  }
}
// From the marked snow-park spawn, leave the box two metres before its end
// and touch down on the following rail, both on the actual splines.
{
  const terrain=ValleyTerrain,mtn=ValleySports.create(terrain,ValleyPhysics);
  const [box,rail]=terrain.park.snowRails,entry=box.sample(0),end=box.sample(1);
  const s=mtn.create({x:entry.x,z:entry.z+49,heading:0});const lengths=new Map();
  for(let i=0;i<3500&&s.position.z>rail.sample(1).z-2;i++){
    const z=s.position.z;
    const firstJump=z<entry.z+25&&z>entry.z+7;
    const boxPop=s.grinding&&z<end.z+13&&z>end.z+2;
    mtn.step(s,{charge:firstJump||boxPop,steer:s.grinding?-s.railBalance:0},dt);
    if(s.grinding)lengths.set(s.ride.rail.id,s.railMeters);
  }
  assert.ok(lengths.get(box.id)>20&&lengths.get(rail.id)>20);
}
// Ride the released street line, from rest, with the same inputs as the HUD.
// A tre flip catches the approach rail. Manuals bridge successive flatground
// ollies after the rail so the judge can build a real ten-fold chain.
{
  const terrain=ValleyTerrain,mtn=ValleySports.create(terrain,ValleyPhysics),judge=ValleyChallenges.create(terrain);
  const rider=mtn.create(terrain.park.skateSpawn,'skate');judge.reset(rider);
  let lastTouch=-10,exitStarted=false,maximum=0,maxMeters=0;
  const events=new Set();
  for(let i=0;i<5000&&maximum<10;i++){
    const time=i*dt,z=rider.position.z;
    let fore=rider.grounded?1:0,steer=rider.grinding?Math.max(-1,Math.min(1,-2*rider.railBalance)):0;
    let charge=false,grab=false;
    if(z> -742){
      charge=z< -711.8&&z> -718;
      if(!rider.grounded&&!rider.grinding&&rider.airtime>.04&&rider.airtime<.25){grab=true;fore=1}
    }else if(rider.grounded){
      if(rider.manualWindow>.05&&!rider.manualActive)fore=-1;
      else if(rider.manualActive){fore=0;steer=-rider.manualBalance*.7}
      charge=time-lastTouch>.25&&time-lastTouch<.93;
    }else if(!rider.grinding&&rider.airtime>.04&&rider.airtime<.22){grab=true}
    const landings=rider.landingCount,serial=rider.trickSerial;
    mtn.step(rider,{fore,steer,charge,grab},dt);judge.step(rider,dt);
    if(landings!==rider.landingCount||(!rider.grinding&&!exitStarted&&z< -741))lastTouch=time;
    if(z< -741)exitStarted=true;
    if(serial!==rider.trickSerial)events.add(rider.trickName);
    maximum=Math.max(maximum,judge.info.combo);maxMeters=Math.max(maxMeters,rider.railMeters);
  }
  assert.equal(maximum,10);assert.ok(maxMeters>15);
  assert.ok(['360 Flip','Manual','Kickflip 翻板'].every(name=>events.has(name)));
}
console.log('All 20 chords, four ground disciplines flipping or crashing, Cork/Rodeo, switch re-entry, rear-wheel manuals, snow box and rail slides passed.');
