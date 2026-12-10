(() => {
  'use strict';
  const canvas=document.getElementById('slope'),terrain=ValleyTerrain,physics=ValleyPhysics;
  const query=new URLSearchParams(location.search),presets=['sunset','overcast','aurora'];
  const game=ValleyChallenges.create(terrain),audio=ValleyAudio.create(),sports=ValleySports.create(terrain,physics);
  const gears=['ski','bike','skate'],requestedGear=query.get('gear'),route=game.routes.find(r=>r.id===query.get('route'));
  const firstGear=gears.includes(requestedGear)?requestedGear:route?.spawn.gear||'ski';
  const sites={ridge:terrain.spawn,cirque:terrain.cirqueSpawn,trail:terrain.park.bikeSpawn,plaza:terrain.park.skateSpawn};
  const sportStart=firstGear==='bike'?sites.trail:firstGear==='skate'?sites.plaza:sites.ridge;
  const startKey=query.get('drop');
  let drop=route?.spawn||(Object.hasOwn(sites,startKey)?sites[startKey]:sportStart);
  let state=sports.create(drop,firstGear),view,atlas,hud,wheel,hasGesture=false;
  let sky=presets.includes(query.get('sky'))?query.get('sky'):'sunset';
  const moments=ValleyPresentation.create(),mouseLook={id:null,x:0,y:0,dx:0,dy:0};
  const vignette=document.getElementById('swap-vignette');let lastPulse=0;
  const keys=new Set(),pointers=new Map();
  const input={steer:0,fore:0,spin:0,brake:0,charge:false,grab:false};
  const previous={x:0,y:0,z:0,heading:0},drawPoint={x:0,y:0,z:0},display={};
  let last=0,debt=0,frameCount=0,slowFrames=0,windowTime=0,scale=1,cleanWindows=0;
  function capture(){
    const p=state.position;
    previous.x=p.x;previous.y=p.y;previous.z=p.z;previous.heading=state.heading;
  }
  function closeMap(){
    atlas.hide();document.getElementById('hud').hidden=false;document.getElementById('speed-lines').hidden=false;
    clear();last=debt=0;hud.wake();audio.resume();canvas.focus({preventScroll:true});
  }
  function reset(spawn){
    if(!view)return;
    if(spawn?.x!==undefined)drop=spawn;
    if(atlas.isOpen)closeMap();
    state=sports.create(drop,spawn?.gear||state.gear);wheel.hide();wheel.sync(state.gear);moments.reset();
    clear();capture();game.reset(state);view.reset();audio.reset();hud.reset(state);
    last=debt=0;
  }
  function toggleMap(){
    if(!view)return;
    if(atlas.isOpen)closeMap();
    else{
      wheel.hide();clear();last=debt=0;audio.suspend();atlas.show(state);
      document.getElementById('hud').hidden=true;document.getElementById('speed-lines').hidden=true;
      view.drawMap(atlas);
    }
  }
  function unlock(){
    if(!hasGesture&&!audio.muted&&!atlas?.isOpen){audio.unlock();hasGesture=audio.unlocked;hud.sound(true,hasGesture)}
  }
  function sound(){
    if(!hasGesture&&!audio.muted){unlock();return}
    audio.setMuted(!audio.muted);if(!audio.muted){audio.unlock();hasGesture=audio.unlocked}
    hud.wake();hud.sound(!audio.muted,hasGesture);
  }
  function camera(){if(view)hud.cameraLabel(view.cycleCamera())}
  function weather(id,updateUrl=true){
    sky=id;view.setPreset(id);
    for(const button of document.querySelectorAll('[data-sky]'))button.setAttribute('aria-pressed',String(button.dataset.sky===sky));
    if(updateUrl&&location.protocol!=='file:'){const url=new URL(location.href);url.searchParams.set('sky',id);history.replaceState(history.state,'',url)}
  }
  function equip(id){
    if(id===state.gear)return;
    sports.equip(state,id);moments.switchGear();view.switchGear(state);hud.wake();
  }
  function clear(){
    keys.clear();pointers.clear();state.held=false;state.charge=0;
    if(mouseLook.id!==null&&canvas.hasPointerCapture(mouseLook.id))canvas.releasePointerCapture(mouseLook.id);
    mouseLook.id=null;mouseLook.dx=mouseLook.dy=0;
  }
  const bound=new Set(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyA','KeyD','KeyW','KeyS','KeyX','ShiftLeft','ShiftRight','Space','KeyR']);
  const lookKeys=new Set(['KeyI','KeyJ','KeyK','KeyL']);
  addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||!view)return;
    if(atlas.isOpen&&e.key==='Tab'){
      const nodes=[...document.querySelectorAll('#atlas button:not([hidden]),#map-plate')].filter(el=>el.getClientRects().length);
      const first=nodes[0],end=nodes[nodes.length-1];
      if(e.shiftKey&&document.activeElement===first){e.preventDefault();end.focus()}
      else if(!e.shiftKey&&document.activeElement===end){e.preventDefault();first.focus()}
      return;
    }
    if(e.code==='KeyM'||(e.code==='Escape'&&atlas.isOpen)){
      e.preventDefault();if(!e.repeat){toggleMap();if(!atlas.isOpen)unlock()}return;
    }
    if(atlas.isOpen)return;
    if(lookKeys.has(e.code)){e.preventDefault();keys.add(e.code);return}
    if(e.code==='KeyE'){e.preventDefault();if(!e.repeat){unlock();wheel.toggle()}return}
    if(e.code==='Escape'&&wheel.visible){e.preventDefault();wheel.hide();return}
    if(e.code==='KeyN'){e.preventDefault();if(!e.repeat)sound();return}
    if(e.code==='Tab'||(e.code==='Space'||e.code==='Enter')&&e.target.closest?.('button'))return;
    unlock();
    if(e.code==='KeyV'){e.preventDefault();if(!e.repeat)camera();return}
    if(e.code==='KeyT'){e.preventDefault();if(!e.repeat)weather(presets[(presets.indexOf(sky)+1)%3]);return}
    if(e.code==='Escape'){if(game.info.active){e.preventDefault();game.cancel()}return}
    if(/^Digit[1-3]$/.test(e.code)){
      e.preventDefault();
      if(!e.repeat){
        const slot=Number(e.code.slice(-1))-1;
        if(e.shiftKey)weather(presets[slot]);else wheel.select(gears[slot]);
      }
      return;
    }
    if(!bound.has(e.code))return;
    e.preventDefault();
    if(e.code==='KeyR'){if(!e.repeat)reset();return;}
    if(!e.repeat)moments.dismiss();
    keys.add(e.code);
  });
  addEventListener('keyup',e=>{if(bound.has(e.code)||lookKeys.has(e.code)){e.preventDefault();keys.delete(e.code)}});
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  canvas.addEventListener('pointerdown',e=>{
    if(!view||atlas.isOpen)return;unlock();
    if(e.pointerType==='mouse'){
      if(e.button===2){
        e.preventDefault();mouseLook.id=e.pointerId;mouseLook.x=e.clientX;mouseLook.y=e.clientY;
        canvas.setPointerCapture(e.pointerId);
      }
      return;
    }
    moments.dismiss();
    const rect=canvas.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
    const role=x<rect.width*.54?'steer':y>rect.height*.70?'brake':state.grounded?'pop':'grab';
    pointers.set(e.pointerId,{role,x:e.clientX,y:e.clientY,dx:0,dy:0});canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    if(e.pointerId===mouseLook.id){
      if(!(e.buttons&2)){mouseLook.id=null;return}
      mouseLook.dx+=e.clientX-mouseLook.x;mouseLook.dy+=e.clientY-mouseLook.y;
      mouseLook.x=e.clientX;mouseLook.y=e.clientY;return;
    }
    const p=pointers.get(e.pointerId);if(!p)return;
    p.dx=e.clientX-p.x;p.dy=e.clientY-p.y;
  });
  canvas.addEventListener('pointerup',e=>{
    if(e.pointerId===mouseLook.id)mouseLook.id=null;
    pointers.delete(e.pointerId);
  });
  function cancelPointer(e){
    if(e.pointerId===mouseLook.id)mouseLook.id=null;
    const p=pointers.get(e.pointerId);pointers.delete(e.pointerId);
    if(p?.role==='pop'){state.held=false;state.charge=0}
  }
  canvas.addEventListener('pointercancel',cancelPointer);canvas.addEventListener('lostpointercapture',cancelPointer);
  window.addEventListener('blur',()=>{clear();audio.suspend();last=debt=0});
  window.addEventListener('focus',()=>{if(!atlas?.isOpen&&!document.hidden)audio.resume()});
  document.addEventListener('visibilitychange',()=>{clear();last=debt=0;if(document.hidden)audio.suspend();else if(!atlas?.isOpen)audio.resume()});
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
    if(atlas.isOpen){view.drawMap(atlas);last=debt=0;requestAnimationFrame(frame);return}
    const elapsed=last?Math.max(0,(now-last)/1000):0;last=now;
    const wallDt=Math.min(elapsed,.15),dt=Math.min(.15,moments.advance(elapsed));
    readInput();debt+=dt;
    while(debt+1e-10>=physics.fixedStep){
      capture();
      const landings=state.landingCount,speed=state.speed,lastTap=state.railHitCount,result=game.info.result;
      sports.step(state,input,physics.fixedStep);
      game.step(state,physics.fixedStep);
      debt-=physics.fixedStep;
      if(game.info.result&&game.info.result!==result)moments.complete(game.info.result);
      if(state.railHitCount!==lastTap){
        moments.railStrike(state.railHitPower);view.railTap(state,state.railHitPower);audio.railTap(state.railHitPower);
      }
      if(state.landingCount!==landings&&state.lastLanding==='crash'){
        view.crash(state,moments.impact(state,speed));debt=0;capture();break;
      }
    }
    const alpha=Math.max(0,Math.min(1,debt/physics.fixedStep)),p=state.position;
    drawPoint.x=previous.x+(p.x-previous.x)*alpha;
    drawPoint.y=previous.y+(p.y-previous.y)*alpha;
    drawPoint.z=previous.z+(p.z-previous.z)*alpha;
    if(state.grounded&&!state.grinding)drawPoint.y=sports.getContactHeight(drawPoint.x,drawPoint.z,state.gear,state);
    Object.assign(display,state);display.position=drawPoint;
    const dh=state.heading-previous.heading;display.heading=previous.heading+Math.atan2(Math.sin(dh),Math.cos(dh))*alpha;
    display.pushHeld=input.fore>.05;display.brakeHeld=input.brake>.05;
    const pulse=moments.sample(display);
    if(pulse!==lastPulse){vignette.style.opacity=(pulse*.46).toFixed(3);lastPulse=pulse}
    const horizontal=Number(keys.has('KeyL'))-Number(keys.has('KeyJ'));
    const vertical=Number(keys.has('KeyI'))-Number(keys.has('KeyK'));
    const lookHeld=mouseLook.id!==null||keys.has('KeyL')||keys.has('KeyJ')||keys.has('KeyI')||keys.has('KeyK');
    view.look(horizontal,vertical,mouseLook.dx,mouseLook.dy,lookHeld,wallDt);
    mouseLook.dx=mouseLook.dy=0;
    view.draw(display,dt,pulse);
    audio.update(display,dt);hud.update(display,game.info,view.cameraInfo,wallDt);
    adjustResolution(elapsed);
    requestAnimationFrame(frame);
  }
  try{view=ValleyView.create(canvas,terrain);view.setGame(game);game.reset(state);
    atlas=ValleyMap.create(THREE,terrain,game,reset);
    wheel=ValleyGearWheel.create(equip);wheel.sync(state.gear);
    hud=ValleyHUD.create({map:toggleMap,camera:()=>{unlock();camera()},sound,reset:()=>reset()});
    if(query.get('cam'))view.setCamera(query.get('cam'));hud.reset(state);hud.sound(!audio.muted,false);
    for(const button of document.querySelectorAll('[data-sky]'))button.onclick=()=>weather(button.dataset.sky);
    weather(sky,false);
    capture();new ResizeObserver(()=>{view.resize();atlas.markDirty()}).observe(canvas);requestAnimationFrame(frame);}
  catch(e){
    document.querySelector('.hud').hidden=true;
    const error=document.getElementById('error');error.hidden=false;error.textContent='雪谷未能开始绘制。请在支持 WebGL 的浏览器中打开，并启用硬件加速。';
    console.error(e);
  }
})();
