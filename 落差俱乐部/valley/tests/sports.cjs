'use strict';
const assert=require('node:assert/strict');
require('../parkland.js');
require('../terrain.js');
require('../physics.js');
require('../sports.js');
const ski=ValleyPhysics,h=ski.fixedStep;
const flat={spawn:{x:0,z:0,heading:0},getHeight:()=>0,getSurfaceType:()=> 'concrete',
  getNormal:(x,z,n={})=>Object.assign(n,{x:0,y:1,z:0})};
flat.getContactNormal=flat.getNormal;
const factory=(t=flat)=>ValleySports.create(t,ski);
function run(world,s,seconds,input){
  for(let i=0;i<Math.round(seconds/h);i++)world.step(s,typeof input==='function'?input(s,i*h):input||{},h);
}
function equalPose(a,b){
  assert.deepEqual(a.position,b.position);assert.deepEqual(a.velocity,b.velocity);assert.equal(a.heading,b.heading);
}
function snapshot(s){return {position:{...s.position},velocity:{...s.velocity},heading:s.heading}}
const report={};
{
  const field={...flat,getSurfaceType:()=> 'groomed'},world=factory(field);
  const s=world.create(field.spawn);
  run(world,s,3,{fore:1,brake:1});assert.equal(s.speed,0);
  run(world,s,3,{fore:1});assert.ok(s.speed>2&&s.speed<3.8&&s.position.z<-3);
  run(world,s,15,{});assert.equal(s.speed,0);
  run(world,s,2,{fore:1});assert.ok(s.speed>2,'Pole again after coasting to rest');
  const reference=structuredClone(s);
  for(const rider of [s,reference]){rider.speed=10;rider.velocity.z=-10}
  run(world,s,1,{fore:1});
  for(let i=0;i<4;i++)ski.step(reference,{fore:1},.25,field);
  assert.ok(Math.abs(s.speed-reference.speed)<1e-8,'No pole boost at carving speed');
}
{
  const world=factory(ValleyTerrain),s=world.create(ValleyTerrain.spawn),reference=ski.create(ValleyTerrain);
  for(let i=0;i<1500;i++){
    const controls={fore:Math.sin(i*.032),steer:Math.sin(i*.012)*.37,charge:i>450&&i<525};
    world.step(s,controls,h);ski.step(reference,controls,h,ValleyTerrain);
    equalPose(s,reference);assert.equal(s.grounded,reference.grounded);
  }
  for(const flight of [true,false]){
    s.grounded=!flight;
    Object.assign(s.velocity,{x:6.5,y:flight?7:-5,z:-23});s.heading=.8;
    for(const gear of ['bike','skate','ski']){
      const old=snapshot(s);world.equip(s,gear);equalPose(s,old);assert.equal(s.gear,gear);
    }
  }
}
{
  const world=factory(),bike=world.create(flat.spawn,'bike'),skate=world.create(flat.spawn,'skate');
  run(world,bike,3,{fore:1});run(world,skate,3,{fore:1});assert.ok(bike.speed>4&&skate.speed>2);
  report.flatAcceleration=[bike.speed,skate.speed].map(x=>+x.toFixed(2));
  const coast=world.create(flat.spawn,'bike'),brake=world.create(flat.spawn,'bike');
  coast.velocity.z=brake.velocity.z=-13;run(world,coast,1,{});run(world,brake,1,{brake:1});
  assert.ok(coast.speed>12&&brake.speed<7);
  assert.ok(brake.frontTravel>coast.frontTravel+.1);
  for(const gear of ['bike','skate']){
    const turn=world.create(flat.spawn,gear);turn.velocity.z=-10;
    run(world,turn,1.05,{steer:1});
    assert.ok(turn.position.x>1&&turn.heading>.60);
    assert.ok(Math.abs(turn.lean)>.3);
  }
}
{
  const world=factory(),s=world.create(flat.spawn,'skate');s.velocity.z=-7;
  run(world,s,.55,{charge:true});world.step(s,{},h);assert.equal(s.grounded,false);
  let max=0,highest=0;
  for(let i=0;i<240&&!s.grounded;i++){
    world.step(s,{grab:i>=3&&i<12},h);max=Math.max(max,s.boardRoll);highest=Math.max(highest,s.position.y);
  }
  assert.equal(s.lastLanding,'clean');assert.ok(max>6.28&&highest>1.1);
  assert.equal(s.trickName,'Kickflip 翻板');assert.ok(s.trickPoints>=180);const n=s.trickSerial;
  run(world,s,1,{grab:true});assert.equal(s.trickSerial,n);
  report.kickflip={height:+highest.toFixed(2),points:s.trickPoints};
}
{
  const deck={...flat,park:{rideHeight:(x,z)=>Math.abs(z)<2?2:0,rideNormal:flat.getNormal}};
  const world=factory(deck),s=world.create(flat.spawn);s.velocity.z=-3;
  const old=snapshot(s);world.equip(s,'bike');equalPose(s,old);
  world.step(s,{},h);assert.ok(s.position.y<.001&&s.underDeck);
  run(world,s,1.2,{});assert.equal(s.underDeck,false);
  const high=world.create(flat.spawn,'bike');assert.equal(high.position.y,2);
  world.equip(high,'ski');assert.equal(high.grounded,false);world.step(high,{},h);
  assert.ok(high.position.y>1.99&&high.position.y<2);
}
const terrain=ValleyTerrain;
assert.ok(terrain.park?.rails.length,'The released map must expose its real contact rails');
{
  const world=factory(terrain),s=world.create(terrain.park.skateSpawn,'skate');
  let startZ,travel=0,hadRail=false,air=false;
  for(let i=0;i<3600;i++){
    const z=s.position.z,charge=z< -711&&z> -718;
    world.step(s,{fore:1,charge,steer:s.grinding?-2*s.railBalance:0},h);air||=!s.grounded&&!s.grinding;
    if(s.grinding){
      if(!hadRail)startZ=z;
      hadRail=true;travel=Math.max(travel,s.railMeters);assert.ok(s.position.y>=terrain.getHeight(s.position.x,s.position.z)+.23);
    }
    if(hadRail&&!s.grinding)break;
  }
  assert.ok(air&&hadRail,'An ollie from the skate spawn lands on the real 3D rail');
  assert.ok(travel>3&&s.trickName.startsWith('磨杆'),JSON.stringify({startZ,travel,speed:s.speed,pos:s.position,trick:s.trickName}));
  report.yardGrind={meters:+travel.toFixed(2),entryZ:+startZ.toFixed(2),points:s.trickPoints};
}
{
  const world=factory(terrain),j=terrain.park.jumps[0];
  function riding(pump){
    const s=world.create({x:j.x,z:j.z+23,heading:0},'bike');s.velocity.z=-14;
    let energy=0,launch,highest=0,largestWhip=0,compression=0;
    for(let i=0;i<1800;i++){
      const z=s.position.z,previouslyGrounded=s.grounded;
      const input={charge:pump&&z<j.z+13&&z>j.z+1.45,grab:!s.grounded&&s.airtime>.1&&s.airtime<.43};
      if(s.ride)energy=Math.max(energy,s.ride.pumpWork);
      world.step(s,input,h);compression=Math.max(compression,s.frontTravel,s.rearTravel);
      if(!s.grounded&&previouslyGrounded&&!launch)launch={speed:s.speed,z:s.position.z};
      highest=Math.max(highest,s.position.y-terrain.getHeight(s.position.x,s.position.z));
      largestWhip=Math.max(largestWhip,Math.abs(s.whip));
      if(s.landingCount)break;
    }
    assert.ok(launch&&highest>1.6&&s.lastAirtime>.45,JSON.stringify({launch,highest,p:s.position}));
    return {launch,highest,energy,largestWhip,compression,points:s.trickPoints,impact:s.lastNormalImpact,angle:s.lastLandingIncidence,alignment:s.lastLandingAlignment,landing:s.lastLanding};
  }
  const passive=riding(false),pump=riding(true);
  assert.ok(pump.energy>.2&&pump.launch.speed>passive.launch.speed+.15,JSON.stringify({pump,passive}));
  assert.ok(pump.largestWhip>.5&&pump.points>90,JSON.stringify({pump,passive}));
  assert.ok(pump.compression>passive.compression+.04);
  report.woodRamp={coast:+passive.launch.speed.toFixed(2),pump:+pump.launch.speed.toFixed(2),whipPoints:pump.points};
}
console.log('Wheel handling, continuous swaps, kickflip, real plywood pump/whip and town rail passed.',report);
