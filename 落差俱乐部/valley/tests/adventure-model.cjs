'use strict';
const assert=require('node:assert/strict'),T=require('../../vendor/three.min.js');
for(const id of ['skier','gear-model','adventure-model','crag'])require('../'+id+'.js');

const vec=()=>new T.Vector3();
const initial=()=>({position:vec(),velocity:vec(),normal:vec().set(0,1,0),grounded:true,speed:0,heading:0});
function rig(gear){
  const r=ValleyAdventureModel.create(T,gear);
  assert.equal(r.root.children.length,2,'Only athlete and equipment batches for '+gear);
  for(const m of r.root.children){
    assert.ok(m.isSkinnedMesh&&!Array.isArray(m.material));
    assert.ok(m.geometry.index.count/3<34000);
  }
  const bone=name=>r.root.getObjectByName(name);
  function pose(s){
    r.update(s,null,1/60);r.root.updateMatrixWorld(true);
    for(const b of r.root.children[1].skeleton.bones){
      assert.ok(b.matrixWorld.elements.every(Number.isFinite),gear+' / '+b.name);
    }
  }
  return {r,bone,pose};
}
{
  const {bone,pose}=rig('horse'),s=initial();
  const hooves=['fore -1','fore 1','hind -1','hind 1'].map(name=>bone(name+' / hoof'));
  pose(s);
  assert.ok(hooves.every(b=>b.position.y===0));
  for(const gait of [1,2,3]){
    s.horseGait=gait;s.speed=[0,2,5,14][gait];
    const heights=hooves.map(()=>[]);
    for(let i=0;i<48;i++){
      s.cadence=i*Math.PI/24;pose(s);
      hooves.forEach((b,j)=>heights[j].push(b.position.y));
    }
    for(const steps of heights)assert.ok(Math.min(...steps)===0&&Math.max(...steps)>.14);
    assert.notDeepEqual(heights[0],heights[1]);
  }
  s.grounded=false;s.airtime=.37;pose(s);
  assert.ok(hooves.every(b=>b.position.y>.15),'Jump tucks all four feet');
}
{
  const {r,bone,pose}=rig('surf'),s=initial();
  s.paddle=1;s.cadence=0;pose(s);
  assert.ok(r.headAnchor.position.y<.4,'Prone paddling');
  const arm=bone('left forearm'),start=arm.position.clone();
  s.cadence=Math.PI;pose(s);assert.ok(start.distanceTo(arm.position)>.08);
  for(let p=1;p>=0;p-=.05){s.paddle=p;pose(s)}
  assert.ok(r.headAnchor.position.y>1.2,'Rider stands up to catch the wave');
  assert.ok(bone('left ski and boot').position.z-bone('right ski and boot').position.z>.68);
  const geo=r.root.children[0].geometry,base=geo.attributes.color.array.slice();
  r.applyAppearance({outfit:'retro'});
  assert.notDeepEqual(geo.attributes.color.array,base,'Wetsuit trim adapts to outfit');
}
{
  const {bone,pose}=rig('climb'),s=initial();ValleyCrag.init(s);
  for(let i=0;i<660;i++){
    ValleyCrag.step(s,{fore:1,steer:i<50?1:0,charge:i%112===0},1/60);pose(s);
    for(const side of ['left','right']){
      const hand=bone(side+' forearm'),foot=bone(side+' ski and boot');
      assert.ok(hand.scale.y<=1.01&&bone(side+' shin').scale.y<=1.01,'Release on a dyno before limbs stretch');
      if(!s.ascent.move){
        assert.ok(vec().set(0,.264,0).applyMatrix4(hand.matrix).distanceTo(s.climb[side+'Hand'])<.063);
        assert.ok(vec().set(0,-.01,-.135).applyMatrix4(foot.matrix).distanceTo(s.climb[side+'Foot'])<.084);
      }
    }
  }
}
console.log('Horse gait and jump, wetsuit and paddle transition, climb contacts and reach limits passed.');
