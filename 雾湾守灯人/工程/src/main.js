// Stormward. The meadow, simulation and nine spells derive from Small Magic 2.2.1.
import * as THREE from 'three';
import { createAir } from './air.js';
import { createWorld } from './meadow/world.js';
import { createStaff } from './staff.js';
import { createPage } from './page.js';
import { Walker } from './player.js';
import { Input } from './input.js';
import { createFx } from './fx.js';
import { createFire } from './fire.js';
import { createFlames } from './flames.js';
import { createBeam } from './beam.js';
import { createRuin } from './ruin.js';
import { createBlast } from './blast.js';
import { createHole } from './hole.js';
import { createTwister } from './twister.js';
import { createSpells, SPELLS } from './spells.js';
import { createSound } from './sound.js';
import { createTime } from './time.js';
import { spellBar } from './hud.js';
import { RULES } from './duel.js';
import { createHarbour } from './harbour.js';
import { bindVoyage } from './voyage-ui.js';
import {createNightWatch} from './night-watch.js';
import {createOuterVoyage} from './outer-voyage.js';
import {frameQuality} from './frame-quality.js';
import { createSpellSchool } from './spell-school.js';
import { createMistTrial } from './mist-trial.js';
import { makeHeadland } from './headland.js';
import { createStarJourney } from './star-journey.js';
import { readLookSpeed, createLookFilter, getChoice, saveChoice, reducedCamera } from './camera-comfort.js';
import { createCleave } from './cleave.js';

const loading = document.getElementById('loading');
// The cover is over everything while the meadow is made, and until they begin.
const title = document.getElementById('title');
let begun = false, paused = false, ready = false;
const stages = ['Waking the meadow','Painting the sky','Rolling out the grass','Growing the trees','Setting the stones','Laying in the hills','Taking up the staff','Raising the walls','Letting the light in'];
const chinese = ['铺开河床','绘制天光','种下草甸','生长林木','安放界石','展开远山','装配法杖','架设航标','点亮雾湾'];
const say = text => { const i = stages.indexOf(text); if (i >= 0) window.harbourLoad?.(chinese[i], (i+1)/10); };
const turn = () => new Promise((resolve) => setTimeout(resolve, 0));
// If making the game fails, they are told so, and are not left looking at a circle that will never close.

const failed = (e) => { if (ready || !loading?.isConnected) return; loading.textContent = '场景未能启动，可返回重试'; loading.classList.add('failed'); console.error('loading failed:', e?.reason ?? e?.error ?? e?.message ?? e); };
addEventListener('error', failed);
addEventListener('unhandledrejection', failed);

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
let lookSpeed = readLookSpeed();
addEventListener('mist-look-change', () => { lookSpeed = readLookSpeed(); });
const high = getChoice('mist-quality','standard') === 'high';
const night = ['battle','drill','stars'].includes(window.harbourMode);
const lookFilter = createLookFilter();
let steady = reducedCamera();
addEventListener('mist-comfort-change',()=>{steady=reducedCamera();lookFilter.reset();});
renderer.setPixelRatio(Math.min(devicePixelRatio, high ? 1.45 : 0.84));
renderer.setSize(innerWidth, innerHeight);
renderer.autoClear = false;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
let shadowDue = 0;
document.getElementById('view').appendChild(renderer.domElement);
// Listened for from the start, not once loaded: the page may go fullscreen while the world is still being made.
const fitting = [];
let fitW = 0, fitH = 0;
function fitView() {
  fitW = innerWidth; fitH = innerHeight;
  const now = renderer.getSize(new THREE.Vector2());
  if (now.x !== innerWidth || now.y !== innerHeight) renderer.setSize(innerWidth, innerHeight);
  for (const fit of fitting) fit();
}
addEventListener('resize', fitView);

