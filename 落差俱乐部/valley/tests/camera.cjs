// node valley/tests/camera.cjs
const assert = require('node:assert/strict');
const T = require('../../vendor/three.min.js');
require('../terrain.js');
require('../physics.js');
require('../camera.js');

const dt = 1 / 60;
const terrain = globalThis.ValleyTerrain;
const physics = globalThis.ValleyPhysics;
const cameraSystem = globalThis.ValleyCamera;
const modeIds = ['chase', 'goggles', 'tips', 'side'];

for (const id of modeIds) {
  const state = physics.create(terrain);
  const camera = new T.PerspectiveCamera(60, 16 / 9, .12, 3800);
  const rig = cameraSystem.create(T, terrain, camera);
  const previous = new T.Quaternion();
  let spinFrames = 0;
  rig.setMode(id);

  // Pop off the first tabletop and hold a spin while the fall line runs straight.
  for (let frame = 0; frame < 40 * 60; frame++) {
    for (let substep = 0; substep < 2; substep++) {
      const z = state.position.z;
      physics.step(state, {
        charge: z < 702 && z > 664.6,
        spin: state.grounded ? 0 : 1,
        grab: !state.grounded && state.airtime < 2.4
      }, physics.fixedStep, terrain);
    }
    rig.update(state, dt);
    const eye = camera.position;
    assert.ok(eye.y - terrain.getHeight(eye.x, eye.z) >= .165, id + ' clipped the slope');
    if (!state.grounded && state.airtime > .1 && Math.abs(state.spinRate) > 2) {
      assert.ok(camera.quaternion.angleTo(previous) < 3 * Math.PI / 180, id + ' followed a trick spin');
      spinFrames++;
    }
    assert.ok(Math.abs(rig.info.bank) <= 3.01 * Math.PI / 180, id + ' exceeded horizon roll limit');
    previous.copy(camera.quaternion);
  }
  assert.ok(spinFrames > 40 && state.landingCount > 0);
}

const flat = {getHeight: () => 0};
const camera = new T.PerspectiveCamera();
const rig = cameraSystem.create(T, flat, camera);
const state = {
  position: {x: 0, y: 0, z: 0}, velocity: {x: 0, y: 0, z: -15},
  speed: 15, heading: 0, lean: 0, grounded: true, landingCount: 0
};
function settle() { for (let i = 0; i < 180; i++) rig.update(state, dt); }
rig.update(state, dt);
const normalLens = camera.fov, oldZ = camera.position.z;
state.position.z -= 1;
rig.update(state, dt);
assert.ok(Math.abs(camera.position.z - oldZ) < .5, 'mount must absorb a position step');
settle();
assert.equal(camera.fov, normalLens);
assert.equal(rig.info.speedLines, 0);

state.speed = 38;
state.velocity.z = -38;
settle();
assert.ok(camera.fov > normalLens + 9 && rig.info.speedLines > .99);
const steadyHeight = camera.position.y;
Object.assign(state, {lastNormalImpact: 10, lastAirtime: 1.2, landingCount: 1});
let dip = 0;
for (let i = 0; i < 110; i++) {
  rig.update(state, dt);
  dip = Math.max(dip, steadyHeight - camera.position.y);
}
assert.ok(dip > .05 && dip < .20, 'landing impulse should stay within a short suspension stroke');
assert.ok(Math.abs(camera.position.y - steadyHeight) < .001);

assert.deepEqual(modeIds.map(() => rig.cycle().id), ['goggles', 'tips', 'side', 'chase']);
globalThis.matchMedia = () => ({matches: true});
const gentle = cameraSystem.create(T, flat, new T.PerspectiveCamera());
gentle.update(state, dt);
assert.equal(gentle.info.speedLines, 0);
console.log('Camera fixtures passed. Four mounts, terrain clearance, inertial horizon, lens threshold and landing stroke.');
