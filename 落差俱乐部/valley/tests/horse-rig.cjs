// Run the production animation against a full steering and jumping sequence.
// These limits measure the transforms that drive the visible skinned mesh.
'use strict';
const assert=require('node:assert/strict'),T=require('../../vendor/three.min.js');
const crypto=require('node:crypto');
for(const key of ['terrain','ecology','physics','sports','skier','gear-model','adventure-model'])require('../'+key+'.js');
const terrain=ValleyTerrain,world=ValleySports.create(terrain,ValleyPhysics),dt=ValleyPhysics.fixedStep;
const rig=ValleyAdventureModel.create(T,'horse'),mount=rig.root.children[1],skin=mount.skeleton;
const bone=name=>rig.root.getObjectByName(name);
const V=()=>new T.Vector3(),rest=b=>V().setFromMatrixPosition(skin.boneInverses[skin.bones.indexOf(b)]).negate();
const {position,bayUV,skinWeight,skinIndex}=mount.geometry.attributes;
assert.equal(crypto.createHash('sha256').update(Buffer.from(ValleyBayGLB,'base64')).digest('hex'),
  '47cc6fa8c44b2949723bb55b2fadb984a2b3848167ce32f85b349cfd496c2335');
assert.equal(rig.root.children.length,2);
assert.ok(mount.geometry.index.count/3<34000);
let weighted=0,coated=0;
for(let i=0;i<position.count;i++){
  const weights=new T.Vector4().fromBufferAttribute(skinWeight,i);
  assert.ok(Math.abs(weights.manhattanLength()-1)<1e-6);
  assert.ok(new T.Vector4().fromBufferAttribute(skinIndex,i).toArray().every(k=>k<skin.bones.length));
  if(bayUV.getZ(i)>0){
    coated++;if(weights.x>0&&weights.y>0)weighted++;
  }
}
assert.equal(coated,13710);assert.ok(weighted>2000);
assert.equal(mount.geometry.index.array.filter(i=>i<coated).length,19526*3);
const fore=V(),hind=V(),at=V(),other=V();
const legs=['fore -1','fore 1','hind -1','hind 1'].map(name=>{
  const [upper,lower,cannon,hoof]=['muscle','forearm','cannon','hoof'].map(key=>bone(name+' / '+key));
  const rear=name.startsWith('hind'),ankle=V().set(0,rear?.19:.188,rear?.089:.086);
  const joints=[rest(upper),rest(lower),rest(cannon),rest(hoof).add(ankle)];
  const lengths=joints.slice(1).map((v,i)=>v.distanceTo(joints[i]));
  return {upper,lower,cannon,hoof,rear,ankle,lengths};
});
const reins=[-1,1].map(d=>[bone('leather rein '+d+' / 5'),bone((d===1?'right':'left')+' forearm')]);
let count=0,support=0,samples=0,slip=0,miss=0,stretch=0,grip=0,topSpeed=0;
for(const grab of [true,false]){
  const s=world.create(ValleyRanch.spawn,'ski');
  s.gear='horse';ValleyRanch.init(s,terrain);rig.reset();
  let steer=0,charge=false;
  for(let frame=0;frame<80/dt&&!s.activity.done;frame++){
    if(frame%10===0){
      const yaw=Math.atan2(ValleyRanch.track(s.position.z-11)-s.position.x,11)-s.heading;
      steer=Math.abs(yaw-.14*s.turnRate)>.055?Math.sign(yaw-.14*s.turnRate):0;
      charge=s.fenceAhead>Math.min(10,s.speed*.54+.7)&&s.fenceAhead<26;
    }
    ValleyRanch.step(s,{fore:1,steer,charge,grab},dt,terrain);
    if(frame%2)continue;
    rig.update(s,terrain,dt*2);rig.root.updateMatrixWorld(true);count++;
    for(const side of [0,1]){
      const distance=legs[side].hoof.position.distanceTo(legs[side+2].hoof.position);
      assert.ok(distance>.2,'fore and hind shoes crossed during a gait transition');
    }
    for(const leg of legs){
      const {upper,lower,cannon,hoof,rear,ankle,lengths}=leg;
      const A=upper.position,B=lower.position,C=cannon.position;
      const D=at.copy(ankle).applyMatrix4(hoof.matrix);
      stretch=Math.max(stretch,Math.abs(A.distanceTo(B)-lengths[0]),Math.abs(B.distanceTo(C)-lengths[1]),Math.abs(C.distanceTo(D)-lengths[2]));
      assert.ok(fore.subVectors(B,A).cross(hind.subVectors(C,B)).x*(rear?-1:1)>0,'elbow/stifle reversed');
      assert.ok(fore.subVectors(C,B).cross(hind.subVectors(D,C)).x*(rear?1:-1)>0,'knee/hock reversed');
      if(frame)topSpeed=Math.max(topSpeed,leg.last.distanceTo(hoof.position)/(2*dt));
      leg.last=hoof.position.clone();
      if(hoof.userData.planted){
        assert.ok(s.grounded);support++;
        const p=V().setFromMatrixPosition(hoof.matrixWorld);
        miss=Math.max(miss,Math.abs(terrain.getHeight(p.x,p.z)-p.y));
        if(frame&&leg.lastContact){
          slip=Math.max(slip,p.distanceTo(leg.lastContact));samples++;
        }
        leg.lastContact=p;
      }else leg.lastContact=null;
    }
    for(const [rein,wrist] of reins){
      grip=Math.max(grip,at.set(0,1,0).applyMatrix4(rein.matrix).distanceTo(other.set(0,.264,0).applyMatrix4(wrist.matrix)));
    }
  }
  assert.equal(s.jumpsCleared,6);assert.equal(s.landingCount,6);
}
assert.ok(count>4000&&support>2500&&samples>2100);
assert.ok(miss<.004&&slip<.0001&&grip<.0001&&stretch<.0001,'contact or bone error');
assert.ok(topSpeed<25,'stance or gait transition popped');
console.log('Bay horse • two six-fence courses',{count,support,samples,weighted,miss,slip,grip,stretch,topSpeed});

// The centre can turn without translating. Check a point off-centre on each
// sole, so a hoof spinning in place would fail even if its pivot stayed put.
const s=world.create(ValleyRanch.spawn,'ski');
s.gear='horse';ValleyRanch.init(s,terrain);rig.reset();
let pivotSamples=0,maxSkate=0;
const steps=[0,0,0,0];
for(let f=0;f<1260;f++){
  const command=f<240?{steer:1}:f<480?{fore:1}:f<740?{brake:1}:f<960?{fore:-1}:{brake:1};
  ValleyRanch.step(s,command,dt,terrain);
  if(f%2)continue;
  rig.update(s,terrain,dt*2);rig.root.updateMatrixWorld(true);
  for(const [i,l] of legs.entries()){
    const p=V().set(-.029,.004,-.047).applyMatrix4(l.hoof.matrixWorld);
    if(l.hoof.userData.planted&&l.sole){
      pivotSamples++;maxSkate=Math.max(maxSkate,l.sole.distanceTo(p));
    }
    l.sole=l.hoof.userData.planted?p:null;
    if(f<240&&!l.sole)steps[i]++;
  }
}
assert.ok(steps.every(n=>n>20),'pivot should move all four legs');
assert.ok(legs.every(l=>l.sole),'standing must plant all four hooves');
assert.ok(pivotSamples>1500&&maxSkate<.001);
console.log('Pivot, stop and back up',{pivotSamples,maxSkate});