const scene = new THREE.Scene();
const air = createAir();
const world = await createWorld({ air, renderer, scene, say, turn, high, dusk: window.harbourMode==='trial', night });
const updateHeadland=makeHeadland(scene,air,night);
const camera = new THREE.PerspectiveCamera(world.fov, innerWidth / innerHeight, 0.12, world.far);
fitting.push(() => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
say('Taking up the staff');
await turn();
const walker = new Walker(world);
const staff = createStaff({ air, atlas: world.atlas });
if (staff) { staff.resize(innerWidth / innerHeight); fitting.push(() => staff.resize(innerWidth / innerHeight)); }
const input = new Input(renderer.domElement);
const post = createPage(renderer, high, night);
// magic: what is seen of it in the air, the fire that spreads by itself, and the spells
const fx = createFx(air);
scene.add(fx.group);
// things to break: what is built in the meadow, standing on Patch's destruction physics. Where there is no WebGPU, none.
// (They are raised before the fire is made: nothing grows through their paving, so nothing burns there.)
say('Raising the walls');
await turn();
const ruin = !high || !navigator.gpu ? null : await createRuin({ air, meadow: world, scene, fx, say, turn }).catch((e) => { console.warn('no buildings:', e); return null; });
if (ruin) world.blockers = (f) => { ruin.block(f); world.capBlock?.(f); };
// (no WebGPU, or it failed: the meadow and the spells are all there, the buildings are not, and they are told why)

const flames = createFlames(air);
scene.add(flames.mesh);
const fire = createFire({ world, air, fx, flames });
const spellsBar = spellBar(document.getElementById('spells'), SPELLS);
const beam = createBeam(air);
scene.add(beam.mesh);
// (the ground is dug where there are no duels: in one, both would have to see the same holes)
world.digs = true;
const blast = createBlast({ air, world, fx, fire, ruin, scene });
const hole = createHole({ air, world, fx, fire, ruin, scene });
const twister = createTwister({ air, world, fx, fire, ruin, scene });
const time = createTime({ air, world, fx, fire, ruin, blast, hole, twister, scene });
fitting.push(() => time.resize(innerHeight * renderer.getPixelRatio()));
// (the Cleave draws its stroke in the scene and runs its own instant; its sounds go to the sound, which is made further down)
const cutTip = document.getElementById('cut-tip');
const cleave = createCleave({ air, world, ruin, fx, scene, camera, heard: (what, o) => sound?.cue(what, o) });
let stars = null, trial = null, school = null, outer = null, battle = null;
const spells = createSpells({ scene, world, air, fx, fire, staff, beam, ruin, blast, hole, twister, time, cleave, giant:null, camera, walker, dom: renderer.domElement, spellTarget: (hit, direction) => (stars?.intersect(hit,direction) || trial?.intersect(hit, direction) || outer?.intersect?.(hit,direction) || battle?.intersect?.(hit,direction) || voyage?.intersect(hit,direction)), projectileContact: p => battle?.projectileContact(p), onSelect: i => spellsBar.select(i) });
spellsBar.select(spells?.selected ?? 0);
fitting.push(() => post.resize());
const quality=frameQuality({renderer,high,world,post,resize:fitView});

let sound;
try { sound = createSound(); } catch (e) { console.warn('audio unavailable', e); }
if(sound){
  sound.quiet = getChoice('mist-sound','on') === 'off';
  for (const event of ['pointerdown','keydown']) addEventListener(event, () => sound.wake());
  addEventListener('keydown', e => { if(e.code === 'KeyM' && !e.repeat) { sound.quiet = !sound.quiet; saveChoice('mist-sound',sound.quiet?'off':'on'); } });
}
spells.hear = (what, o) => { sound?.cue(what, o); school?.hear?.(what,o); stars?.hear(what,o); battle?.hear?.(what,o); };

let voyage;
let padCast = false;
let shaking = 0;
const blastAt = new THREE.Vector3();
// The sandbox put back as it was: the buildings raised again, every tree standing, the ground unburnt and unfrozen,
// the earth untorn, no fire anywhere, nothing in the air. Whoever plays stays where they stand. (R, or the top button held.)
const state0 = world.state.data.slice(), woods0 = world.trees.map((t) => (t ? [t.burnt ?? 0, t.frost ?? 0] : null));
function resetMeadow() {
  spells.reset();
  time.forget();
  // (the ground first, filled where it was dug: then what stands on it is put back)
  world.unbare(0);
  ruin?.reset();
  fire.reset();
  world.state.data.set(state0); world.state.touch();
  world.trees.forEach((t, i) => { if (!t || !woods0[i]) return; t.burnt = woods0[i][0]; t.frost = woods0[i][1]; t.burning = 0; t.warm = 0; t.shake = 0; world.treeChanged(t); });
}
// The sandbox has the duel's dash: the same bound on a gust, as far and as fast (duel.js, RULES.dash), upward with a
// jump held, and one to spend at a time. Shift, or the right one of a pad's four. It has no medallion: it is not a spell.
const hop = { t: 0, way: [0, 0], up: 0, far: 0, wait: 0, since: 9 }, HOP_COLOUR = [0.75, 0.95, 1];
function gustOn(dt, inp) {
  const D = RULES.dash;
  hop.wait = Math.max(0, hop.wait - dt);
  if (inp.dash && hop.t <= 0 && hop.wait <= 0 && !paused) {
    const sy = Math.sin(walker.yaw), cy = Math.cos(walker.yaw), x = inp.move.y * sy - inp.move.x * cy, z = inp.move.y * cy + inp.move.x * sy, l = Math.hypot(x, z);
    if (inp.jumpHeld) { hop.up = l > 0.1 ? 0.87 : 1; hop.way = l > 0.1 ? [(x / l) * 0.5, (z / l) * 0.5] : [0, 0]; hop.far = D.up; }
    else { hop.up = 0; hop.way = l > 0.1 ? [x / l, z / l] : [sy, cy]; hop.far = D.far; }
    hop.t = D.takes; hop.wait = D.every;
    // (where he left: a ring of runes, and the grass's leaves thrown up)
    const f = walker.feet;
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; fx.spawn({ kind: 7, x: f.x + Math.cos(a) * 0.7, y: f.y + 0.25, z: f.z + Math.sin(a) * 0.7, vx: Math.cos(a) * 1.5, vy: 0.8, vz: Math.sin(a) * 1.5, life: 0.5, size: [0.2, 0.3], colour: HOP_COLOUR }); }
    for (let i = 0; i < 14; i++) fx.spawn({ kind: 4, x: f.x + fx.rnd(0.5), y: f.y + 0.2, z: f.z + fx.rnd(0.5), vx: -hop.way[0] * 3 + fx.rnd(2), vy: 2 + 2 * Math.random(), vz: -hop.way[1] * 3 + fx.rnd(2), life: 0.9 + 0.6 * Math.random(), size: [0.07, 0.07], colour: [0.36, 0.7, 0.24], grav: -6, drag: 1, spin: fx.rnd(8) });
    sound?.cue('windThrow', { charge: 0 });
  }
  if (hop.t > 0) {
    // (fastest as it takes him, easing as it sets him down; he does not fall while it has him)
    const sp = (hop.far / D.takes) * 3 * (hop.t / D.takes) ** 2, f = walker.feet;
    walker.shove(hop.way[0] * sp * dt, hop.way[1] * sp * dt);
    f.y += hop.up * sp * dt; walker.vel.y = 0; walker.hang = true;
    if (hop.up > 0) walker.grounded = false;
    // (the gust he rides is seen: a ribbon of light and moving air where he has just been)
    for (let q = Math.max(2, sp * dt * 7); q > 0; q--) {
      const back = Math.random() * sp * dt, x = f.x - hop.way[0] * back, z = f.z - hop.way[1] * back, y = f.y + 0.25 + 1.5 * Math.random();
      fx.spawn({ kind: 3, x: x + fx.rnd(0.25), y, z: z + fx.rnd(0.25), vx: hop.way[0] * 2 + fx.rnd(0.6), vy: fx.rnd(0.6), vz: hop.way[1] * 2 + fx.rnd(0.6), life: 0.45 + 0.4 * Math.random(), size: [0.14, 0.03], colour: HOP_COLOUR });
      if (q % 2 < 1) fx.spawn({ kind: 5, x, y, z, vx: hop.way[0] * 20, vy: 0, vz: hop.way[1] * 20, life: 0.22 + 0.15 * Math.random(), size: [0.016, 0.016], colour: [0.92, 1, 0.96], alpha: 0.6, rot: 30 + 30 * Math.random() });
    }
    fx.spawn({ kind: 6, x: f.x, y: f.y + 1.0, z: f.z, life: 0.32, size: [1.5, 0.5], colour: HOP_COLOUR, alpha: 0.22 });
  }
  const rode = hop.t; hop.t = Math.max(0, hop.t - dt);
  // (as it sets him down he keeps some of its speed: a jump made then goes far)
  if (rode > 0 && hop.t <= 0) { walker.vel.x += hop.way[0] * D.carry; walker.vel.z += hop.way[1] * D.carry; if (hop.up > 0) walker.vel.y = 2; walker.hang = false; }
  hop.since = hop.t > 0 ? 0 : hop.since + dt;
}
function tick(dt) {
  dt = Math.min(dt, 1 / 20);
  // (a blast all but stops time for the instant it lands)
  // (and the spell of time stops it, and winds it back)
  // (and the Cleave stops it for its instant)
  const pace = blast.pace * hole.pace * time.pace * (cleave?.pace ?? 1), back = time.back;
  // (a singularity opens the eye wider)
  const motion = reduceMotion.matches || steady ? 0 : .29;
  const targetFov = world.fov + motion * (hole.fov + (cleave?.fov ?? 0) + 6 * Math.sin(Math.PI * Math.min(1, hop.t / RULES.dash.takes)));
  const fovNow = THREE.MathUtils.damp(camera.fov, targetFov, 8, dt);
  if (Math.abs(camera.fov - fovNow) > 0.01) { camera.fov = fovNow; camera.updateProjectionMatrix(); }
  air.uniforms.uNow.value += dt * pace - dt * back;
  const inp = input.read(dt);
  voyage?.amendInput(inp,dt);
  if (inp.cast !== null && spells) { if (inp.cast !== padCast) { padCast = inp.cast; if (padCast) spells.press(); else spells.release(); } if (inp.spell) spells.select(spells.selected + inp.spell); }
  if (inp.any) sound?.wake();
  if (inp.reset) resetMeadow();
  // (while the Cleave is drawn the look moves its brush, and the view holds still)
  // (and while its brush is out he stands where he is; the right button, or a pad's left trigger, puts it away)
  if (cleave?.locked && inp.strafe) cleave.cancel();
  if (cleave?.steer(inp.look.x, inp.look.y)) { inp.look.x = 0; inp.look.y = 0; inp.move.x = 0; inp.move.y = 0; inp.jump = inp.jumpHeld = false; inp.sprint = false; inp.dash = false; inp.spell = 0; }
  if (cutTip) cutTip.hidden = cleave?.phase !== 'aim';
  walker.steady = steady || reduceMotion.matches;
  lookFilter.apply(inp.look,dt,lookSpeed,walker.steady);
  walker.update(dt * (cleave?.pace ?? 1), inp);
  gustOn(dt * (cleave?.pace ?? 1), inp);
  walker.look(camera);
  // (and shakes the eye)
  if (blast.shake + hole.shake + twister.shake + (cleave?.shake ?? 0) > 0.002) { const s = motion * (blast.shake + hole.shake + twister.shake * 0.5 + (cleave?.shake ?? 0) * 0.8); shaking += dt; camera.rotateX(Math.sin(shaking * 61) * Math.sin(shaking * 37 + 1) * 0.03 * s); camera.rotateY(Math.sin(shaking * 53 + 2) * Math.sin(shaking * 29) * 0.03 * s); camera.rotateZ(Math.sin(shaking * 47 + 4) * 0.018 * s); }
  // (and the Cleave's blows)
  if (cleave && (cleave.jolt.x || cleave.jolt.y || cleave.jolt.z)) { camera.rotateX(motion * cleave.jolt.x); camera.rotateY(motion * cleave.jolt.y); camera.rotateZ(motion * cleave.jolt.z); }
  camera.updateMatrixWorld(true);
  updateHeadland();
  world.update(dt, walker.feet, camera, walker.speed);
  staff?.update(dt, walker, camera, world.sunAt?.(camera.position) ?? 1);
  time.before(dt);
  ruin?.update(dt * pace);
  // (what the Cleave cut off the land: hung by the clock on the wall, slid by the world's)
  world.slide?.(dt * pace, dt, fx, ruin?.heave);
  if (spells) spells.update(dt * pace, dt); else { blast.update(dt * pace, dt, camera.position); hole.update(dt * pace, dt, camera.position); twister.update(dt * pace, dt, camera.position); }
  voyage?.update(dt);
  fire.step(dt * pace, camera.position);
  // (what the Cleave's blast throws is not slowed by the Cleave's own slowing of the world: by everything else, it is)
  { const cp = cleave?.pace ?? 1; fx.update(dt * pace - time.went, cp > 0.02 ? (dt * pace) / cp - time.went : dt * pace - time.went); }
  time.after(dt * pace);
  sound?.update(dt, { blast, hole, twister, time, ruin, camera, fire, cast: spells.cast, world, walker });
  // (the rim of the spell in hand fills as it is gathered, and stands full while it is poured or held open)
  if (spells) { const c = spells.cast; spellsBar.charge(time.phase !== 'idle' ? time.left : c.holding ? c.charge : blast.charge > 0 ? blast.charge : cleave?.charge > 0 ? cleave.charge : c.pour || hole.phase === 'open' || twister.phase === 'gather' || twister.phase === 'live' ? 1 : 0); }
  // (the day goes dark red for a blast being gathered, and violet for a singularity)
  // (and the grey of a storm for a whirlwind)
  // (and the cold silver of stopped time, gold while it is wound back)
  post.doomWarm = time.dark > Math.max(twister.dark, hole.dark, blast.dark) ? 1 : 0;
  if (time.dark > Math.max(twister.dark, hole.dark, blast.dark)) { post.doom = time.dark; const c = time.tint; post.doomTint(c[0], c[1], c[2], c[3]); }
  else if (twister.dark > hole.dark && twister.dark > blast.dark) { post.doom = twister.dark; post.doomTint(0.2 + 0.3 * twister.fire, 0.25 - 0.08 * twister.fire, 0.34 - 0.24 * twister.fire, 0.3); }
  else if (hole.dark > blast.dark) { post.doom = hole.dark; const g = hole.gone; post.doomTint(0.07 * (1 - g), 0.035 * (1 - g), 0.3 * (1 - 0.9 * g), 0.22 * (1 - g)); } else { post.doom = blast.dark; post.doomTint(0.5, 0.06, 0.05); }
  post.ink = blast.ink !== 0 ? blast.ink : time.ink; post.wave = time.wave; post.rewind = time.streak; post.white = Math.max(blast.white, hole.white, twister.white, time.white, 0); post.blaze = blast.blaze * (1 - 0.88 * time.on);
  if (time.shockP > 0) post.shock(camera, time.centre, time.shockR, time.shockP);
  else if (hole.shockP > 0) post.shock(camera, hole.centre, hole.shockR, hole.shockP); else post.shock(camera, blastAt.copy(blast.centre).setY(blast.centre.y + 3), blast.shockR, blast.shockP);
  post.hole(camera, hole.centre, hole.radius, hole.power, hole.blur, hole.reach * 1.05);
  if (cleave) post.cleave(cleave.post);
  // (in stopped time the eye has all the time it wants to get used to a glare: the blaze over the whole view and the closing of the eye for fire ease off)
  post.heat = Math.min(1, fire.glare * 0.85 + (spells?.glare ?? 0) * 0.6) * (1 - 0.6 * time.on);
  shadowDue -= dt;
  if(shadowDue<=0) {
    renderer.shadowMap.needsUpdate=true;
    shadowDue=night?1/16:1/24;
  }
  post.render(scene, camera, staff, air.uniforms.uSun.value);
}

