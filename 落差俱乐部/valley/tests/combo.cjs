'use strict';
const assert=require('node:assert/strict');
require('../terrain.js');require('../physics.js');require('../sports.js');require('../challenges.js');
const terrain=ValleyTerrain,world=ValleySports.create(terrain,ValleyPhysics),dt=ValleyPhysics.fixedStep;
const game=ValleyChallenges.create(terrain);

// Successive ordinary Ollies at the apron of the new upper promenade. Every
// landing tap and release is delivered through the same input as the keyboard.
const skater=world.create({x:166,z:-706,heading:0},'skate');
game.reset(skater);
let groundTime=0,maximum=0;const events=new Set();
for(let i=0;i<2600;i++){
  const grounded=skater.grounded&&!skater.grinding;
  groundTime=grounded?groundTime+dt:0;
  const catchManual=groundTime>0&&groundTime<.12&&skater.landingCount>0;
  const input={fore:catchManual?-1:groundTime>.20&&skater.speed<5.4?1:0,
    steer:skater.manualActive?-skater.manualBalance:0,charge:groundTime>.30&&groundTime<1.4,
    grab:!grounded&&skater.airtime>.05&&skater.airtime<.31};
  world.step(skater,input,dt);game.step(skater,dt);
  maximum=Math.max(maximum,game.info.combo);
  if(skater.trickKind)events.add(skater.trickKind);
  assert.ok(game.info.combo<=10);
}
assert.equal(maximum,10);assert.ok(events.has('air')&&events.has('manual'));
assert.ok(game.info.score>8000);

// Leave the first street rail near its end with an Ollie. The second catch
// must come from the actual swept trajectory across the three-metre gap.
const yard=world.create(terrain.park.skateSpawn,'skate');game.reset(yard);
const rails=new Set();let priorRailCombo=0,peakCombo=0;
for(let i=0;i<4500&&yard.position.z> -774;i++){
  const z=yard.position.z,onFirst=yard.grinding&&yard.ride.rail.id==='yard-line';
  const input={fore:yard.grounded?1:0,steer:yard.grinding?-1.9*yard.railBalance:0,
    charge:(z< -711&&z> -718)||(onFirst&&yard.ride.railU>.4&&yard.ride.railU<.96),
    grab:!yard.grounded&&!yard.grinding&&yard.airtime>.04&&yard.airtime<.23};
  world.step(yard,input,dt);game.step(yard,dt);
  if(yard.grinding)rails.add(yard.ride.rail.id);
  if(rails.size===1)priorRailCombo=Math.max(priorRailCombo,game.info.combo);
  peakCombo=Math.max(peakCombo,game.info.combo);
}
assert.deepEqual([...rails],['yard-line','yard-link']);assert.ok(peakCombo>priorRailCombo);

// A fixed serial is a single trick even when the award persists in state.
// During the same clean touchdown the generic landing and named trick share
// exactly one multiplier. A new crash clears the chain and awards no points.
const s=world.create({x:166,z:-706,heading:0},'skate');
game.reset(s);s.grounded=false;s.airtime=.8;game.step(s,dt);
Object.assign(s,{grounded:true,lastAirtime:.8,lastLanding:'clean',landingCount:1,trickKind:'air',
  trickName:'Heelflip',trickSerial:1,trickPoints:170,lastLandingAlignment:0,lastLandingIncidence:0});
game.step(s,dt);assert.equal(game.info.combo,1);
const credited=game.info.score;
for(let i=0;i<260;i++)game.step(s,dt);
assert.equal(game.info.score,credited);
Object.assign(s,{grounded:false,airtime:.75});game.step(s,dt);
Object.assign(s,{grounded:true,lastAirtime:.75,lastLanding:'crash',landingCount:2});game.step(s,dt);
assert.equal(game.info.combo,0);assert.equal(game.info.score,credited);
console.log('Real street Ollies and manuals reach ×10; an Ollie links both 3D rails. Repeated serials, simultaneous landing awards and crash loss passed.');
