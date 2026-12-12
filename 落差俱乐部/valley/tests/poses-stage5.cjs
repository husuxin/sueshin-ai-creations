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
// Idle gestures remain visual and the lid centre follows the helmet on all five rigs.
for(const gear of ['ski','bike','skate','snowboard','wingsuit']){
  const r=fixture(gear),eye=r.bone('eyelids');
  r.s.speed=0;r.s.velocity.z=0;
  const original=JSON.stringify(r.s);
  r.advance(208);
  assert.ok(eye.scale.y<.1,'Lids close during a blink');
  r.advance(8);
  assert.ok(eye.scale.y>.99,'Lids reopen');
  const p=r.model.headAnchor.worldToLocal(eye.getWorldPosition(new T.Vector3()));
  assert.ok(p.distanceTo(new T.Vector3(0,-.018,0))<1e-6);
  assert.equal(JSON.stringify(r.s),original,'Portrait animation never moves the simulated athlete');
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
    // All sports now share a sculpted head. Only the visor has a .94 metal finish.
    const {skinIndex,kitFinish}=mesh.geometry.attributes;
    let faceVertices=0;
    for(let i=0;i<skinIndex.count;i++)if(skinIndex.getX(i)===j.userData.index){
      faceVertices++;
      assert.ok(kitFinish.getY(i)<.9,'Winter goggles are absent from the skater mesh');
    }
    assert.ok(faceVertices>0,'The skater retains the shared head');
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

// Check in each ski's own reference frame so the same grip survives a spin.
for(const gear of ['ski','snowboard']){
  const rig=fixture(gear);
  Object.assign(rig.s,{grounded:false,airtime:.65,compression:.94,grab:1,trickPose:1});
  for(const id of [1,2,3,gear==='ski'?4:14,5]){
    for(const sign of [-1,0,1]){
      Object.assign(rig.s,{trickId:id,spinRate:4*sign,lean:.28*sign,fore:sign});
      rig.advance(40);
      for(const side of ['left ','right ']){
        const board=rig.bone(gear==='ski'?side+'ski and boot':'Twin-tip snowboard');
        const knee=board.worldToLocal(rig.bone(side+'shin').getWorldPosition(v));
        assert.ok(knee.y>.09,gear+' knee folds below the running surface on trick '+id);
      }
      if(gear==='ski'){
        const hand=rig.bone((id>=3?'right ':'left ')+'forearm').localToWorld(new T.Vector3(0,.264,0));
        const board=rig.bone((id===3||id===5?'right ':'left ')+'ski and boot');
        const grip=board.worldToLocal(hand);
        assert.ok(Math.abs(grip.z-[0,-.218,-.61,.57,-.218,.235][id])<.015);
        assert.ok(Math.abs(grip.y-.029)<.015&&Math.abs(Math.abs(grip.x)-.05)<.01);
      }
    }
  }
  const torso=rig.bone('pelvis / jacket'),airHeight=torso.position.y;
  Object.assign(rig.s,{grounded:true,grab:0,trickId:0,trickPose:0,compression:.4});
  rig.advance();
  assert.ok(Math.abs(torso.position.y-airHeight)<.05,'Touchdown snaps the torso in one frame');
  rig.advance(24);
  assert.ok(torso.position.y>airHeight+.08,'The hips must recover after contact');
}

{
  const r=fixture('bike');
  Object.assign(r.s,{grounded:false,airtime:.6,trickPose:1,compression:.19});
  for(const trickId of [6,7,8,9]){
    Object.assign(r.s,{trickId,barSpin:trickId===7?Math.PI:0,whip:trickId===6?1:0});
    r.advance();
    for(const side of ['left ','right ']){
      assert.ok(r.bone(side+'forearm').scale.y<1.025,'Bike trick stretches a sleeve');
      assert.ok(r.bone(side+'shin').scale.y<1.04,'Bike trick stretches a boot');
    }
  }
}

{
  require('../contrails.js');
  const r=fixture('wingsuit'),scene=new T.Scene(),trails=ValleyContrails.create(T,scene);
  const wake=scene.children[0],positions=wake.geometry.attributes.position;
  Object.assign(r.s,{grounded:false,airtime:1,lean:.5,fore:1,speed:29});
  for(let frame=0;frame<90;frame++){
    r.s.position.z-=29*dt;r.s.fore=Math.cos(frame*.11);
    r.advance();trails.update(r.s,r.model.root,dt);
    if(!frame)continue;
    const direction=r.model.headAnchor.getWorldDirection(v).negate();
    assert.ok(direction.z<-.75,'Visor should face along the flight path');
    for(const [i,name] of ['left forearm','right forearm'].entries()){
      const hand=r.bone(name).localToWorld(new T.Vector3(0,.264,0));
      assert.ok(hand.distanceTo(v.fromBufferAttribute(positions,i*2))<.002,'Trail detaches from wrist while banking');
    }
  }
  const colors=wake.geometry.attributes.color;
  assert.ok(colors.getW(0)===1&&colors.getW(colors.count-1)===0);
  trails.reset();assert.equal(wake.visible,false);
}
console.log('Ten grab contacts, knee clearance, landing recovery, MTB proportions and dynamic wing trails passed.');
