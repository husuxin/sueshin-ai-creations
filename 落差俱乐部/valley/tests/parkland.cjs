// One continuous field for the pine trail, curved take-offs, ford, street and pool.
'use strict';
const assert=require('node:assert/strict');
require('../terrain.js');
const terrain=globalThis.ValleyTerrain,p=terrain.park;
for(const [spawn,surface] of [[p.bikeSpawn,'dirt'],[p.skateSpawn,'concrete']]){
  assert.equal(terrain.getSurfaceType(spawn.x,spawn.z),surface);
  assert.ok(p.clearTrees(spawn.x,spawn.z));
}
for(let z=-181;z>=-704;z-=2){
  const x=p.trailX(z),normal=p.rideNormal(x,z);
  assert.ok(Math.abs(Math.hypot(normal.x,normal.y,normal.z)-1)<1e-7);
  assert.ok(p.clearTrees(x,z)||terrain.getSurfaceType(x,z)==='concrete');
}
for(const jump of p.jumps){
  const {x,z,heading}=jump,along=d=>[x+Math.sin(heading)*d,z-Math.cos(heading)*d];
  const lift=d=>{const [xx,zz]=along(d);return p.rideHeight(xx,zz)-terrain.getHeight(xx,zz)};
  assert.ok(Math.abs(lift(-jump.length))<.001);
  assert.ok(lift(-.01)>jump.height-.016);
  assert.equal(lift(1),0);
  const n=p.rideNormal(...along(-1));
  assert.ok(Math.abs(Math.hypot(n.x,n.y,n.z)-1)<1e-7);
}
assert.ok(p.isFord(-12,-372));assert.ok(!p.isFord(-12,-350));
assert.ok(terrain.getHeight(p.bowl.x,p.bowl.z)+3.8<terrain.getHeight(p.bowl.x+p.bowl.rx+1,p.bowl.z));
assert.equal(terrain.getSurfaceType(p.bowl.x,p.bowl.z),'concrete');
for(const r of p.rails){
  assert.ok(r.length>=10);let last=r.sample(0);
  for(let i=1;i<=40;i++){
    const t=i/40,q=r.sample(t),d=r.tangent(t);
    assert.ok(Math.abs(Math.hypot(d.x,d.y,d.z)-1)<1e-7);
    assert.ok(Math.abs(Math.hypot(q.x-last.x,q.y-last.y,q.z-last.z)-r.length/40)<.08);
    assert.ok(q.y>p.rideHeight(q.x,q.z)+.25);
    last=q;
  }
}
const block={position:{x:-7.7,y:23,z:-729},velocity:{x:-10,y:0,z:0},grounded:true};
p.resolveObstacle(block,{x:-6.6,y:23,z:-729});assert.ok(block.position.x>=-7.06&&block.velocity.x>=0);
console.log('2 km valley connected: rideable berms, wood lips, stream bed, concrete pool, staircase and three arc-length grinds.');
