'use strict';
const assert=require('node:assert/strict');
require('../terrain.js');require('../ecology.js');require('../snow.js');require('../cableway.js');
const t=ValleyTerrain,trees=ValleyEcology.placements(t),pack=ValleySnow.snowpack(t,trees);
const create=()=>ValleyCableway.create(t,pack.relief);
const line=create(),expected=t.peaks[0],p={},q={};
assert.equal(line.stations.length,4);assert.equal(line.stations.at(-1).terminal,true);
assert.ok(line.length>3400&&line.length<4200);
const ground=(x,z)=>t.getHeight(x,z)+pack.relief(x,z);
let minClear=Infinity;
for(let dist=0;dist<line.loop;dist+=.9){
  line.poseAt(dist,p);line.poseAt(dist+.35,q);
  assert.ok(Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)<.9,'Rope position is continuous through stations and bullwheels');
  const x=Math.cos(p.yaw),z=-Math.sin(p.yaw);
  for(const side of [-1.2,0,1.2])for(const end of [-1,1]){
    minClear=Math.min(minClear,p.y-3.65-ground(p.x+x*side-z*end,p.z+z*side+x*end));
  }
}
assert.ok(minClear>.18,'The floor and all four corners clear the rendered snow throughout both sides of the circuit');
const state=stop=>({position:{x:stop.x,y:t.getHeight(stop.x,stop.z),z:stop.z},grounded:true,grinding:false});
assert.equal(line.near(state(line.stations.at(-1))),null);
assert.equal(line.board({...state(line.stations[0]),grounded:false}),false);
assert.equal(line.board({...state(line.stations[0]),position:t.peaks[1]}),false);
let longest=0;
for(const [index,stop] of line.stations.slice(0,-1).entries()){
  const normal=create(),fast=create(),s=state(stop);
  for(const c of [normal,fast]){
    c.advance(13.71+index*2.72);
    assert.equal(c.near(s)?.id,stop.id);assert.equal(c.board(s),true);
    assert.equal(c.board(s),false);assert.ok(c.info.waitM/c.speed<9.1);
    assert.equal(c.info.destination.id,'summit-lift');
  }
  const cabin=normal.info.cabin,direct=fast.skip();longest=Math.max(longest,normal.info.remaining);
  assert.equal(fast.skip(),null);assert.equal(direct.x,expected.x);assert.equal(direct.z,expected.z);
  const before=normal.info.waitM;
  normal.advance(before/normal.speed+.15);
  assert.ok(!normal.info.waiting);assert.ok(normal.info.boarding>0);
  let natural=null,progress=0,mountedFrames=0;
  for(let i=0;i<70000&&!natural;i++){
    natural=normal.advance(1/60);
    if(natural)break;
    assert.ok(normal.info.progress>=progress&&normal.info.remaining>=0);progress=normal.info.progress;
    normal.cabinPose(cabin,p);
    line.poseAt(line.stationD[index]+normal.info.moved,q);
    assert.ok(Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)<1.36,'Passenger follows that actual uphill carrier');
    mountedFrames++;
  }
  assert.ok(mountedFrames>5000);assert.deepEqual(natural,direct);assert.equal(normal.active,false);
  normal.cabinPose(cabin,p);fast.cabinPose(cabin,q);
  assert.ok(Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)<1e-6,'Skipping advances the occupied car to the same summit platform');
}
console.log('Four connected stations, actual cabin pickup and floor clearance, normal and instant summit arrivals passed.',{
  ropeUphillM:+line.length.toFixed(1),bottomRideMinutes:+(longest/60).toFixed(2),minimumFloorClearanceM:+minClear.toFixed(2),carriers:line.count
});
