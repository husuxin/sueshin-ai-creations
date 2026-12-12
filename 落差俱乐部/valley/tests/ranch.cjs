// Complete the race using only the same controls available on the keyboard.
// The tests also exercise missing, striking and cleanly clearing a hurdle.
'use strict';
const assert=require('node:assert/strict');
const THREE=require('../../vendor/three.min.js');
require('../terrain.js');require('../ecology.js');require('../physics.js');require('../sports.js');
const t=ValleyTerrain,ranch=ValleyRanch,dt=ValleyPhysics.fixedStep;
const world=ValleySports.create(t,ValleyPhysics);
function start(){
  const s=world.create(ranch.spawn,'ski');
  s.gear='horse';ranch.init(s,t);
  return s;
}
function run(s,seconds,controls){
  for(let i=0;i<Math.round(seconds/dt);i++)ranch.step(s,controls,dt,t);
}
const stationary=start(),origin={...stationary.position};
run(stationary,2,{});assert.deepEqual(stationary.position,origin);
run(stationary,1,{fore:1});assert.equal(stationary.horseGait,2);
run(stationary,1.8,{fore:1,grab:true});assert.equal(stationary.horseGait,3);
assert.ok(stationary.ranch.stamina<.9);
run(stationary,3,{brake:1});assert.ok(stationary.speed<.01);
run(stationary,1,{fore:-1});assert.ok(stationary.velocity.z>0);
assert.ok(stationary.ranch.stamina>.95);

function race(jump,boost,skip=false){
  const s=start(),maxTicks=80/dt;let steer=0,charge=false;
  for(let i=0;i<maxTicks&&!s.activity.done;i++){
    // A human-like key change interval. Aim a little ahead through each bend.
    if(i%10===0){
      const x=ranch.track(s.position.z-11)+(skip&&s.position.z> -366?11*Math.max(0,Math.min(1,(-s.position.z-300)/28)):0);
      const yaw=Math.atan2(x-s.position.x,11)-s.heading;
      steer=Math.abs(yaw-.14*s.turnRate)>.055?Math.sign(yaw-.14*s.turnRate):0;
      charge=jump&&s.fenceAhead>Math.min(10,s.speed*.54+.7)&&s.fenceAhead<26;
    }
    ranch.step(s,{fore:1,steer,charge,grab:boost},dt,t);
    assert.ok(Number.isFinite(s.velocity.y)&&Number.isFinite(s.speed)&&s.speed<23);
    assert.ok(s.activity.progress>=0&&s.activity.progress<=1);
    assert.ok(s.position.y>=t.getHeight(s.position.x,s.position.z)-1e-5);
  }
  assert.equal(s.activity.done,true);assert.equal(s.activity.progress,1);
  const score={...s.activity};run(s,1,{brake:1});assert.deepEqual(s.activity,score);
  return s;
}
const clean=race(true,false),hit=race(false,false),sprint=race(true,true),miss=race(true,false,true);
assert.equal(clean.jumpsCleared,6);assert.equal(clean.landingCount,6);
assert.equal(clean.jumpsHit,0);assert.equal(hit.jumpsHit,6);
assert.equal(miss.ranch.miss,1);assert.equal(sprint.jumpsCleared,6);
assert.ok(sprint.activity.points>clean.activity.points&&clean.activity.points>miss.activity.points&&miss.activity.points>hit.activity.points);
assert.ok(sprint.ranch.time<clean.ranch.time);
for(const [x,z] of ranch.points){
  assert.equal(ranch.track(z),x);
  assert.equal(t.getSurfaceType(x,z),'dirt');
}
const trees=ValleyEcology.placements(t).filter(p=>ranch.weight(p.x,p.z)>.3);
assert.ok(trees.length>100);assert.ok(trees.every(p=>Math.abs(p.x-ranch.track(p.z))>=16));
const scene=new THREE.Scene(),air={applyMaterial(){},info:{daylight:1}},render=ranch.create(THREE,t,scene,air);
render.update(clean,0);
const poles=scene.getObjectByName('Pine Cross / hurdles and straw');
const before=poles.instanceMatrix.array.slice();
render.update(hit,0);
assert.notDeepEqual(poles.instanceMatrix.array,before);
render.update(clean,0);assert.deepEqual(poles.instanceMatrix.array,before);
const gallop=start();run(gallop,3.1,{fore:1});
const dust=scene.getObjectByName('Pine Cross / hoof spray');
for(let i=0;i<40;i++){run(gallop,1/60,{fore:1});render.update(gallop,1/60)}
assert.ok(dust.visible&&dust.geometry.drawRange.count>0);
const frozen=dust.geometry.attributes.position.array.slice();
render.update(gallop,0);assert.deepEqual(frozen,dust.geometry.attributes.position.array);
render.update({position:t.peaks[0]},0);assert.equal(poles.parent.visible,false);
console.log('Six jump standards, contact, misses, reins, gallop, sprint, trees and draw culling passed.',
  clean.activity.title,sprint.activity.title);
