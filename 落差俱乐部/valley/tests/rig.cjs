'use strict';
const assert=require('node:assert/strict');
const T=require('../../vendor/three.min.js');
require('../skier.js');
require('../gear-model.js');
require('../adventure-model.js');
require('../crag.js');

const V=(...p)=>new T.Vector3(...p),dt=1/60,degrees=180/Math.PI;
const peak={knee:0,elbow:0,ankle:0,bar:0,pedal:0,step:0,turn:0};
let samples=0,clearance=Infinity;

function checkSkin(mesh){
  const {position,skinIndex:i,skinWeight:w}=mesh.geometry.attributes;
  const bones=mesh.skeleton.bones;
  const blends=new Set();
  for(let p=0;p<w.count;p++){
    assert.ok(Math.abs(w.getX(p)+w.getY(p)+w.getZ(p)+w.getW(p)-1)<1e-6);
    if(w.getX(p)<.01||w.getY(p)<.01)continue;
    blends.add(bones[i.getY(p)].name);
    const vertex=mesh.applyBoneTransform(p,V().fromBufferAttribute(position,p));
    assert.ok(Number.isFinite(vertex.lengthSq()));
  }
  for(const side of ['left','right']){
    for(const seam of ['thigh / crease','upper arm / crease','upper arm / yoke']){
      assert.ok(blends.has(side+' '+seam),'Missing blended seam at '+side+' '+seam);
    }
  }
}

function actor(gear){
  const factory=['horse','surf','climb'].includes(gear)?ValleyAdventureModel:ValleyGearModel;
  const model=factory.create(T,gear),bone=name=>model.root.getObjectByName(name);
  const body=bone('pelvis / jacket'),clothes=bone('Skier / clothing and equipment');
  const s={position:V(),normal:V(0,1,0),velocity:V(),speed:5,heading:0,gear,grounded:true};
  const limbs=['left ','right '].map((side,index)=>({
    hip:bone(side+'thigh'),knee:bone(side+'shin'),foot:bone(side+'ski and boot'),
    shoulder:bone(side+'upper arm'),elbow:bone(side+'forearm'),sign:index?1:-1,
    pedal:gear==='bike'&&bone('Sprung frame').children.filter(b=>b.name==='Flat pedal')[index],
  }));
  const joints=limbs.flatMap(l=>[l.hip,l.knee,l.shoulder,l.elbow]);
  const last=joints.map(()=>({position:V(),rotation:new T.Quaternion()}));
  function sample(track=false){
    model.update(s,null,dt);
    model.root.updateMatrixWorld(true);
    samples++;
    for(const {hip,knee,foot,shoulder,elbow,sign,pedal} of limbs){
      // All four links live in rider space. Test their actual transformed end points.
      const ankle=V(0,.436,0).applyMatrix4(knee.matrix);
      const wrist=V(0,.264,0).applyMatrix4(elbow.matrix);
      const socket=gear==='ski'?V(0,.185,.028):V(0,.085,.01);
      assert.ok(V(0,.427,0).applyMatrix4(hip.matrix).distanceTo(knee.position)<1e-6);
      assert.ok(V(0,.284,0).applyMatrix4(shoulder.matrix).distanceTo(elbow.position)<1e-6);
      peak.ankle=Math.max(peak.ankle,ankle.distanceTo(socket.applyMatrix4(foot.matrix)));
      const flex=(a,b,end)=>b.position.clone().sub(a.position).angleTo(end.sub(b.position))*degrees;
      const leg=flex(hip,knee,ankle),arm=flex(shoulder,elbow,wrist);
      assert.ok(leg>7&&leg<147&&arm>7&&arm<150,gear+' flexion '+leg+'/'+arm);
      peak.knee=Math.max(peak.knee,leg);
      peak.elbow=Math.max(peak.elbow,arm);
      if(pedal&&s.grounded){
        const handle=bone('Rotating handlebar').localToWorld(V(sign*.314,.956,-.463));
        peak.bar=Math.max(peak.bar,handle.distanceTo(elbow.localToWorld(V(0,.264,0))));
        const sole=foot.localToWorld(V(0,-.01,0));
        peak.pedal=Math.max(peak.pedal,sole.distanceTo(pedal.localToWorld(V(0,.013,0))));
      }
      if(!s.grounded){
        const p=body.worldToLocal(knee.getWorldPosition(V()));
        clearance=Math.min(clearance,Math.hypot(p.x,Math.max(.08-p.y,p.y-.4,0),p.z));
      }
    }
    joints.forEach((joint,i)=>{
      assert.equal(joint.scale.y,1,gear+' must not stretch '+joint.name);
      if(track){
        peak.step=Math.max(peak.step,joint.position.distanceTo(last[i].position));
        peak.turn=Math.max(peak.turn,joint.quaternion.angleTo(last[i].rotation));
      }
      last[i].position.copy(joint.position);
      last[i].rotation.copy(joint.quaternion);
    });
  }
  return {s,sample,clothes};
}

// Vary suspension and pedal phase independently of lean and compression.
for(const gear of ['ski','snowboard','bike','skate','wingsuit','horse','surf','climb']){
  const {s,sample,clothes}=actor(gear);
  if(gear==='climb')ValleyCrag.init(s);
  for(let i=0;i<504;i++){
    const c=i*2*Math.PI/63;
    Object.assign(s,{speed:12,cadence:c,drive:(i%60)/60,lean:Math.sin(c),compression:.5+.5*Math.cos(.13*c),
      frontTravel:.56+.43*Math.sin(c*.34),rearTravel:.55+.4*Math.sin(c*.51),fore:Math.sin(c*.89),
      turnRate:Math.cos(c*.75),paddle:.5+.5*Math.cos(c),manual:Math.sin(c*.53)*.5+.5});
    if(gear==='climb')ValleyCrag.step(s,{fore:1,steer:i<50?1:0,charge:i%112===0},dt);
    sample();
  }
  checkSkin(clothes);
}

// A slow sweep through each grab catches flips in the elbow plane between key poses.
for(const gear of ['ski','snowboard','bike']){
  const {s,sample}=actor(gear);
  Object.assign(s,{grounded:false,airtime:.6,compression:.93});
  const tricks=gear==='bike'?[6,7,8,9]:[1,2,3,gear==='ski'?4:14,5];
  for(const trickId of tricks)for(const h of [-1,0,1]){
    for(let i=0;i<=240;i++){
      const t=i/240;
      Object.assign(s,{trickId,fore:h,spinRate:h*4,lean:h*.28,grab:t,trickPose:t,cadence:7*t,
        barSpin:trickId===7?Math.PI*2*t:0,whip:trickId===6?.8*t:0});
      sample(i>18); // let the changed spin input settle before measuring continuity
    }
  }
}
assert.ok(peak.ankle<1e-6&&peak.bar<1e-6&&peak.pedal<.001,'Contact drift '+JSON.stringify(peak));
assert.ok(peak.step<.04&&peak.turn<.14,'IK discontinuity '+JSON.stringify(peak));
assert.ok(clearance>.23,'Knee intersects jacket at '+clearance+' m');
console.log('Rig samples',samples,'peak errors (m), flexion (degrees), per-step turn (rad)',peak,'minimum spine clearance',clearance);
