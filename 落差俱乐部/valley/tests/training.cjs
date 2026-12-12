'use strict';
const assert=require('node:assert/strict');
require('../terrain.js');require('../physics.js');require('../sports.js');
require('../challenges.js');require('../school.js');
const terrain=ValleyTerrain,world=ValleySports.create(terrain,ValleyPhysics);
const h=ValleyPhysics.fixedStep,judge=ValleyChallenges.create(terrain);
const saved=new Map();
globalThis.localStorage={getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)};
const school=ValleySchool.create(terrain);
function attempt(gear,perform){
  const s=world.create(school.begin(gear),gear);
  judge.reset(s);
  let slowed=false;
  for(let i=0;i<9/h&&!school.feedback;i++){
    const t=i*h,grab=perform&&!s.grounded&&s.airtime>.07&&s.airtime<.30;
    const input=gear==='wingsuit'?{fore:t>3?-1:0}:
      {fore:t<1.9?1:0,charge:t>2&&t<3,grab,steer:grab&&gear==='snowboard'?-1:0};
    world.step(s,input,h);judge.step(s,h,true);school.observe(s,input,h);
    slowed ||= school.rate<1;
    assert.equal(judge.info.active,null);
  }
  assert.ok(slowed);
  assert.equal(school.feedback?.pass,perform,gear+' '+JSON.stringify(school.feedback));
  assert.equal(school.rate,1);
}
attempt('ski',false);
assert.equal(school.completed.size,0);
for(const lesson of ValleySchool.lessons)attempt(lesson.gear,true);
assert.equal(ValleySchool.create(terrain).completed.size,5);
school.stop();assert.equal(school.active,null);
globalThis.localStorage={getItem(){throw Error('offline')},setItem(){throw Error('offline')}};
attempt('ski',true);
console.log('All five lessons, clean landing, retry and progress storage passed.');
