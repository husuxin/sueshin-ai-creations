// Run with node valley/tests/terrain.cjs. No browser, downloads or renderer required.
'use strict';
const assert = require('node:assert/strict');
require('../terrain.js');
const terrain = globalThis.ValleyTerrain;
const { min, max, spawn, cirqueSpawn, lips, getHeight, getNormal, getSurfaceType } = terrain;
const data = terrain.getMeshData();
const { segments, spacing, heights, normals, surfaceIds } = data;
const stride = segments + 1;
const near = (actual, expected, epsilon=1e-8) => assert.ok(Math.abs(actual-expected)<=epsilon, actual+' vs '+expected);

assert.equal(max-min, 2000);
assert.equal(spacing*segments, max-min);
assert.equal(heights.length,stride*stride);
assert.equal(normals.length,heights.length*3);
assert.equal(surfaceIds.length,heights.length);
assert.equal(data.grooming.length,heights.length);
assert.equal(data,terrain.getMeshData());
const out = {};
for (const x of [min,max]) for (const z of [min,max]) {
  const i = (z-min)/spacing*stride + (x-min)/spacing;
  near(getHeight(x,z), heights[i]);
  assert.equal(getNormal(x,z,out),out);
  near(Math.hypot(out.x,out.y,out.z),1);
  assert.ok(out.y>0);
}

let seed=67932;
function uniform() { seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296; }
// Sample the two interiors and the shared diagonal using the plane of each visible triangle.
for (let i=0; i<1800; i++) {
  const ix=Math.floor(uniform()*segments), iz=Math.floor(uniform()*segments);
  const a=uniform(),b=i%3===0?a:uniform(),corner=ix+iz*stride;
  const h00=heights[corner], h10=heights[corner+1],h01=heights[corner+stride],h11=heights[corner+stride+1];
  const visible=a>=b ? h00+a*(h10-h00)+b*(h11-h10) : h00+a*(h11-h01)+b*(h01-h00);
  const x=min+(ix+a)*spacing,z=min+(iz+b)*spacing;
  near(getHeight(x,z),visible);
  getNormal(x,z,out);
  near(Math.hypot(out.x,out.y,out.z),1);
  if (Math.abs(a-b)>.0001 && Math.min(a,b)>.0001 && Math.max(a,b)<.9999) {
    const d=1e-5;
    near(-out.x/out.y,(getHeight(x+d,z)-getHeight(x-d,z))/(2*d),2e-7);
    near(-out.z/out.y,(getHeight(x,z+d)-getHeight(x,z-d))/(2*d),2e-7);
  }
  const contact=terrain.getContactNormal(x,z,out);
  assert.equal(contact,out);near(Math.hypot(out.x,out.y,out.z),1);
  near(getHeight(min+ix*spacing-1e-6,z),getHeight(min+ix*spacing+1e-6,z),2e-5);
}
for (const [x,z,surface] of [[spawn.x,spawn.z,'groomed'],[cirqueSpawn.x,cirqueSpawn.z,'powder'],
      [302,456,'rock'],[-160,-190,'dirt'],[25,-800,'concrete']]) {
  assert.equal(getSurfaceType(x,z),surface);
}
const masks = new Set(surfaceIds);
assert.deepEqual([...masks].sort(),[0,1,2,3,4]);

// The west arm leaves the piste, stays continuous through the snowline and rejoins on dirt.
const west = [[15,420],[8,386],[-11,340],[-50,270],[-100,190],[-139,115],[-166,40],
  [-178,-20],[-181,-60],[-179,-100],[-173,-140],[-160,-190],[-133,-260],[-98,-340],[-79,-390]];
for (let i=1;i<west.length;i++) {
  const [x0,z0]=west[i-1], [x1,z1]=west[i];
  const substeps=Math.ceil(Math.hypot(x1-x0,z1-z0)/spacing);
  for(let j=0;j<=substeps;j++) {
    const f=j/substeps;
    assert.ok(['groomed','dirt'].includes(getSurfaceType(x0+(x1-x0)*f,z0+(z1-z0)*f)));
  }
}
assert.equal(getSurfaceType(-78,40),'powder'); // open snow between the two lines
assert.equal(getSurfaceType(55,40),'groomed');  // eastern, broad main piste

assert.equal(lips.length,3);
for (const lip of lips) {
  const y=d=>getHeight(lip.x+Math.sin(lip.heading)*d, lip.z-Math.cos(lip.heading)*d);
  assert.ok(y(-4)>y(-8)+.3,lip.name+' take-off face');
  assert.ok(y(0)>y(8),lip.name+' crest');
  assert.ok(y(30)>y(50)+4,lip.name+' downhill reception');
}
// The valley floor rises before the domain ends. The concrete runout is close to level.
for (const x of [-190,0,25,125,210]) assert.ok(getHeight(x,min)>getHeight(x,-800)+16);
assert.ok(Math.acos(getNormal(25,-800).y)<Math.PI/180);
console.log('OK: 2 km field, mesh contacts, four corners, five surfaces, connected fork, three lips and valley apron.');
