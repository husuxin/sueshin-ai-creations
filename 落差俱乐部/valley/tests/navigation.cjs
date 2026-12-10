'use strict';
const assert = require('node:assert/strict');
require('../terrain.js');require('../challenges.js');require('../nav.js');

const terrain=ValleyTerrain, routes=ValleyChallenges.create(terrain).routes;
const {forks,jumps}=ValleyNav.landmarks(terrain);
assert.equal(forks.length,5);
assert.equal(jumps.length,terrain.lips.length+terrain.park.jumps.length);
assert.ok(forks.every(f=>Number.isFinite(terrain.getHeight(f.x,f.z))&&f.boards.every(b=>b[1].length>1)));

const transfer=forks.find(f=>f.name==='林道接驳');
for(const [arrow,destination] of transfer.boards){
  const centerline=destination==='松针林道'?terrain.park.trailX:terrain.mainX;
  assert.equal(arrow,Math.sign(centerline(transfer.z-48)-transfer.x));
}

for(const point of jumps){
  const heading=point.heading, dx=Math.sin(heading), dz=-Math.cos(heading);
  const rider={heading,position:{x:point.x-40*dx,z:point.z-40*dz}};
  const next=ValleyNav.upcoming([point],rider,terrain.getHeight);
  assert.equal(next.point,point);
  assert.ok(next.distance>=40-1e-6);
  rider.heading+=Math.PI;
  assert.equal(ValleyNav.upcoming([point],rider,terrain.getHeight),null);
  rider.heading=heading;rider.position.x+=100*Math.cos(heading);rider.position.z+=100*Math.sin(heading);
  assert.equal(ValleyNav.upcoming([point],rider,terrain.getHeight),null);
}

// Feed normal physics-shaped states into the HUD on its real 30-second clock.
const drawing = new Proxy({}, {get:()=>()=>{}});
const elements=[];
function element(){
  const classes=new Set();
  const e={children:[],classList:{toggle:(v,active)=>active?classes.add(v):classes.delete(v),remove:v=>classes.delete(v),contains:v=>classes.has(v)},
    append(...children){this.children.push(...children)},setAttribute(){},getContext:()=>drawing};
  elements.push(e);return e;
}
const hud=element(),storage=new Map();
global.document={createElement:element,getElementById:()=>hud};
global.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
global.matchMedia=()=>({matches:false});
const nav=ValleyNav.create(terrain,routes), map=hud.children[0], info={};
const s={position:{...terrain.spawn},heading:0,speed:1,gear:'ski',grounded:true};
assert.match(nav.update(s,info,.15),/撑雪/);
assert.ok(map.classList.contains('visible'));
s.position={x:jumps[0].x,z:jumps[0].z+30};
assert.match(nav.update(s,info,.15),/坡唇/);
assert.match(map.children[1].textContent,/雪脊桌台.+m/);
s.grounded=false;assert.match(nav.update(s,info,.15),/空中按 X/);
s.position={x:-920,z:930};s.grounded=true;s.gear='bike';
assert.match(nav.update(s,info,.15),/踩踏/);
assert.ok(!map.classList.contains('visible'));
s.gear='skate';assert.match(nav.update(s,info,.15),/Ollie/);
for(let i=0;i<200;i++)nav.update(s,info,.15);
assert.equal(nav.update(s,info,.15),'');
assert.equal(storage.get('sueshin.valley.first-ride.seconds.v1'),'30');
nav.reset();assert.equal(nav.update(s,info,.15),'');
assert.equal(ValleyNav.create(terrain,routes).update(s,info,.15),'');
console.log('Marked snow and timber lips, all five forks, directional approach, map visibility and first-ride hints passed.');
