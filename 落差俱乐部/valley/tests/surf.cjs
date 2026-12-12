// node valley/tests/surf.cjs — fixed-step riding on the production terrain
'use strict';
const assert=require('node:assert/strict');
require('../terrain.js');
require('../physics.js');
const surf=globalThis.ValleySurf,terrain=globalThis.ValleyTerrain,dt=ValleyPhysics.fixedStep;
function rider(){
  const s=ValleyPhysics.create(terrain,surf.spawn);
  surf.init(s,terrain);return s;
}
function ride(s,seconds,input){
  for(let i=0;i<Math.round(seconds/dt);i++){
    surf.step(s,input,dt,terrain);
    const {x,y,z}=s.position;
    assert.ok(Number.isFinite(s.speed)&&s.speed<20);
    assert.ok(surf.water(x,z)&&y>terrain.getHeight(x,z));
    assert.ok(Math.abs(Math.hypot(s.normal.x,s.normal.y,s.normal.z)-1)<1e-6);
    if(s.grounded)assert.ok(Math.abs(y-surf.height(x,z,s.surfTime)-.042)<1e-6);
  }
}
assert.equal(surf.shape(10,-411,98),98);
assert.ok(surf.basin(surf.spawn.x,surf.spawn.z));
const idle=rider(),s=rider();
ride(idle,16,{});
assert.ok(idle.paddling&&idle.activity.points===0&&idle.activity.progress===0);
ride(s,10,{fore:1});
assert.ok(!s.paddling&&s.surfMarks===1&&s.activity.points>=105);
ride(s,35,{fore:1});
assert.equal(s.activity.progress,1);assert.equal(s.activity.done,true);
const result=s.activity.points;
ride(s,30,{fore:1});
assert.equal(s.activity.points,result);
assert.ok(s.velocity.z>0,'the shore current turned the board back inland');
const stunt=rider();
ride(stunt,16,{fore:1});ride(stunt,1,{fore:1,charge:true});
ride(stunt,.25,{fore:1,grab:true});
assert.ok(!stunt.grounded&&stunt.position.y>surf.height(stunt.position.x,stunt.position.z,stunt.surfTime));
ride(stunt,1,{fore:1,grab:true});
assert.ok(stunt.grounded&&stunt.landingCount===1&&stunt.trickName==='抓板飞浪');
ride(stunt,.9,{fore:1,steer:1,grab:true});
assert.ok(stunt.trickName==='浪壁回切'&&stunt.velocity.x>2);
ride(stunt,3,{brake:1});
assert.ok(stunt.paddling&&Math.hypot(stunt.velocity.x,stunt.velocity.z)<.1);
console.log('Surface contact, paddling, buoy gate, 260 m ride, cutback, grab, braking and return current passed.',result);

const landed=surf.enter(rider(),{velocity:{x:9,y:-35,z:-12}});
assert.equal(landed.position.x,surf.spawn.x);
assert.equal(landed.speed,10);
assert.equal(landed.paddling,false);
ride(landed,2,{fore:1});
