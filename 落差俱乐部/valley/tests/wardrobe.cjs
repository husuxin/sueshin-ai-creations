'use strict';
const assert=require('node:assert/strict');
require('../terrain.js');require('../physics.js');require('../sports.js');require('../challenges.js');require('../wardrobe.js');
const terrain=ValleyTerrain,dt=ValleyPhysics.fixedStep,sports=ValleySports.create(terrain,ValleyPhysics);
const storageKey=ValleyWardrobe.storageKey;
function memory(){
  const items=new Map();
  return {getItem:k=>items.get(k)??null,setItem:(k,v)=>items.set(k,v)};
}
function session(store,liveTime=()=>'noon'){
  globalThis.localStorage=store;
  const game=ValleyChallenges.create(terrain),awards=[];
  const closet=ValleyWardrobe.create({storage:store,game,liveTime,onUnlock:(item,category)=>awards.push(category+'.'+item.id)});
  return {game,closet,awards};
}
const catalog=ValleyWardrobe.catalog;
assert.deepEqual(Object.values(catalog).map(items=>items.length),[5,4,4,4,4]);
const initial=session(memory());
assert.equal(Object.entries(catalog).flatMap(([c,list])=>list.filter(i=>initial.closet.status(c,i.id).unlocked)).length,6);
assert.equal(initial.closet.preview('outfit','obsidian').outfit,'obsidian');
assert.equal(initial.closet.equip('outfit','obsidian'),false);
assert.equal(initial.closet.equipped.outfit,'altai');

// A real two-foot takeoff, revolution, grab, release and clean landing from the snow-park spawn.
{
  const store=memory(),{game,closet,awards}=session(store),s=sports.create(terrain.spawn,'ski');
  game.reset(s);let turned=0;
  for(let i=0;i<3000&&!s.landingCount;i++){
    const z=s.position.z,t=s.airtime;
    if(!turned&&Math.abs(s.airFlip)>5.85)turned=t;
    sports.step(s,{charge:z>667&&z<709,fore:t>.05&&!turned?1:0,grab:turned>0&&t<turned+.6},dt);game.step(s,dt);
  }
  assert.equal(s.lastLanding,'clean');assert.equal(s.trickName,'Frontflip + Indy');
  assert.ok(closet.status('outfit','club').unlocked);assert.ok(closet.status('ski','carbon').unlocked);
  assert.equal(awards.filter(id=>id==='outfit.club').length,1);
  assert.ok(closet.equip('outfit','club'));assert.ok(closet.setAccessory(false));
  assert.equal(session(store).closet.equipped.accessory,false);
  assert.equal(session(store).awards.length,0);
}
// The street chain consists of actual banked events. A late natural rail exit
// skids and breaks it, even if subsequent flatground tricks reach ×10.
function street(release){
  const {game,closet,awards}=session(memory()),s=sports.create(terrain.park.skateSpawn,'skate');
  game.reset(s);let lastTouch=-10,everOnRail=false,peak=0;
  for(let i=0;i<3500&&s.position.z> -767;i++){
    const t=i*dt,z=s.position.z;
    let fore=s.grounded?1:0,steer=s.grinding?-2*s.railBalance:0,charge=false,grab=false;
    if(!everOnRail){
      charge=z< -711.8&&z> -718;
      if(!s.grounded&&!s.grinding&&s.airtime>.04&&s.airtime<.25){grab=true;fore=1}
    }else if(s.grinding){charge=s.ride.railU<release;fore=0}
    else if(s.grounded){
      if(s.manualWindow>.05&&!s.manualActive)fore=-1;
      else if(s.manualActive){fore=0;steer=-s.manualBalance*.7}
      charge=t-lastTouch>.25&&t-lastTouch<.93;
    }else{fore=0;grab=s.airtime>.04&&s.airtime<.22}
    const landings=s.landingCount,rail=s.grinding;
    sports.step(s,{fore,steer,charge,grab},dt);game.step(s,dt);
    everOnRail||=s.grinding;if(s.landingCount!==landings||rail&&!s.grinding)lastTouch=t;
    peak=Math.max(peak,game.info.combo);
  }
  return {closet,awards,peak};
}
const linked=street(.89),broken=street(0);
assert.ok(linked.closet.status('skate','sticker').unlocked);
assert.ok(linked.closet.status('ski','glacier').unlocked);
assert.equal(linked.awards.filter(id=>id==='skate.sticker').length,1);
assert.ok(broken.peak>=4);assert.equal(broken.closet.status('skate','sticker').unlocked,false);

