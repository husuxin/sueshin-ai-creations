// Guests must not ride through pylons, use the player's takeoff line, or
// advance the background in a still photograph.
'use strict';
const assert=require('node:assert/strict');
const THREE=require('../../vendor/three.min.js');
require('../terrain.js');require('../cableway.js');require('../locals.js');
const terrain=ValleyTerrain,routes=ValleyLocals.patrols(terrain),cable=ValleyCableway.create(terrain);
const total=routes.reduce((n,r)=>n+r.seats.length,0);
assert.ok(total>=35);
let onBridge=false;
for(const route of routes){
  const pose={};
  let fastest=0,slowest=100,turn=0;
  for(let t=0;t<route.elapsed;t+=.08){
    const {x,y,z,speed,heading,lean,type,opacity}=route.sample(t,pose);
    if(opacity<.02)continue;
    fastest=Math.max(fastest,speed);slowest=Math.min(slowest,speed);
    turn=Math.max(turn,Math.abs(lean));
    assert.ok(Number.isFinite(heading)&&Math.abs(heading)<Math.PI*.5);
    for(const support of cable.supports)assert.ok(Math.hypot(x-support.x,z-support.z)>3.5);
    if(type==='bike'){
      assert.equal(y,terrain.park.rideHeight(x,z));
      if(Math.abs(z-terrain.park.bridge.z)<8&&y>terrain.getHeight(x,z)+.1)onBridge=true;
      for(const ramp of terrain.park.jumps)assert.ok(Math.hypot(x-ramp.x,z-ramp.z)>ramp.length);
    }else{
      assert.equal(y,terrain.getHeight(x,z));
      assert.ok(Math.abs(x-terrain.mainX(z))>4,'Leave the race line clear');
      assert.ok(z>terrain.spawn.z);
      assert.notEqual(terrain.getSurfaceType(x,z),'rock');
    }
  }
  assert.ok(fastest>slowest+1&&turn>.15);
}
assert.ok(onBridge);
const scene=new THREE.Scene(),weather={applyMaterial(){},info:{daylight:1}};
const people=ValleyLocals.create(THREE,terrain,scene,weather);
const poseAt=(x,z)=>Object.freeze({position:Object.freeze({x,y:terrain.getHeight(x,z),z})});
const eye=poseAt(0,2776),actors=[];
scene.traverse(o=>{if(o.isInstancedMesh)actors.push(o)});
function snapshot(){
  const data=[];
  for(const o of actors){
    assert.ok(o.count<o.instanceMatrix.count);
    assert.ok(o.castShadow&&o.receiveShadow);
    data.push(...o.instanceMatrix.array.subarray(0,o.count*16));
  }
  assert.ok(data.every(Number.isFinite));return data;
}
people.update(eye,0);
const start=snapshot();
assert.ok(start.length&&actors.length<=5);
people.update(eye,0);assert.deepEqual(snapshot(),start);
people.update(eye,.5);assert.notDeepEqual(snapshot(),start);
weather.info.daylight=.2;
people.update(poseAt(-60,113),0);assert.ok(snapshot().length);
assert.ok(scene.getObjectByName('Trail guests / tyre').count>=2);
people.update(poseAt(60,-820),0);assert.equal(snapshot().length,0);
assert.equal(scene.getObjectByName('Summit / snowcat & ski rack').visible,false);
console.log('Summit traffic, lift clearance, bridge, photo freeze and crowd culling passed.',total,'riders.');
