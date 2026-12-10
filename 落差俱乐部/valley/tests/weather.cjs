'use strict';
const assert=require('node:assert/strict');
const T=require('../../vendor/three.min.js');
require('../atmosphere.js');require('../snowfall.js');
globalThis.matchMedia=()=>({matches:false});
let heightsRead=0;
const terrain={min:-1000,max:1000,getHeight(x,z){heightsRead++;return 200+.12*z+.04*x},
  getContactNormal(x,z,out){return out.set(-.04,1,-.12).normalize()}};
const scene=new T.Scene(),camera=new T.PerspectiveCamera(58,1,.12,3800),renderer={shadowMap:{}};
const air=ValleyAtmosphere.create(T,scene,renderer,camera,terrain),snow=ValleyFlurries.create(T,scene);
const flakes=scene.getObjectByName('Local snowfall');
const dome=scene.children.find(mesh=>mesh.geometry?.type==='SphereGeometry');
const deck=scene.children.find(mesh=>mesh.geometry?.type==='PlaneGeometry');
const lamp=scene.children.find(light=>light.isSpotLight);
const rider={position:{x:5,y:234,z:290},heading:0,grounded:true,velocity:{x:0,y:0,z:-7}};
const times=['noon','sunset','alpenglow','aurora'],weather=['clear','flurries','storm','inversion'];
const signatures=new Set();
assert.equal(heightsRead,257*257);
assert.equal(air.info.timeOfDay,'noon');assert.equal(air.info.weather,'clear');
for(const t of times){
  const dirs=[],fog=[],drawn=[];
  for(const w of weather){
    const info=air.conditions(t,w);
    snow.setAtmosphere(info);snow.update(1/60,camera,900);air.update(rider,1/60);
    assert.equal(info.timeOfDay,t);assert.equal(info.liveTime,t);assert.equal(info.weather,w);
    const u=dome.material.uniforms;dirs.push(info.sunDirection.clone());fog.push(u.atmoDensity.value.x);
    drawn.push(flakes.geometry.drawRange.count);
    assert.equal(deck.visible,w==='inversion');
    assert.equal(flakes.visible,w==='flurries'||w==='storm');
    if(t==='aurora')assert.ok(lamp.intensity>180);else assert.ok(lamp.intensity<1);
    signatures.add([u.skyTop.value.getHex(),info.sunStrength,u.skyCover.value,deck.visible].join(':'));
  }
  assert.ok(dirs.every(d=>d.distanceTo(dirs[0])<1e-9),'Weather keeps the time-specific light direction');
  assert.ok(fog[2]>5*fog[0]&&fog[1]>fog[0]&&drawn[2]>4*drawn[1]);
}
assert.equal(signatures.size,16);
assert.equal(air.set('sunset').weather,'inversion');
assert.equal(air.set('overcast').weather,'storm');assert.equal(air.info.id,'overcast');
assert.equal(air.set('aurora').id,'aurora');
air.conditions('noon','flurries',true);
const turn=air.info.sunDirection.clone(),last=new T.Vector3(),seen=new Set();
let maxTurn=0;
for(let i=0;i<4800;i++){
  last.copy(air.info.sunDirection);air.update(rider,.1);
  maxTurn=Math.max(maxTurn,air.info.sunDirection.angleTo(last));seen.add(air.info.liveTime);
  if(i===1800){const phase=air.info.phase;air.conditions('noon','inversion',true);assert.equal(air.info.phase,phase);}
  assert.equal(air.info.weather,i<1800?'flurries':'inversion');
}
assert.equal(seen.size,4);assert.ok(maxTurn<.003);
assert.ok(air.info.sunDirection.angleTo(turn)<.00001,'The 8-minute clock joins its starting sun without a cut');
const saved=air.conditions('sunset','clear',false).phase;air.update(rider,.16);assert.equal(air.info.phase,saved);
assert.equal(heightsRead,257*257,'No heightmap rebakes on controls, animation or a full time cycle');
console.log('16 independent light/weather combinations, cloud deck, snowfall density, headlamp and an 8-minute seamless cycle passed.');