say('Letting the light in');
await turn();
if (high) await post.compile(scene, camera, staff);
let last = performance.now();
function run() {
  last = performance.now(); quality.reset();
  // (every frame also looks at the window's size itself, in case a resize was ever missed)
  const going = begun && !paused && !document.hidden;
  // (stopped with a menu over it, sound goes on: the menu has sounds of its own, and the world is turned down under it)
  if (sound) { if (going) sound.wake(); else sound.sleep(); }
  renderer.setAnimationLoop(going ? () => { if (innerWidth !== fitW || innerHeight !== fitH) fitView(); const now = performance.now(), dt=(now-last)/1000; quality.frame(dt); tick(dt); last = now; } : null);
}
fitView();
run();

const harbour = createHarbour({ scene, world, fx, fire });
trial = window.harbourMode === 'trial' ? createMistTrial({ scene, world, fx, walker, camera, spells, harbour, sound }) : null;
if(window.harbourMode==='stars') stars=createStarJourney({scene,world,walker,camera,spells,fx,harbour,sound});
if(['battle','drill'].includes(window.harbourMode)) battle=createNightWatch({training:window.harbourMode==='drill',scene,world,walker,camera,spells,fx,harbour,sound,time,resetMeadow});
if(window.harbourMode==='outer') outer=createOuterVoyage({scene,world,fx,walker,camera,spells,harbour,sound});
if(window.harbourMode==='school') school=createSpellSchool({spells,walker,camera,harbour,world,time,sound,resetMeadow});
walker.kit = RULES.move;
voyage = bindVoyage({ stars, trial, school, outer, battle, harbour, spells, walker, camera, world, input, sound, canvas: renderer.domElement,
  resetMeadow, mode: window.harbourMode,
  capture() {
    // Read within the render pass. No persistent drawing buffer during play.
    try {
      post.render(scene, camera, null, air.uniforms.uSun.value);
      return renderer.domElement.toDataURL('image/png');
    } finally {
      post.render(scene, camera, staff, air.uniforms.uSun.value);
    }
  },
  pause(v) { paused = v; lookFilter.reset(); input.pressed.clear(); input.mouse.x = input.mouse.y = 0; run(); }
});
begun = ready = true;
window.harbourLoad?.('雾湾已就绪',1);
document.body.dataset.screen = 'game';
title.hidden = true;
voyage.start();
run();
