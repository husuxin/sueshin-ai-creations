'use strict';
const assert=require('node:assert/strict');
require('../terrain.js');require('../physics.js');require('../challenges.js');
const terrain=globalThis.ValleyTerrain,physics=globalThis.ValleyPhysics,h=physics.fixedStep;
const stored=new Map();
globalThis.localStorage={getItem:k=>stored.get(k)||null,setItem:(k,v)=>stored.set(k,v)};
const makeGame=()=>ValleyChallenges.create(terrain),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));

function descend(game,route,{grab=true,takeFirst=true,ghost=false}={}){
  const sk=physics.create(terrain,route.spawn),replay={position:{},velocity:{}},clean=[];
  let targetIndex=0,began=false,landings=0,combo=0,ghostSamples=0,top=0;
  game.reset(sk);
  for(let i=0;i<75/h;i++){
    const p=sk.position,pts=route.points;
    if(targetIndex<pts.length-1&&p.z<pts[targetIndex].z+15)targetIndex++;
    const target=pts[targetIndex],aim=Math.atan2(target.x-p.x,p.z-target.z);
    const first=terrain.lips[0],park=route.kind==='tricks';
    const input={steer:sk.grounded?Math.max(-1,Math.min(1,wrap(aim-sk.heading)*1.9)):0,
      charge:park&&takeFirst&&p.z<first.z+45&&p.z>first.z+3,
      grab:park&&grab&&!sk.grounded&&sk.airtime>.05&&sk.airtime<.50,
      brake:park&&p.z>269&&p.z<302?1:0};
    physics.step(sk,input,h,terrain);game.step(sk,h);
    if(sk.landingCount>landings){clean.push(sk.lastLanding);landings=sk.landingCount;}
    if(game.info.active){
      began=true;combo=Math.max(combo,game.info.combo);top=Math.max(top,sk.speed*3.6);
      assert.ok(game.info.progress>=0&&game.info.progress<=1);
      if(game.sampleGhost(replay)){
        assert.ok(ghost);ghostSamples++;
        assert.ok(Number.isFinite(replay.position.x)&&Number.isFinite(replay.heading)&&Number.isFinite(replay.velocity.y));
        if(replay.grounded)assert.ok(Math.abs(replay.position.y-terrain.getHeight(replay.position.x,replay.position.z))<1e-7);
      }
    }
    if(began&&!game.info.active)break;
  }
  const result=game.info.result;
  assert.equal(result?.route.id,route.id,'Every gate must be crossed in order using ski forces alone');
  assert.ok(result.time>5&&result.time<60);
  assert.equal(game.info.progress,1);
  return {result,clean,combo,ghostSamples,top};
}
const game=makeGame(),summary={};
for(const r of game.routes.filter(route=>!route.spawn.gear)){
  const run=descend(game,r);assert.ok(run.result.improved);assert.equal(run.result.ghostDelta,null);
  assert.deepEqual(game.best(r.id),{time:run.result.time,points:run.result.points});
  const saved=JSON.parse(stored.get('sueshin.valley.records.v1.'+r.id));
  assert.equal(saved.splits.length,r.points.length);
  assert.equal(saved.splits[0],0);
  assert.ok(saved.splits.every((v,i,a)=>!i||v>a[i-1]));
  assert.ok(Math.abs(saved.splits.at(-1)-run.result.time)<.002);
  if(r.id==='speed')assert.ok(run.top>105);
  if(r.kind==='tricks'){assert.deepEqual(run.clean,['clean','clean']);assert.equal(run.combo,2);assert.ok(run.result.points>550);}
  const replay=descend(makeGame(),r,{ghost:true});assert.ok(replay.ghostSamples>100);assert.equal(replay.result.improved,false);assert.equal(replay.result.ghostDelta,0);
  summary[r.id]={time:run.result.time,points:run.result.points,topKmh:+run.top.toFixed(1)};
}
// A faster but lower-scoring park run cannot overwrite the better trick line.
const park=game.routes.find(r=>r.kind==='tricks'),original=game.best(park.id);
const worse=descend(game,park,{takeFirst:false,grab:false,ghost:true});assert.ok(worse.result.points<original.points);
assert.equal(worse.result.improved,false);assert.deepEqual(game.best(park.id),original);
assert.equal(worse.result.ghostDelta,Math.round((worse.result.time-original.time)*1000)/1000);

// Cross the -π/π heading boundary during an actual grab. The landing judge sees
// the entire turn, then uses the unchanged impact verdict when banking points.
function firstJump(spinTime){
  const sk=physics.create(terrain,terrain.spawn);game.reset(sk);
  let degrees=0;
  for(let i=0;i<20/h;i++){
    const z=sk.position.z,air=sk.airtime;
    physics.step(sk,{charge:z>667&&z<709,grab:air>.02&&air<1.8,spin:air>.12&&air<.12+spinTime?1:0},h,terrain);
    game.step(sk,h);degrees=Math.max(degrees,game.info.spin);
    if(sk.landingCount)return {degrees,land:sk.lastLanding,reverse:sk.switchStance,score:game.info.runScore};
  }
  assert.fail('Expected a landing at the first tabletop');
}
const turn=firstJump(.78),crash=firstJump(1.1),reverse=firstJump(1.3);
assert.ok(turn.degrees>350&&turn.degrees<375);assert.equal(turn.land,'clean');assert.ok(turn.score>900);
assert.equal(reverse.land,'clean');assert.equal(reverse.reverse,true);
assert.equal(crash.land,'crash');assert.equal(crash.score,0);

// Gate crossings are directional; placing the skier at the gate, resetting or leaving
// the corridor must never complete the line or rearm the last ghost as a new best.
const race=game.routes[0],g=race.points[0],sk=physics.create(terrain,race.spawn);
function place(x,z){Object.assign(sk.position,{x,z,y:terrain.getHeight(x,z)});}
place(g.x+g.nx,g.z+g.nz);game.reset(sk);place(g.x-g.nx,g.z-g.nz);game.step(sk,h);
assert.equal(game.info.active,null);
place(g.x+g.nx,g.z+g.nz);game.step(sk,h);assert.equal(game.info.active.id,race.id);
place(g.x+130,g.z);for(let i=0;i<120;i++)game.step(sk,h);
assert.equal(game.info.active,null);assert.equal(game.info.result,null);
game.reset(sk);assert.equal(game.info.notice,'');assert.deepEqual(game.best(park.id),original);

stored.set('sueshin.valley.records.v1.speed','{"time":1,"points":0,"frames":[3]}');
assert.equal(makeGame().best('speed'),null);assert.ok(makeGame().best('forest'));
globalThis.localStorage={getItem(){throw Error('storage disabled')},setItem(){throw Error('storage disabled')}};
const memoryOnly=makeGame();assert.ok(descend(memoryOnly,race).result.improved);assert.ok(memoryOnly.best('speed'));
console.log('Challenge gates, live trick judging, ranked ghost persistence and free roam passed.',summary);
