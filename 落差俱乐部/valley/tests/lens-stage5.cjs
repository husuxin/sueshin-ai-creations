'use strict';
const assert=require('node:assert/strict');
const T=require('../../vendor/three.min.js');
require('../camera.js');
require('../gear-fx.js');

const ground={getHeight:()=>0}, dt=1/60, forward=new T.Vector3();
const s={position:{x:0,y:0,z:0},velocity:{x:0,y:0,z:-12},heading:0,landingCount:0,grounded:true,
  speed:12,surface:'dirt',lean:0,gear:'ski'};
const modes=['chase','goggles','tips','side'];
let minimumClearance=Infinity;
for(const id of modes){
  const cam=new T.PerspectiveCamera(60,1.6,.1,400);
  const rig=ValleyCamera.create(T,ground,cam);
  rig.setMode(id);rig.update(s,dt);
  const external=id==='chase'||id==='side',original=cam.quaternion.clone(),old=cam.position.clone();
  function advance(frames,h=0,v=0,dx=0,dy=0,held=false){
    for(let i=0;i<frames;i++){
      rig.look(h,v,dx,dy,held,dt);rig.update(s,dt);
      minimumClearance=Math.min(minimumClearance,cam.position.y-ground.getHeight(cam.position.x,cam.position.z));
    }
  }
  advance(85,1);advance(45,0,0,0,0,true);
  if(external)assert.ok(cam.position.clone().setY(0).dot(old.clone().setY(0))<0,id+' orbit in front of rider');
  assert.ok(cam.quaternion.angleTo(original)>2.4,id+' turns toward rear horizon');
  const held=cam.quaternion.clone();
  advance(34);assert.ok(cam.quaternion.angleTo(held)<.035,id+' retains held look during release grace');
  advance(150);assert.ok(cam.quaternion.angleTo(original)<.001,id+' returns to its own mount');

  advance(18,0,0,0,-6,true);advance(27,0,0,0,0,true);
  const pitch=cam.getWorldDirection(forward).y;
  advance(36,0,0,0,6,true);advance(27,0,0,0,0,true);
  assert.ok(pitch-cam.getWorldDirection(forward).y>.36,id+' right drag can look both up and down');
  advance(180);assert.ok(cam.quaternion.angleTo(original)<.003);

  let farthest=0;
  for(let i=0;i<72;i++){s.finishShot=i/71;rig.update(s,dt);farthest=Math.max(farthest,cam.position.distanceTo(old));}
  s.finishShot=-1;advance(105);
  assert.ok(farthest>2.5&&cam.position.distanceTo(old)<.001,id+' finish eases outside then returns');
  s.wipeout=.16;s.wipeSide=-1;s.wipePower=.25;rig.update(s,dt);
  const small=cam.quaternion.angleTo(original);
  s.wipePower=1;rig.update(s,dt);const large=cam.quaternion.angleTo(original);
  assert.ok(large>2.9*small&&large<.135,id+' proportional bounded impact');
  s.wipeout=-1;
}
assert.ok(minimumClearance>=.165);

// Test the actual line of sight over a ridge between the actor and the orbiting boom.
const ridge={getHeight:(x,z)=>3*Math.exp(-((x-3)**2)/.8-z*z/12)};
const cam=new T.PerspectiveCamera(),rig=ValleyCamera.create(T,ridge,cam);
rig.setMode('side');
for(let i=0;i<300;i++){
  rig.look(1,0,0,0,false,dt);rig.update(s,dt);
  assert.ok(cam.position.y>ridge.getHeight(cam.position.x,cam.position.z)+.85);
  for(let j=1;j<9;j++){
    const t=j/9;
    assert.ok(1.03+(cam.position.y-1.03)*t>=ridge.getHeight(t*cam.position.x,t*cam.position.z)+.185);
  }
}

const scene=new T.Scene(),fx=ValleyGearFX.create(T,scene,ground),geom=scene.children[0].geometry;
function types(){const a=geom.attributes.detail.array;return Array.from({length:geom.instanceCount},(_,i)=>a[i*4+2])}
for(const [gear,kind] of [['ski',3],['bike',4],['skate',5]]){
  fx.reset();fx.burst(s,gear);fx.update(s,0);
  assert.equal(geom.instanceCount,54);assert.ok(types().every(t=>t===kind));
}
fx.reset();s.surface='powder';fx.crash(s,1);fx.update(s,0);
assert.ok(types().filter(t=>t===7).length>=50);assert.ok(types().includes(3));
fx.reset();s.surface='concrete';fx.crash(s,1);fx.update(s,0);
assert.ok(types().includes(0)&&types().includes(8)&&types().includes(6));
fx.reset();fx.tap(s,.5);fx.update(s,0);
assert.ok(types().every(t=>t===2)&&geom.instanceCount>=6);

function lane(lean){
  const scene=new T.Scene(),fx=ValleyGearFX.create(T,scene,ground),g=scene.children[0].geometry;
  const b={...s,gear:'bike',surface:'dirt',lean,turnRate:lean};
  for(let i=0;i<70;i++)fx.update(b,dt);
  const a=g.attributes.centre.array,d=g.attributes.detail.array;
  let sum=0;const types=new Set();
  for(let i=0;i<g.instanceCount;i++){types.add(d[i*4+2]);sum+=a[i*3]}
  assert.ok([0,6,8].every(k=>types.has(k))&&g.instanceCount<289);
  return sum/g.instanceCount;
}
assert.ok(lane(1)<-.5&&lane(-1)>.5,'dust and stones throw outward on either turn');
console.log('Four manual camera rigs, timed return, terrain sightlines, finish, impacts, 54-particle swaps and directional roost passed.');
