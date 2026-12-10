'use strict';
// Drive each route using the same controls sent by the game. A second judge
// receives the identical trajectory with equipment bonuses masked.
const assert=require('node:assert/strict');
require('../parkland.js');require('../terrain.js');require('../physics.js');
require('../sports.js');require('../challenges.js');
const terrain=ValleyTerrain,world=ValleySports.create(terrain,ValleyPhysics),dt=ValleyPhysics.fixedStep;
const memory=new Map(),key=id=>'sueshin.valley.records.v1.'+id;
globalThis.localStorage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)};
const game=()=>ValleyChallenges.create(terrain);
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

{
  // Existing phase-three records have twelve integers per sample and no stride field.
  const old=(ms,z)=>[ms,20500,Math.round(100*terrain.getHeight(205,z)),Math.round(z*100),0,0,65,300,0,0,0,1];
  const original=JSON.stringify({time:4.2,points:91,frames:[...old(0,465),...old(4200,445)]});
  memory.set(key('speed'),original);
  const judge=game(),s=world.create(terrain.cirqueSpawn),ghost={position:{},velocity:{}};
  judge.reset(s);assert.deepEqual(judge.best('speed'),{time:4.2,points:91});
  let readBack=false;
  for(let i=0;i<2200;i++){
    world.step(s,{},dt);judge.step(s,dt);
    if(judge.sampleGhost(ghost)){
      assert.equal(ghost.gear,'ski');assert.equal(ghost.grinding,false);
      assert.equal(ghost.whip,0);assert.equal(ghost.boardRoll,0);assert.equal(ghost.frontTravel,0);
      assert.ok(Math.abs(ghost.lean-.065)<1e-9&&Number.isFinite(ghost.position.y));readBack=true;break;
    }
  }
  assert.ok(readBack);assert.equal(memory.get(key('speed')),original);
}
function timber(s){
  const z=s.position.z;
  if(s.gear==='bike'&&z< -411&&z> -425)world.equip(s,'ski');
  if(s.gear==='ski'&&z<=-425)world.equip(s,'bike');
  if(s.gear==='bike'&&z<=-607)world.equip(s,'skate');
  const look=clamp(s.speed*.9,6,14),tx=terrain.park.trailX(z-look);
  const desired=Math.atan2(tx-s.position.x,look),err=wrap(desired-s.heading);
  const target=z> -280?14.0:Math.abs(err)>.33?8.1:11.7;
  return {
    steer:s.grounded?clamp(err*2.5,-1,1):0,fore:s.speed<target-.5?1:0,
    brake:s.gear==='ski'?0:clamp((s.speed-target)*.53,0,1),
    charge:(s.gear==='bike'&&z< -232&&z> -243.5)||(s.gear==='skate'&&z< -620&&z> -630),
    grab:!s.grounded&&s.airtime>.10&&s.airtime<.40
  };
}
function street(s){
  const p=s.position;
  const aimX=p.z> -742?8:p.z> -766?9:12,look=6.5;
  const steer=s.grinding?-2*s.railBalance:s.grounded?clamp(wrap(Math.atan2(aimX-p.x,look)-s.heading)*2.3,-1,1):0;
  return {fore:1,steer,charge:p.z< -711&&p.z> -718,grab:!s.grounded&&!s.grinding&&s.airtime>.04&&s.airtime<.24};
}
function descend(id,driver,expectGhost=false){
  const judge=game(),plain=game(),route=judge.routes.find(r=>r.id===id),s=world.create(route.spawn,route.spawn.gear);
  const ghost={position:{},velocity:{}},events=[],ghostGears=new Set();
  let totalBonus=0,started=false,ghostWhip=0,ghostFlip=0,ghostGrind=0,grindLength=0,recordedTravel=0,ghostFork=0;
  judge.reset(s);plain.reset(s);
  for(let i=0;i<95/dt;i++){
    const lastSerial=s.trickSerial;
    const controls=driver(s);world.step(s,controls,dt);
    judge.step(s,dt);plain.step({...s,trickSerial:0},dt);
    if(s.trickSerial!==lastSerial){events.push(s.trickName);totalBonus+=s.trickPoints;}
    assert.equal(judge.info.score-plain.info.score,totalBonus,'Each completed whip, flip or rail exit earns one bonus');
    if(judge.info.active){started=true;assert.equal(judge.info.runScore-plain.info.runScore,totalBonus);}
    if(s.grinding)grindLength=Math.max(grindLength,s.railMeters);
    if(judge.sampleGhost(ghost)){
      assert.ok(expectGhost);ghostGears.add(ghost.gear);
      ghostWhip=Math.max(ghostWhip,Math.abs(ghost.whip));ghostFlip=Math.max(ghostFlip,ghost.boardRoll);
      if(ghost.gear==='bike')ghostFork=Math.max(ghostFork,ghost.frontTravel);
      if(ghost.grinding){
        assert.equal(ghost.gear,'skate');ghostGrind++;
        assert.ok(ghost.position.y>terrain.getHeight(ghost.position.x,ghost.position.z)+.28,'Grind replay retains rail deck height');
      }
      if(ghost.gear==='skate')recordedTravel+=ghost.speed*dt;
    }
    if(started&&!judge.info.active)break;
  }
  const result=judge.info.result;
  assert.equal(result?.route.id,id,'Every real gate must be crossed in order');
  assert.ok(result.time>8&&result.time<80);
  assert.equal(result.improved,!expectGhost);
  assert.deepEqual(judge.best(id),{time:result.time,points:result.points});
  return {time:result.time,points:result.points,events,ghostGears,ghostWhip,ghostFlip,ghostGrind,grindLength,recordedTravel,ghostFork};
}
const timberPB=descend('timber',timber),streetPB=descend('street',street);
assert.ok(timberPB.events.includes('Whip 甩尾')&&timberPB.events.includes('Kickflip 翻板'));
assert.ok(streetPB.events.includes('Kickflip 翻板')&&streetPB.events.some(s=>s.startsWith('磨杆 ')));
assert.ok(streetPB.grindLength>12);
for(const id of ['timber','street'])assert.equal(JSON.parse(memory.get(key(id))).stride,21);

const forestReplay=descend('timber',timber,true),townReplay=descend('street',street,true);
assert.deepEqual([...forestReplay.ghostGears].sort(),['bike','skate','ski']);
assert.ok(forestReplay.ghostFork>.5&&forestReplay.ghostWhip>.55&&forestReplay.ghostFlip>4.8);
assert.ok(forestReplay.recordedTravel>40);assert.ok(townReplay.ghostGrind>150&&townReplay.ghostFlip>4.8);
console.log('Legacy ski and mixed-equipment replays, unique trick bonuses and both new bests passed.',{
  timber:{seconds:timberPB.time,points:timberPB.points,ghostGears:[...forestReplay.ghostGears]},
  street:{seconds:streetPB.time,points:streetPB.points,grindMeters:+streetPB.grindLength.toFixed(2)}
});
