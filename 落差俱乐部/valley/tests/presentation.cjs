'use strict';
const assert=require('node:assert/strict');
require('../presentation.js');
require('../parkland.js');require('../terrain.js');require('../physics.js');require('../sports.js');
const clock=ValleyPresentation.create(),pose={};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`Expected ${a} to equal ${b}`);
clock.impact({heading:0,velocity:{x:-2,z:-20},lean:-.4,lastNormalImpact:9},22);
close(clock.advance(.05),0);clock.sample(pose);close(pose.wipeout,0);assert.equal(pose.wipeSide,-1);
close(clock.advance(.375),.375);clock.sample(pose);close(pose.wipeout,.5);
clock.advance(.376);clock.sample(pose);assert.equal(pose.wipeout,-1);
clock.switchGear();close(clock.advance(.11),.0363);close(clock.sample(pose),1);
clock.advance(.11);close(clock.sample(pose),0);
clock.advance(.04);const result={time:17.023,ghostDelta:-.175};
clock.complete(result);assert.ok(clock.advance(.60)<.60);clock.sample(pose);
close(pose.finishShot,.5);assert.equal(pose.finishResult,result);
clock.advance(.61);clock.sample(pose);assert.equal(pose.finishShot,-1);assert.equal(pose.finishResult,result);
clock.advance(1.8);clock.sample(pose);assert.equal(pose.finishResult,null);
clock.complete(result);clock.dismiss();close(clock.advance(.016),.016);clock.sample(pose);assert.equal(pose.finishResult,null);

// Approach the actual yard rail sideways, with the deck lower than its top.
const terrain=ValleyTerrain,world=ValleySports.create(terrain,ValleyPhysics),rail=terrain.park.rails[0];
const centre=rail.sample(.35),ground=terrain.getHeight(centre.x,centre.z);
function cross(side,above){
  const s=world.create({x:centre.x-.45*side,z:centre.z,heading:side*Math.PI/2},'skate');
  Object.assign(s.velocity,{x:side*5,y:.45,z:0});s.grounded=false;s.airtime=.1;
  s.position.y=above?centre.y+.55:centre.y-.12;
  let contacts=0;
  for(let i=0;i<24;i++){
    world.step(s,{},ValleyPhysics.fixedStep);contacts=Math.max(contacts,s.railHitCount);
    if(!above&&s.position.y>ground+.26)assert.ok((s.position.x-centre.x)*side<0,'The board stays on the incoming side of the tube');
  }
  assert.equal(s.trickSerial,0);assert.equal(s.grinding,false);
  if(above){assert.equal(contacts,0);assert.ok((s.position.x-centre.x)*side>.45);}
  else{assert.equal(contacts,1);assert.ok(s.railHitPower>.4);assert.ok(Math.abs(s.railHitPoint.y-centre.y)<.1);}
}
cross(1,false);cross(-1,false);cross(1,true);
console.log('Hit-stop, recovery, equipment and finish durations, dismissal and both sides of the yard rail passed.');
