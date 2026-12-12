// Check the production pack and world-space layout without creating a WebGL context.
'use strict';
const assert=require('node:assert/strict'),T=require('../../vendor/three.min.js');
for(const name of ['terrain','assets/alpine/buildings','alpine-assets','architecture'])require('../'+name+'.js');
const data=ValleyBuildings,assets=ValleyAssets,t=ValleyTerrain;
const scene=new T.Scene(),air={applyMaterial:m=>m,info:{night:0}};
const update=ValleyArchitecture.hamlet(T,scene,t,air),lot=t.park.chalet;
const cabin=scene.getObjectByName('Snowcrest / summit lodge');
assert.equal(cabin.geometry.index.count,19268*3);
assert.equal(Object.keys(data.bays).length,4);
for(const src of [data.hut.geometry,...Object.values(data.bays).flat().map(e=>e.geo)]){
  const g=assets.geometry(T,src);
  assert.equal(g,assets.geometry(T,src));
  assert.equal(g.index.count,src.triangles*3);
  assert.ok(g.index.array.every(v=>v<src.vertices));
  for(const a of ['position','normal','uv']){
    assert.equal(g.attributes[a].count,src.vertices);
    assert.ok(g.attributes[a].array.every(Number.isFinite));
  }
  for(let i=0;i<src.vertices;i++){
    const n=new T.Vector3().fromBufferAttribute(g.attributes.normal,i);
    assert.ok(Math.abs(n.length()-1)<.01);
  }
}
for(const mat of [data.hut.material,...Object.values(data.materials)]){
  for(const key of ['color','normal','orm'])assert.ok(mat[key].startsWith('data:image/webp;base64,UklGR'));
}
const bounds=new T.Box3().setFromObject(cabin);
assert.ok(bounds.getSize(new T.Vector3()).distanceTo(new T.Vector3(lot.w,lot.h,lot.d))<.001);
assert.ok(Math.abs(bounds.min.y-lot.base)<.001);
update({x:lot.x,z:lot.z-900});assert.ok(!cabin.visible);
update({x:lot.x,z:lot.z-200});assert.ok(cabin.visible&&!cabin.castShadow);
update(lot);assert.ok(cabin.visible&&cabin.castShadow);
for(const sign of [-1,1]){
  const s={position:new T.Vector3(lot.x+sign*5,lot.base+.5,lot.z),velocity:new T.Vector3(-sign*12,0,0),grounded:true};
  t.park.resolveObstacle(s,{x:lot.x+sign*8,z:lot.z});
  assert.ok((s.position.x-lot.x)*sign>5.5&&s.velocity.x*sign>0);
  assert.equal(s.position.y,t.park.rideHeight(s.position.x,s.position.z));
}
const install=ValleyArchitecture.factory(T,air),used=new Set();
for(const side of [-1,1]){
  const store={x:side*31,z:-849,d:29,w:23,h:7.4,style:side<0?1:2};
  install(store,0,(g,material,color,x,y,z,...transform)=>{
    assert.ok(g.isBufferGeometry&&material.isMeshStandardMaterial);
    assert.ok([x,y,z,...transform].every(Number.isFinite));
    assert.ok((x-store.x)*side<0&&Math.abs(z-store.z)<store.d/2);
    used.add(material);
  });
}
assert.equal(used.size,6);
console.log('Building geometry, PBR maps, culling and collision passed.');
