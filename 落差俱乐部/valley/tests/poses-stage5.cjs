'use strict';
const assert=require('node:assert/strict');
const T=require('../../vendor/three.min.js');
require('../skier.js');require('../gear-model.js');
const dt=1/60,v=new T.Vector3(),from=new T.Vector3(),up=new T.Vector3(0,1,0);
function fixture(gear){
  const model=ValleyGearModel.create(T,gear);
  const s={gear,position:{x:3,y:10,z:25},heading:0,normal:{x:0,y:1,z:0},grounded:true,
    velocity:{x:0,y:0,z:-5},speed:5,fore:0,compression:.12,pushHeld:false,brakeHeld:false,wipeout:-1};
  function advance(n=1){
    for(let i=0;i<n;i++)model.update(s,null,dt);
    model.root.updateMatrixWorld(true);
  }
  return {model,s,advance,bone:n=>model.root.getObjectByName(n)};
}
const {s,advance,bone}=fixture('ski');
const left=bone('left pole'),right=bone('right pole'),jacket=bone('pelvis / jacket');
const tip=pole=>v.set(0,1.077,0).applyQuaternion(pole.quaternion).add(pole.position);
s.fore=1;s.pushHeld=true;advance(60);
let planted=0,tipLow=Infinity,tipHigh=0,forwardHand=Infinity,aftHand=-Infinity;
for(let i=0;i<90;i++){
  advance();tipLow=Math.min(tipLow,tip(left).y);tipHigh=Math.max(tipHigh,tip(left).y);
  if(tip(left).y<.035&&tip(right).y<.035)planted++;
  forwardHand=Math.min(forwardHand,left.position.z);aftHand=Math.max(aftHand,left.position.z);
}
assert.ok(planted>=15&&tipLow>=0&&tipHigh>.12&&aftHand-forwardHand>.44,'Baskets plant together, push back and recover above the surface');
s.speed=23;advance(70);
assert.ok(jacket.rotation.x< -1.0&&jacket.position.y<.7&&Math.abs(left.position.x)<.18);
assert.ok(v.copy(up).applyQuaternion(right.quaternion).z>.97,'High-speed tuck points the pole almost straight aft');
s.fore=0;s.pushHeld=false;s.brakeHeld=true;s.speedCheck=.9;s.brakeSide=1;advance(70);
assert.ok(jacket.rotation.y>.35&&bone('left ski and boot').rotation.y<-.12&&right.position.x-left.position.x>.84,'Checked skis and countered shoulders');
s.brakeHeld=false;s.speedCheck=0;s.edge=.75;advance(60);
s.edge=-.025;advance();s.edge=-.5;advance(5);
assert.ok(left.position.z<right.position.z-.13&&tip(left).y<.04,'Only the new inside wrist plants on edge change');
advance(40);assert.ok(Math.abs(left.position.z-right.position.z)<.02);
s.grounded=false;s.spinRate=4;advance(60);
const separation=(bone('right ski and boot').rotation.y-jacket.rotation.y)*180/Math.PI;
assert.ok(separation>15&&separation<25);
const chatter=fixture('ski');
chatter.s.speed=29;chatter.advance(35);
const hipHeights=[],wristHeights=[];
for(let i=0;i<32;i++){
  chatter.advance();
  hipHeights.push(chatter.bone('pelvis / jacket').position.y);
  wristHeights.push(chatter.bone('right pole').position.y);
}
for(const h of [hipHeights,wristHeights]){
  const movement=Math.max(...h)-Math.min(...h);
  assert.ok(movement>.006&&movement<.036,'High-speed snow chatter remains in the centimetre range');
}
const fallback=fixture('ski');delete fallback.s.wipeout;fallback.s.stumble=1;
fallback.advance(22);assert.ok(fallback.model.headAnchor.getWorldPosition(v).y-fallback.s.position.y<.66);
for(const gear of ['ski','bike','skate']){
  const r=fixture(gear),j=r.model.headAnchor;
  r.s.normal={x:.18,y:Math.sqrt(1-.18**2-.24**2),z:-.24};
  const n=new T.Vector3().copy(r.s.normal),p=new T.Vector3().copy(r.s.position);
  r.advance();const standing=j.getWorldPosition(from).clone();
  for(const side of [-1,1]){
    r.s.wipeSide=side;r.s.wipePower=.92;r.s.wipeout=.5;r.s.stumble=.90;
    const saved=JSON.stringify(r.s);r.advance();assert.equal(JSON.stringify(r.s),saved);
    const eyeHeight=j.getWorldPosition(v).sub(p).dot(n);
    assert.ok(eyeHeight>.12&&eyeHeight<.70,gear+' rolls down onto a padded joint on a slope');
    if(gear==='skate')assert.ok(Math.abs(r.bone('Skateboard').getWorldPosition(v).sub(p).dot(n))<.002);
    r.s.stumble=0;r.s.wipeout=1;r.advance();
    assert.ok(j.getWorldPosition(v).distanceTo(standing)<.003,gear+' returns smoothly to riding height');
  }
  if(gear==='skate'){
    const mesh=r.model.root.children.find(o=>o.isSkinnedMesh);
    const weighted=new Set(Array.from(mesh.geometry.attributes.skinIndex.array).filter((_,i)=>i%4===0));
    assert.ok(!weighted.has(j.userData.index),'Winter goggles are absent from the skater mesh');
    const trim=new T.Color(0xd5ad72),color=mesh.geometry.attributes.color,indices=mesh.geometry.attributes.skinIndex;
    const torso=r.bone('pelvis / jacket').userData.index;
    for(let i=0;i<indices.count;i++)if(indices.getX(i)===torso){
      assert.ok(Math.abs(color.getX(i)-trim.r)+Math.abs(color.getY(i)-trim.g)>.0001,'Ski harness buckles on the street jacket');
    }
  }
}
console.log('Ski stroke, tuck, plant, hockey stop, '+separation.toFixed(1)+'° spin separation, street kit and three slope-supported recoveries passed.');

// Full extension reaches the printed board on all five grabs; no loose foot on a flip.
{
  const rig=fixture('snowboard'),board=rig.bone('Twin-tip snowboard');
  Object.assign(rig.s,{grounded:false,airtime:.65,compression:.31,trickPose:1});
  for(const id of [1,2,3,14,5]){
    rig.s.trickId=id;rig.advance();
    const front=[2,14,5].includes(id),arm=rig.bone((front?'right ':'left ')+'forearm');
    const hand=arm.localToWorld(new T.Vector3(0,.264,0));
    const grip=board.localToWorld(new T.Vector3(id===14||id===5?.14:-.14,.036,id===2?-.70:id===3?.70:id===5?.28:-.09));
    assert.ok(hand.distanceTo(grip)<.025,'Grabbing hand misses the board for trick '+id);
    for(const sign of [-1,1]){
      const boot=rig.bone((sign>0?'right ':'left ')+'ski and boot');
      assert.ok(boot.getWorldPosition(v).distanceTo(board.localToWorld(new T.Vector3(0,.052,-sign*.265)))<.001);
    }
  }
}
