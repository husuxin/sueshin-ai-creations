(() => {
  'use strict';
  const canvas=document.getElementById('slope'),terrain=ValleyTerrain,physics=ValleyPhysics;
  const query=new URLSearchParams(location.search),presets=['sunset','overcast','aurora'];
  const drop=query.get('drop')==='cirque'?terrain.cirqueSpawn:terrain.spawn;
  let state=physics.create(terrain,drop),view;
  const keys=new Set(),pointers=new Map(),values=['speed','slope-angle','air-time'].map(id=>document.getElementById(id));
  const input={steer:0,fore:0,spin:0,brake:0,charge:false,grab:false};
  const previous={x:0,y:0,z:0,heading:0},drawPoint={x:0,y:0,z:0},display={};
  let last=0,debt=0,hudClock=0,landingHold=0,frameCount=0,slowFrames=0,windowTime=0,scale=1,cleanWindows=0;
  function capture(){
    const p=state.position;
    previous.x=p.x;previous.y=p.y;previous.z=p.z;previous.heading=state.heading;
  }
  function reset(){
    if(!view)return;
    state=physics.create(terrain,drop);clear();capture();view.reset();last=debt=hudClock=landingHold=0;
    paintNumbers();
  }
  function paintNumbers(){
    const readings=[String(Math.round(state.speed*3.6)),String(Math.round(state.slope)),(state.grounded?(landingHold>0?state.lastAirtime:0):state.airtime).toFixed(1)];
    readings.forEach((value,i)=>{if(values[i].textContent!==value)values[i].textContent=value});
  }
  function clear(){keys.clear();pointers.clear();state.held=false;state.charge=0;}
  const bound=new Set(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyA','KeyD','KeyW','KeyS','KeyX','ShiftLeft','ShiftRight','Space','KeyR']);
  addEventListener('keydown',e=>{
    if(view&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&/^Digit[1-3]$/.test(e.code)){
      e.preventDefault();
      if(!e.repeat){
        const preset=presets[Number(e.code.slice(-1))-1];view.setPreset(preset);
        const url=new URL(location.href);url.searchParams.set('sky',preset);
        if(location.protocol!=='file:')history.replaceState(history.state,'',url);
      }
      return;
    }
    if(e.metaKey||e.ctrlKey||e.altKey||!bound.has(e.code))return;
    e.preventDefault();
    if(e.code==='KeyR'){if(!e.repeat)reset();return;}
    keys.add(e.code);
  });
  addEventListener('keyup',e=>{if(bound.has(e.code)){e.preventDefault();keys.delete(e.code)}});
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  canvas.addEventListener('pointerdown',e=>{
    if(e.pointerType==='mouse')return;
    const rect=canvas.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
    const role=x<rect.width*.54?'steer':y>rect.height*.70?'brake':state.grounded?'pop':'grab';
    pointers.set(e.pointerId,{role,x:e.clientX,y:e.clientY,dx:0,dy:0});canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    const p=pointers.get(e.pointerId);if(!p)return;
    p.dx=e.clientX-p.x;p.dy=e.clientY-p.y;
  });
  canvas.addEventListener('pointerup',e=>pointers.delete(e.pointerId));
  function cancelPointer(e){
    const p=pointers.get(e.pointerId);pointers.delete(e.pointerId);
    if(p?.role==='pop'){state.held=false;state.charge=0}
  }
  canvas.addEventListener('pointercancel',cancelPointer);canvas.addEventListener('lostpointercapture',cancelPointer);
  let tapAt=-1000;
  document.getElementById('speed-read').addEventListener('click',e=>{
    if(e.detail===0||performance.now()-tapAt<370){reset();tapAt=-1000}else tapAt=performance.now();
  });
  window.addEventListener('blur',()=>{clear();last=debt=0});
  document.addEventListener('visibilitychange',()=>{clear();last=debt=0});
  function readInput(){
    const pressed=(a,b)=>Number(keys.has(a)||keys.has(b));
    let turn=pressed('ArrowRight','KeyD')-pressed('ArrowLeft','KeyA'),weight=pressed('ArrowUp','KeyW')-pressed('ArrowDown','KeyS');
    input.brake=pressed('ShiftLeft','ShiftRight');input.charge=keys.has('Space');input.grab=keys.has('KeyX');
    const range=Math.max(42,Math.min(84,canvas.clientWidth*.105));
    for(const p of pointers.values()){
      if(p.role==='steer'){turn+=p.dx/range;weight-=p.dy/range;}
      else if(p.role==='pop')input.charge=true;
      else if(p.role==='grab')input.grab=true;
      else input.brake=1;
    }
    input.spin=input.steer=Math.max(-1,Math.min(1,turn));input.fore=Math.max(-1,Math.min(1,weight));
  }
  function adjustResolution(elapsed){
    if(elapsed<=0)return;
    frameCount++;windowTime+=elapsed;if(elapsed>1/45)slowFrames++;
    if(windowTime<1.6)return;
    const ratio=slowFrames/frameCount;
    if(frameCount>4&&ratio>.28){scale=Math.max(.58,scale*.88);cleanWindows=0;}
    else if(ratio<.04&&windowTime/frameCount<.018){if(++cleanWindows>=4){scale=Math.min(1,scale+.055);cleanWindows=0}}
    else cleanWindows=0;
    view.setScale(scale);frameCount=slowFrames=windowTime=0;
  }
  function frame(now){
    if(document.hidden){last=debt=0;requestAnimationFrame(frame);return}
    const elapsed=last?Math.max(0,(now-last)/1000):0;last=now;
    const dt=Math.min(elapsed,.15);
    readInput();debt+=dt;
    while(debt+1e-10>=physics.fixedStep){
      capture();const count=state.landingCount;
      physics.step(state,input,physics.fixedStep,terrain);
      if(count!==state.landingCount)landingHold=2;
      debt-=physics.fixedStep;
    }
    const alpha=Math.max(0,Math.min(1,debt/physics.fixedStep)),p=state.position;
    drawPoint.x=previous.x+(p.x-previous.x)*alpha;
    drawPoint.y=previous.y+(p.y-previous.y)*alpha;
    drawPoint.z=previous.z+(p.z-previous.z)*alpha;
    if(state.grounded)drawPoint.y=terrain.getHeight(drawPoint.x,drawPoint.z);
    Object.assign(display,state);display.position=drawPoint;
    const dh=state.heading-previous.heading;display.heading=previous.heading+Math.atan2(Math.sin(dh),Math.cos(dh))*alpha;
    view.draw(display,dt);
    landingHold=Math.max(0,landingHold-dt);hudClock+=dt;if(hudClock>=.055){paintNumbers();hudClock=0}
    adjustResolution(elapsed);
    requestAnimationFrame(frame);
  }
  try{view=ValleyView.create(canvas,terrain);view.setPreset(presets.includes(query.get('sky'))?query.get('sky'):'sunset');
    capture();paintNumbers();new ResizeObserver(()=>view.resize()).observe(canvas);requestAnimationFrame(frame);}
  catch(e){
    document.querySelector('.hud').hidden=true;
    const error=document.getElementById('error');error.hidden=false;error.textContent='雪谷未能开始绘制。请在支持 WebGL 的浏览器中打开，并启用硬件加速。';
    console.error(e);
  }
})();
