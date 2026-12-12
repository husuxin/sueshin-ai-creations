'use strict';
const assert=require('node:assert/strict'),T=require('../../vendor/three.min.js');
require('../replay.js');
const ski={root:new T.Group()},bike={root:new T.Group()};
const hand=new T.Bone();ski.root.add(hand);
const film=ValleyReplay.recorder(T,{ski,bike});
const s={position:ski.root.position,speed:10,velocity:{x:0,y:0,z:-10},gear:'ski',grounded:true};
assert.equal(film.read(0),null);
for(let i=0;i<=1000;i++){
  ski.root.position.z=-i/6;hand.rotation.x=i/1000;
  s.trickId=1;s.trickPose=i===980?1:0;
  film.record(s,i?1/60:0);
}
assert.ok(film.duration>11.93&&film.duration<=12.00001);
assert.equal(film.read(film.highlight).trickId,1);
const pose=film.read(film.duration-.25);
assert.ok(Math.abs(pose.position.z+1000/6-2.5)<.001);
assert.ok(Math.abs(hand.rotation.x-.985)<.00001);
s.gear='bike';s.position=bike.root.position;s.trickPose=0;bike.root.position.y=11;
film.record(s,1/60);
assert.equal(film.read(film.duration-.01).gear,'ski');
assert.equal(film.read(film.duration).gear,'bike');
assert.equal(bike.root.position.y,11);
assert.equal(s.velocity.z,-10);
film.clear();assert.equal(film.duration,0);assert.equal(film.read(0),null);
console.log('Bounded clip, interpolated joints, highlight, equipment change and reset passed.');