// Only new low points within the current free ride count. Teleports call
// game.reset; preview movements, climbs, air, and active race spans yield zero.
{
  const store=memory(),{game,closet,awards}=session(store),s=sports.create({x:799,z:500,heading:0},'ski');
  function at(height){s.position.y=height;game.step(s,dt)}
  for(let lap=0;lap<3;lap++){
    s.position.y=1000;game.reset(s);at(750);at(755);at(750);
    s.grounded=false;at(757);s.grounded=true;at(750);at(0);
  }
  assert.ok(closet.status('outfit','retro').unlocked);
  assert.equal(awards.filter(id=>id==='outfit.retro').length,1);
  assert.equal(JSON.parse(store.getItem(storageKey)).stats.descent,3000);
  const race=game.routes[0],p=race.points[0];
  Object.assign(s.position,{x:p.x-p.nx,z:p.z-p.nz,y:terrain.getHeight(p.x,p.z)});game.reset(s);
  Object.assign(s.position,{x:p.x+p.nx,z:p.z+p.nz,y:terrain.getHeight(p.x,p.z)});game.step(s,dt);
  assert.ok(game.info.active);at(50);at(0);game.cancel();at(0);
  closet.flush();assert.equal(JSON.parse(store.getItem(storageKey)).stats.descent,3000);
}
function oldRecord(store,id,points){
  const frame=t=>[t,0,6000,10500,0,0,0,0,0,0,0,1];
  store.setItem('sueshin.valley.records.v1.'+id,JSON.stringify({time:26,points,frames:[...frame(0),...frame(26000)]}));
}
{
  const store=memory();oldRecord(store,'timber',10);oldRecord(store,'longwood',24);oldRecord(store,'park',945);
  store.setItem('sueshin.valley.records.v1.street','{"time":3,"points":20000,"frames":[]}');
  const {closet,awards}=session(store);
  assert.ok(closet.status('bike','alloy').unlocked&&closet.status('bike','carbon').unlocked);
  assert.ok(closet.status('skate','contour').unlocked);assert.equal(closet.status('ski','glacier').current,0);
  assert.equal(closet.status('outfit','obsidian').current,0);assert.equal(closet.status('outfit','retro').current,0);
  assert.deepEqual(awards,[]);assert.deepEqual(session(store).awards,[]);
  const invalid=memory();invalid.setItem(storageKey,'{');assert.equal(session(invalid).closet.equipped.outfit,'altai');
}
{
  const store=memory(),{game,closet,awards}=session(store,()=>'aurora'),route=game.routes.find(r=>r.id==='speed');
  const s=sports.create(route.spawn,'ski');
  game.reset(s);let targetIndex=0;
  for(let i=0;i<6500&&!game.info.result;i++){
    const p=s.position,points=route.points;
    if(targetIndex<points.length-1&&p.z<points[targetIndex].z+15)targetIndex++;
    const target=points[targetIndex],angle=Math.atan2(target.x-p.x,p.z-target.z)-s.heading;
    sports.step(s,{steer:s.grounded?Math.max(-1,Math.min(1,1.9*Math.atan2(Math.sin(angle),Math.cos(angle)))):0},dt);game.step(s,dt);
  }
  assert.equal(game.info.result?.route.id,'speed');assert.ok(closet.status('outfit','obsidian').unlocked);
  assert.ok(awards.includes('outfit.obsidian'));
}
// New selection in another open tab survives an unrelated pending descent flush.
{
  const store=memory(),a=session(store),b=session(store),s=sports.create({x:799,z:500,heading:0},'ski');
  s.position.y=100;a.game.reset(s);s.position.y=80;a.game.step(s,dt);
  assert.ok(b.closet.equip('outfit','street'));a.closet.flush();
  const restored=session(store).closet;assert.equal(restored.equipped.outfit,'street');
  assert.equal(restored.status('outfit','retro').current,20);
}
{
  const disk=memory();
  const {closet}=session(disk);closet.equip('outfit','altai');
  let full=true;
  const quota={getItem:k=>disk.getItem(k),setItem(k,v){if(full)throw Error('quota');disk.setItem(k,v)}};
  const offline=session(quota).closet;
  offline.equip('outfit','street');offline.flush();
  assert.equal(offline.equipped.outfit,'street');
  full=false;offline.flush();assert.equal(session(disk).closet.equipped.outfit,'street');
}
console.log('17 appearances, read-only preview, clean flip grab, ×4 linked street tricks, descent baselines, midnight finish, validated ghost migration, persistence and cross-tab merges passed.');
