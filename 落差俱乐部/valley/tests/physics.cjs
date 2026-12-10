'use strict';
// Run with: node 落差俱乐部/valley/tests/physics.cjs
const assert=require('node:assert/strict');
require('../physics.js');
const {create,step,fixedStep:h}=globalThis.ValleyPhysics;
const radians=a=>a*Math.PI/180;
function field(height,gradient,kind='groomed'){
  return {
    spawn:{x:0,z:0,heading:0},getHeight:height,getSurfaceType:()=>kind,
    getNormal(x,z,out={}){
      const [gx,gz]=gradient(x,z),length=Math.hypot(gx,1,gz);
      out.x=-gx/length;out.y=1/length;out.z=-gz/length;return out;
    }
  };
}
function plane(deg){
  const slope=Math.tan(radians(deg));
  return field((x,z)=>slope*z,()=>[0,slope]);
}
function run(s,terrain,seconds,input={},dt=h){
  for(let i=0;i<Math.round(seconds/dt);i++)step(s,typeof input==='function'?input(i*dt,s):input,dt,terrain);
  return s;
}
function enter(s,speed,angle=0){
  const x=Math.sin(angle),z=-Math.cos(angle),n=s.normal;
  const y=-(n.x*x+n.z*z)/n.y,inv=speed/Math.hypot(1,y);
  Object.assign(s.velocity,{x:x*inv,y:y*inv,z:z*inv});return s;
}
const report={};
const flat=plane(0),steep=plane(30),moderate=plane(14);
{
  const still=run(create(flat),flat,3);
  assert.equal(still.speed,0);
  const coast=run(enter(create(flat),8),flat,36);
  assert.equal(coast.speed,0);assert.ok(coast.position.z<-15);
  const down=run(create(steep),steep,12);
  assert.ok(down.speed*3.6>100);assert.ok(Math.abs(down.slope-30)<1e-7);
  report.steep12sKmh=+(down.speed*3.6).toFixed(2);
  const uphill=enter(create(moderate),5,Math.PI);uphill.heading=Math.PI;
  run(uphill,moderate,7);
  assert.ok(uphill.velocity.z<0,'Gravity reverses an uphill traverse');
}
{
  function arc(fore){
    const s=enter(create(flat),9);s.fore=fore;
    run(s,flat,.35,{steer:.85,fore});const start=Math.atan2(s.velocity.x,-s.velocity.z);
    let length=0;
    for(let i=0;i<120;i++){step(s,{steer:.85,fore},h,flat);length+=s.speed*h}
    const end=Math.atan2(s.velocity.x,-s.velocity.z);
    return length/(end-start);
  }
  const front=arc(1),neutral=arc(0),rear=arc(-1);
  assert.ok(front<neutral*.9&&rear>neutral*1.15);
  report.carveRadiusM=[front,neutral,rear].map(x=>+x.toFixed(2));
  const loaded=enter(create(flat),14);
  run(loaded,flat,1.1,{steer:.85,fore:1});assert.ok(loaded.flexEnergy>4);
  const release=structuredClone(loaded),passive=structuredClone(loaded);
  run(release,flat,1,{fore:-1});run(passive,flat,1,{});
  assert.ok(release.speed>passive.speed+.10);assert.ok(release.flexEnergy<.01);
  const free=enter(create(flat),14);const cycling=structuredClone(free);
  run(cycling,flat,3,t=>({fore:Math.sin(10*t)}));run(free,flat,3);
  assert.ok(cycling.speed<=free.speed+1e-8,'Cannot farm speed by leaning on flat ground');
}
{
  const checked=enter(create(flat),17),coast=structuredClone(checked);
  step(checked,{brake:1},h,flat);assert.ok(checked.speed>16.8);
  run(checked,flat,1,{brake:1});run(coast,flat,1);
  assert.ok(checked.speed<coast.speed-2);
  assert.ok(checked.speedCheck>.38&&Math.abs(checked.heading-Math.atan2(checked.velocity.x,-checked.velocity.z))>.6);
  report.speedCheck1sKmh=+(checked.speed*3.6).toFixed(2);
  run(checked,flat,6,{brake:1});assert.equal(checked.speed,0);
}
{
  // A downhill tabletop-like convex roll: first an uphill tangent, then the downslope.
  const capped=z=>Math.max(-8,Math.min(8,z));
  function profile(z){
    const u=capped(z);return .02*u-.0175*u*u+(.02-.035*u)*(z-u);
  }
  const crest=field((x,z)=>profile(z), (x,z)=>[0,.02-.035*capped(z)]);
  function jump(pop){
    const s=create(crest,{x:0,z:42,heading:0});enter(s,26);
    let maxClearance=0,airborne=false,released=false,highest=0;
    for(let i=0;i<720;i++){
      const held=pop&&!released&&s.position.z>8.8;
      if(!held)released=true;
      step(s,{charge:held},h,crest);
      const clearance=s.position.y-crest.getHeight(s.position.x,s.position.z);
      assert.ok(clearance>=-1e-7);
      maxClearance=Math.max(maxClearance,clearance);highest=Math.max(highest,s.position.y);
      if(!s.grounded)airborne=true;
      else if(airborne&&s.landingCount)break;
    }
    return {airborne,time:s.lastAirtime,maxClearance,highest};
  }
  const passive=jump(false),active=jump(true);
  assert.ok(passive.airborne&&passive.maxClearance>.1);
  assert.ok(active.maxClearance>passive.maxClearance+.42&&active.highest>passive.highest+.28);
  report.convexLipClearanceM=[passive.maxClearance,active.maxClearance].map(x=>+x.toFixed(2));
}
{
  function landing(heading,spin,grab=0){
    const s=create(moderate);enter(s,19);s.position.y+=2.6;s.airOriginY=s.position.y;
    s.heading=heading;s.pitch=-radians(14);s.grounded=false;s.airtime=.3;
    let before=0;
    for(let i=0;i<240&&!s.grounded;i++){
      before=s.speed||Math.hypot(s.velocity.x,s.velocity.y,s.velocity.z);
      if(spin!==0)s.spinRate=spin;
      step(s,{spin:spin?Math.sign(spin):0,grab},h,moderate);
    }
    assert.ok(s.grounded&&s.landingCount===1);
    const slideSpeed=s.speed,deposited=s.landingEnergy;
    run(s,moderate,.28,{});
    return {s,slideSpeed,deposited,before};
  }
  const clean=landing(0,0),cross=landing(Math.PI/2,0),rotating=landing(.3,4,1);
  assert.equal(clean.s.lastLanding,'clean');assert.ok(clean.deposited>1);
  assert.equal(cross.s.lastLanding,'crash');assert.equal(rotating.s.lastLanding,'crash');
  assert.ok(cross.slideSpeed<clean.slideSpeed*.55);
  report.touchdownKmh=[clean.slideSpeed,cross.slideSpeed].map(x=>+(x*3.6).toFixed(2));
}
{
  const s=create(flat);run(s,flat,.75,{charge:true});
  step(s,{},h,flat);assert.ok(!s.grounded&&s.velocity.y>4);
  run(s,flat,.24,{spin:1,grab:true});assert.ok(s.grab>.7&&s.spinRate>2);
  const firstVy=s.velocity.y;
  run(s,flat,.18,{charge:true});step(s,{},h,flat);
  assert.ok(s.velocity.y<firstVy-1,'No second pop in mid-air');
  const bounded={...flat,min:-5,max:5};
  const exit=enter(create(bounded),40,Math.PI/2);
  run(exit,bounded,1);assert.ok(exit.position.x<=5&&Math.abs(exit.velocity.x)<.01);
  // Like the live renderer, every display frequency drives the same fixed clock.
  const ordered=[30,60,144].map(fps=>{
    const state=create(moderate);let bank=0,ticks=0;
    for(let frame=0;frame<fps*4;frame++){
      bank+=1/fps;
      while(bank+1e-10>=h){
        const time=ticks*h;
        const controls=time<2?{}:time<3?{fore:1,steer:.6}:{fore:-1};
        step(state,controls,h,moderate);bank-=h;ticks++;
      }
    }
    assert.equal(ticks,480);
    return [state.position.x,state.position.y,state.position.z,state.speed];
  });
  for(const values of ordered.slice(1))values.forEach((v,i)=>assert.ok(Math.abs(v-ordered[0][i])<1e-8));
}

