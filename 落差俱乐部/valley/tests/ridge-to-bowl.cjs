'use strict';
const assert = require('node:assert/strict');
require('../parkland.js');
require('../terrain.js');
require('../physics.js');
require('../sports.js');

const terrain = ValleyTerrain;
const park = terrain.park;
const world = ValleySports.create(terrain, ValleyPhysics);
const rider = world.create(terrain.peaks[0]);
const dt = ValleyPhysics.fixedStep;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi));
const turns = [];
const lift = park.jumps[0];
let rodePlanks = false, clearedLip = false, crossedFord = false;
let grindMeters = 0, leftRail = false, arrival = 0, distance = 0;
const startHeight=rider.position.y;

function pose() {
  const {position, heading, velocity} = rider;
  return [position.x, position.y, position.z, heading, velocity.x, velocity.y, velocity.z];
}
function switchGear(gear) {
  const before = pose();
  world.equip(rider, gear);
  assert.deepEqual(pose(), before, 'Equipment changes must preserve position, heading and 3D velocity exactly');
  assert.equal(rider.gear, gear);
  turns.push({gear, kmh: rider.speed * 3.6});
}
function bearingError(targetX, ahead) {
  const requested = Math.atan2(targetX - rider.position.x, ahead);
  const error = requested - rider.heading;
  return Math.atan2(Math.sin(error), Math.cos(error));
}
function skiControls() {
  const line = rider.position.z>820?terrain.mainX(rider.position.z-37):rider.position.z < 290 ? -5 : 0;
  return {fore:1,steer: clamp(2.2 * bearingError(line, 32), -1, 1)};
}
function bikeControls() {
  const {z} = rider.position;
  const lookahead = clamp(rider.speed * .9, 5.5, 13);
  let targetX = park.trailX(z - lookahead);
  if (z < -185 && z > lift.z - 1) targetX = lift.x;
  if (z <= -644) targetX = park.skateSpawn.x;
  const error = bearingError(targetX, lookahead);
  let targetSpeed = Math.abs(error) > .3 ? 15.3 : 20.8;
  if (z > -285) targetSpeed = 19.5;
  if (z < -665) targetSpeed = 5.8;
  return {
    steer: rider.grounded ? clamp(error * 2.3, -1, 1) : 0,
    fore: rider.speed < targetSpeed - .5 ? 1 : 0,
    brake: clamp((rider.speed - targetSpeed) * .5, 0, 1),
    charge: z < lift.z + 13 && z > lift.z + 1.5,
    grab: !rider.grounded && rider.airtime > .10 && rider.airtime < .4
  };
}
function skateControls() {
  const {z} = rider.position;
  const targetSpeed = leftRail ? 14 : 5.7;
  let steer = 0;
  if (rider.grinding) steer = clamp(-2 * rider.railBalance, -1, 1);
  else if (rider.grounded) {
    const ahead = leftRail ? z - park.bowl.z : clamp(rider.speed * .60, 4.2, 7);
    const targetX = leftRail ? park.bowl.x : park.skateSpawn.x;
    steer = clamp(bearingError(targetX, ahead) * 2.8, -1, 1);
  }
  return {
    steer,
    fore: rider.speed < targetSpeed - .2 ? 1 : 0,
    brake: clamp((rider.speed - targetSpeed) * .7, 0, 1),
    charge: !leftRail && z <= -712 && z > -718.5
  };
}

const pilot = {ski: skiControls, bike: bikeControls, skate: skateControls};
for (let tick = 1; tick <= 184 / dt; tick++) {
  const p = rider.position;
  if (rider.gear === 'ski' && p.z <= -162) switchGear('bike');
  if (rider.gear === 'bike' && p.z <= -687) switchGear('skate');
  const ax=p.x,ay=p.y,az=p.z;
  world.step(rider, pilot[rider.gear](), dt);
  distance+=Math.hypot(p.x-ax,p.y-ay,p.z-az);

  if (rider.gear === 'bike') {
    const clearance = p.y - terrain.getHeight(p.x, p.z);
    const overDeck = p.z > lift.z && p.z < lift.z + lift.length && Math.abs(p.x - lift.x) < lift.width / 2;
    if (overDeck && rider.grounded && clearance > .8) rodePlanks = true;
    if (rodePlanks && !rider.grounded && p.z < lift.z + 1 && p.z > lift.z - 27 && clearance > 1.3) clearedLip = true;
    if (clearedLip && rider.grounded && park.isFord(p.x, p.z)) crossedFord = true;
  }
  if (rider.grinding) grindMeters = Math.max(grindMeters, rider.railMeters);
  if (!rider.grinding && grindMeters > 12 && rider.trickName.startsWith('磨杆')) leftRail = true;
  if (leftRail && rider.grounded && Math.hypot(p.x - park.bowl.x, p.z - park.bowl.z) < 5) {
    arrival = tick * dt;
    break;
  }
}
assert.deepEqual(turns.map(t => t.gear), ['bike', 'skate']);
assert.ok(turns[0].kmh > 60 && turns[1].kmh > 12, 'Both swaps happen while moving');
assert.ok(rodePlanks && clearedLip && crossedFord, 'Ride the wooden deck, clear its lip and cross the stream');
assert.ok(leftRail && grindMeters > 12, 'Roll away from a completed town grind');
assert.ok(arrival>=150&&arrival<=180,'Full summit to town bowl should fit the target duration');
assert.ok(startHeight-rider.position.y>=900&&startHeight-rider.position.y<=1100);
console.log('Continuous ridge-to-bowl ride passed.', {
  seconds: +arrival.toFixed(2), distanceM:+distance.toFixed(1), dropM:+(startHeight-rider.position.y).toFixed(1), swapsKmh: turns.map(t => +t.kmh.toFixed(1)), grindMeters: +grindMeters.toFixed(2)
});
