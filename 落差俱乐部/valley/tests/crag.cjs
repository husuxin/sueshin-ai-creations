'use strict';
const assert=require('node:assert/strict');
for(const m of ['terrain','physics','sports'])require('../'+m+'.js');
const wall=ValleyCrag,t=ValleyTerrain,world=ValleySports.create(t,ValleyPhysics);
function climb(hard,autoRest){
  const s=world.create(wall.spawn,'ski');wall.init(s,t);
  for(let i=0;i<12000&&!s.activity.done;i++){
    const n=s.ascent;
    const rest=autoRest&&n.grip<26;
    wall.step(s,{fore:rest?0:1,steer:hard?1:0,brake:rest,charge:!rest&&hard&&i%240===0},ValleyPhysics.fixedStep);
    assert.ok(s.position.y>=265&&s.position.y<=286.61);
    assert.ok(Object.values(s.climb).every(p=>Number.isFinite(p.x+p.y+p.z)));
    assert.ok(s.activity.progress>=0&&s.activity.progress<=1);
  }
  return s;
}
const easy=climb(false,true),hard=climb(true,true);
assert.equal(easy.activity.done,true);assert.equal(hard.activity.done,true);
assert.ok(hard.activity.points>easy.activity.points);
assert.ok(climb(false,false).ascent.falls>0);
console.log('Climb',easy.activity.points,hard.activity.points);
