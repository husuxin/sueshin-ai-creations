'use strict';
const assert=require('node:assert/strict');
const T=require('../../vendor/three.min.js');
require('../terrain.js');require('../ecology.js');require('../snow.js');require('../vfx.js');
const terrain=ValleyTerrain,mesh=terrain.getMeshData(),trees=ValleyEcology.placements(terrain);
const original=mesh.heights.slice(),pack=ValleySnow.snowpack(terrain,trees);
const dry=ValleySnow.snowpack(terrain,[]);
const snowTrees=trees.filter(p=>terrain.getSurfaceType(p.x,p.z)==='powder');
const rootBank=snowTrees.reduce((sum,p)=>sum+pack.relief(p.x,p.z)-dry.relief(p.x,p.z),0)/snowTrees.length;
assert.ok(rootBank>.16,'Powder collects at actual fir stems');
assert.ok(pack.relief(38,772)>pack.relief(0,772)+.13,'Snowbanks rise at the margin of the piste');
assert.equal(pack.relief(8,-728),0);
for(let i=0;i<mesh.heights.length;i+=91){
  const x=mesh.min+i%(mesh.segments+1)*mesh.spacing,z=mesh.min+Math.floor(i/(mesh.segments+1))*mesh.spacing;
  assert.equal(pack.relief(x,z),pack.reliefGrid[i]);
  assert.ok(Math.abs(Math.hypot(...pack.reliefNormals.slice(3*i,3*i+3))-1)<.000001);
}
assert.deepEqual(mesh.heights,original,'Rendering the snowpack leaves the contact grid untouched');
const state={gear:'ski',surface:'powder',grounded:true,speed:11,compression:.53};
let sink;
for(let i=0;i<60;i++)sink=pack.visualOffset(state,1/60);
assert.ok(sink<-.07&&sink>-.14);
state.surface='groomed';for(let i=0;i<60;i++)sink=pack.visualOffset(state,1/60);
assert.ok(Math.abs(sink)<.00001);
const s={...state,position:new T.Vector3(0,terrain.getHeight(0,820),820),velocity:new T.Vector3(0,-2,-10),
  normal:new T.Vector3(0,1,0),speedCheck:.8,lean:.65,edge:.85,heading:0,landingCount:0};
const scene=new T.Scene(),effects=ValleyVFX.create(T,scene,terrain,pack),sky={sunDirection:new T.Vector3(.6,.4,-.7),
  sunColor:new T.Color(0xffffff),daylight:1,windStrength:.5,sunStrength:2};
for(let i=0;i<40;i++)effects.update(s,1/60,null,null,900,sky);
const sheet=scene.getObjectByName('板刃扇形雪浪'),dust=scene.getObjectByName('板尾扬雪'),wind=scene.getObjectByName('山脊贴地吹雪丝');
assert.ok(sheet.visible&&dust.visible&&wind.visible);
const classes=dust.geometry.attributes.puffShape.array;
assert.ok(Array.from({length:dust.geometry.instanceCount},(_,i)=>classes[4*i+3]).some(n=>n>=4),'Crystalline ejecta travel separately from mist');
effects.reset();s.gear='bike';
for(let i=0;i<12;i++)effects.update(s,1/60,null,null,900,sky);
assert.ok(wind.visible&&!sheet.visible&&!dust.visible,'Wind blows off the ridge even without moving ski edges');
s.position.set(8,22,-728);effects.update(s,1/60,null,null,900,sky);assert.ok(!wind.visible);
console.log('Snow relief, real tree banks, unchanged contacts, powder sink, edge spray and independent ridge spindrift passed.');
