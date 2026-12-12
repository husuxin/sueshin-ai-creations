import assert from 'node:assert/strict';
import {driftWisp, freezeWisp, prepareBurst, pushWisp, soakWisp, traceLightning} from '../src/night-reactions.js';
import {createLookFilter} from '../src/camera-comfort.js';

const wisp=(x=1)=>({x,z:0,vx:0,vz:0,wet:0,frozen:0,dead:false});
const victim=wisp();
assert.equal(freezeWisp(victim),false);
soakWisp(victim);
assert.equal(victim.wet,6);
assert(freezeWisp(victim,true));
assert.equal(victim.frozen,4);
soakWisp(victim);
assert.equal(victim.wet,0);
const bystander=wisp(7);
assert.equal(prepareBurst('steam',[victim],[victim]).splash.size,0);
assert.equal(prepareBurst('shatter',[victim],[victim,bystander],true).splash.size,2);
assert.equal(victim.frozen,0);
assert.equal(prepareBurst('shatter',[victim],[victim]).splash.size,0);

for(const limit of [9,13]){
  const flock=Array.from({length:16},(_,i)=>wisp(i+1));
  flock.forEach(soakWisp);
  const {targets,conducting}=traceLightning(flock[0],flock,limit);
  assert(conducting);
  assert.equal(new Set(targets).size,limit);
  assert(targets.every(e=>!e.wet));
  assert.equal(traceLightning(flock[0],flock).conducting,false);
}
const group=[wisp(1),wisp(2),wisp(3)];
group.forEach(soakWisp);
const {carriers,splash}=prepareBurst('steam',group.slice(0,2),group,true);
assert.equal(carriers.length,2);
assert.equal(splash.size,3);
assert.equal(splash.get(group[0]).damage,1.5);
assert.equal(group[2].wet,6);

for(const hz of [30,60,144]){
  const normal=wisp(),king={...wisp(),king:true};
  for(const e of [normal,king])pushWisp(e,0,0,5);
  const filter=createLookFilter();
  for(let i=0;i<hz;i++){
    for(const e of [normal,king])driftWisp(e,1/hz);
    const look={x:1,y:-2};
    filter.apply(look,1/hz,1.6,true);
    assert(Math.hypot(look.x,look.y)*hz<=1.650001);
  }
  assert(Math.abs(normal.x-6)<.002);
  assert(Math.abs(king.x-2.2)<.001);
  normal.frozen=2;
  driftWisp(normal,1/hz);
  assert.equal(normal.vx,0);
  filter.reset();
  const look={x:0,y:0};
  filter.apply(look,1/hz,1,true);
  assert.deepEqual(look,{x:0,y:0});
}
console.log('Reaction consumption, seals, splash, impulse and comfort camera passed at 30/60/144 Hz.');
