// Exercise production geometry, the actual hill placement set and moving LOD windows.
'use strict';
const assert=require('node:assert/strict'),T=require('../../vendor/three.min.js');
require('../terrain.js');require('../forest-atlas.js');require('../ecology.js');
const t=ValleyTerrain,trees=ValleyEcology.placements(t),scene=new T.Scene();
const snapshots=trees.map(q=>[q.x,q.y,q.z,q.w,q.h,q.type]);
const forest=ValleyEcology.treeStand(T,t,scene,{applyMaterial(){}});
const layers=[0,1,2].map(i=>scene.children.filter(m=>m.name.endsWith(' LOD'+i)));
const young=scene.getObjectByName('Understorey / pine saplings');
assert.ok(young&&scene.children.length<=13);
assert.equal(ValleyForestAtlas.species.length,3);
assert.equal(new Set(layers.flat().map(m=>m.material)).size,3);
assert.equal(new Set(layers.flat().map(m=>m.material.map)).size,2);
assert.ok(layers[0].every(m=>m.material.normalMap?.isTexture));
const temp=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
for(const m of scene.children){
  assert.ok(m.isInstancedMesh&&m.castShadow&&m.receiveShadow);
  assert.ok(m.customDepthMaterial?.map===m.material.map,'veins and branches use the same shadow mask');
  const g=m.geometry,points=g.attributes.position,normals=g.attributes.normal;
  for(const {array} of Object.values(g.attributes))assert.ok(array.every(Number.isFinite),m.name);
  for(let i=0;i<normals.count;i++)assert.ok(Math.abs(temp.fromBufferAttribute(normals,i).length()-1)<.01,m.name);
  for(let i=0;i<g.index.count;i+=3){
    a.fromBufferAttribute(points,g.index.array[i]);b.fromBufferAttribute(points,g.index.array[i+1]);c.fromBufferAttribute(points,g.index.array[i+2]);
    assert.ok(b.sub(a).cross(c.sub(a)).lengthSq()>1e-22,'no collapsed leaf or leader on '+m.name);
  }
}
for(let k=0;k<4;k++){
  const [near,mid,far]=layers.map(group=>group[k].geometry.index.count/3);
  assert.ok(near>2000&&near<5400&&mid<1000&&far<=20&&near>mid&&mid>far);
}
const contains=(m,q)=>{
  const attr=m.instanceMatrix.array;
  for(let i=0;i<m.count;i++)if(Math.abs(attr[i*16+12]-q.x)<.0003&&Math.abs(attr[i*16+14]-q.z)<.0003)return true;
  return false;
};
for(let k=0;k<4;k++){
  const q=trees.find(x=>x.type===k);
  // Probe the approach AND departure with a non-integral stride, including
  // the guard bands where the world matrices are intentionally reused.
  for(let j=-150;j<151;j+=2.9){
    forest.update({x:q.x+j,z:q.z});
    const r=Math.abs(j),close=16+q.h*.58,distant=65+q.h*1.96;
    const needs=[r<close+9,r>close&&r<distant+20,r>distant];
    for(let l=0;l<3;l++)if(needs[l])assert.ok(contains(layers[l][k],q),'tree missing during LOD transition');
  }
}
forest.update(ValleyRanch.spawn);assert.ok(young.count>0&&forest.stats.heroTrees>0);
const frame=scene.children.map(m=>[m.count,m.instanceMatrix.version]);
forest.update(ValleyRanch.spawn);
assert.deepEqual(scene.children.map(m=>[m.count,m.instanceMatrix.version]),frame,'no re-upload at rest');
const submitted=scene.children.reduce((total,m)=>total+m.count*m.geometry.index.count/3,0);
assert.ok(submitted<220000);
forest.update(t.peaks[0]);assert.equal(young.count,0);assert.equal(forest.stats.heroTrees,0);
assert.deepEqual(trees.map(q=>[q.x,q.y,q.z,q.w,q.h,q.type]),snapshots,'display-only understorey must not change canopy checks');
console.log('Forest meshes, branch masks, transitions and instance budgets passed.',{trees:trees.length,submitted});