// Integration fixtures use the shipped 2 km terrain and actual contact points.
require('../terrain.js');
const mountain=globalThis.ValleyTerrain;
function courseJump(spawn,inputs){
  const s=create(mountain,spawn);
  let takeoffs=0,touchdowns=0,settleTime=0,clearance=0,launchSpeed=0;
  for(let ticks=0;ticks<3600;ticks++){
    const was=s.grounded;
    step(s,inputs(s,takeoffs),h,mountain);
    const gap=s.position.y-mountain.getHeight(s.position.x,s.position.z);
    assert.ok(gap>=-1e-7,'Swept contact must stay above the terrain');
    if(was&&!s.grounded){takeoffs++;launchSpeed=s.speed*3.6}
    if(!was&&s.grounded)touchdowns++;
    clearance=Math.max(clearance,gap);
    if(touchdowns&&s.grounded){settleTime+=h;if(settleTime>.7)break}
  }
  assert.equal(takeoffs,1);assert.equal(touchdowns,1);assert.ok(settleTime>.7);
  return {time:+s.lastAirtime.toFixed(2),clearance:+clearance.toFixed(2),launchKmh:+launchSpeed.toFixed(1),landing:s.lastLanding};
}
{
  const lip=mountain.lips[0];
  const coast=courseJump(mountain.spawn,()=>({}));
  const pop=courseJump(mountain.spawn,s=>({charge:s.position.z<lip.z+44&&s.position.z>lip.z+3}));
  assert.equal(coast.landing,'clean');assert.equal(pop.landing,'clean');
  assert.ok(coast.time>.5&&pop.time>coast.time+.65&&pop.clearance>coast.clearance+.7);
  report.firstTabletop={coast,pop};
  report.otherNaturalLips=mountain.lips.slice(1).map(lip=>{
    // Start from rest 105 m above each feature, aim on the approach, coast across the lip.
    const runup=105;
    const spawn={x:lip.x-Math.sin(lip.heading)*runup,z:lip.z+Math.cos(lip.heading)*runup,heading:lip.heading};
    const result=courseJump(spawn,(s,takeoffs)=>{
      if(takeoffs||s.position.z<=lip.z+24)return {};
      const direction=Math.atan2(lip.x-s.position.x,s.position.z-lip.z);
      const delta=direction-s.heading;
      return {steer:Math.max(-1,Math.min(1,.8*Math.atan2(Math.sin(delta),Math.cos(delta))))};
    });
    assert.equal(result.landing,'clean');assert.ok(result.time>.6&&result.clearance>.3);
    return result;
  });
  const bowl=create(mountain,mountain.cirqueSpawn);
  let peak=0;
  for(let i=0;i<14/h;i++){
    step(bowl,{},h,mountain);
    assert.equal(mountain.getSurfaceType(bowl.position.x,bowl.position.z),'powder');
    peak=Math.max(peak,bowl.speed*3.6);
  }
  assert.ok(peak>100);report.powderBowl14sKmh=+peak.toFixed(2);
}
console.log('Physics fixtures passed.',JSON.stringify(report));
