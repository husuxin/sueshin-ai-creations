(() => {
  'use strict';
  const canvas=document.getElementById('slope'),terrain=ValleyTerrain,physics=ValleyPhysics;
  const query=new URLSearchParams(location.search),times=['noon','sunset','alpenglow','aurora'],weathers=['clear','flurries','storm','inversion'];
  const presets={sunset:['sunset','inversion'],overcast:['noon','storm'],aurora:['aurora','inversion']};
  const game=ValleyChallenges.create(terrain),audio=ValleyAudio.create(),sports=ValleySports.create(terrain,physics);
  const school=ValleySchool.create(terrain);
  let club,touch,replay;
  const gears=['ski','bike','skate','snowboard','wingsuit'],requestedGear=query.get('gear'),route=game.routes.find(r=>r.id===query.get('route'));
  const firstGear=gears.includes(requestedGear)?requestedGear:route?.spawn.gear||'ski';
  const crown=terrain.peaks[0],pipe=terrain.park.halfpipe;
  const sites={ridge:terrain.spawn,cirque:terrain.cirqueSpawn,trail:terrain.park.forestSpawn,plaza:terrain.park.skateSpawn,
    snowpark:{x:terrain.park.snowRails[0].points[0].x,z:terrain.park.snowRails[0].points[0].z+49,heading:0},
    eastplaza:{x:168,z:-727,heading:0},halfpipe:{x:pipe.x,z:pipe.z+pipe.length*.45,heading:0}};
  sites.snowrails=sites.snowpark;
  for(const site of [...terrain.peaks,...ValleyCableway.stations(terrain)])sites[site.id]=site;
  const sportStart=firstGear==='bike'?sites.trail:firstGear==='skate'?sites.plaza:firstGear==='wingsuit'?terrain.peaks[1]:crown;
  const startKey=query.get('drop');
  let drop=route?.spawn||(Object.hasOwn(sites,startKey)?sites[startKey]:sportStart);
  let state=sports.create(drop,firstGear),view,atlas,hud,wheel,lodge,closet,fitting,hasGesture=false;
  const summit={x:crown.x+4,z:crown.z+15,heading:-2.09},preview=sports.create(summit,firstGear);
  // The flat shoulder immediately above the lodge keeps the boots on real snow
  // and leaves both summits on the skyline behind the fitting portrait.
  const fittingRider=sports.create({x:crown.x+5,z:crown.z+84,heading:2.93},firstGear);
  let fittingGear=firstGear,photo,ready=false,photoCycle=false;
  let atHome=query.get('play')!=='1',hasRun=!atHome,initialDrop=true;
  const modes=['free','park','speed','timber','street','flight'];
  let mode=modes.includes(route?.id)?route.id:firstGear==='bike'?'timber':firstGear==='skate'?'street':firstGear==='wingsuit'?'flight':'free';
  let saved={};try{saved=JSON.parse(localStorage.getItem('sueshin.valley.conditions')||'{}')||{}}catch{}
  const legacy=Object.hasOwn(presets,query.get('sky'))?presets[query.get('sky')]:null;
  let timeOfDay=query.get('time')||legacy?.[0]||saved.time,weatherType=query.get('weather')||legacy?.[1]||saved.weather;
  let dynamic=query.has('cycle')?query.get('cycle')==='1':!legacy&&!query.has('time')&&saved.dynamic===true;
  if(!times.includes(timeOfDay))timeOfDay='noon';if(!weathers.includes(weatherType))weatherType='clear';
  const moments=ValleyPresentation.create(),mouseLook={id:null,x:0,y:0,dx:0,dy:0};
  const vignette=document.getElementById('swap-vignette');let lastPulse=0;
  const cableButton=document.getElementById('lift-board'),cabinPanel=document.getElementById('cabin-status');
  const cabinProgress=document.getElementById('cabin-progress'),cabinEta=document.getElementById('cabin-eta');
  function exitCabin(spawn){
    if(!spawn)return;
    const sessionScore=game.info.score;
    cabinPanel.hidden=true;showHUD(true);reset({...spawn,gear:state.gear},true);
    game.info.score=sessionScore;audio.resume();
    canvas.focus({preventScroll:true});
  }
  function boardCabin(){
    if(atHome||atlas.isOpen||fitting.isOpen||lodge.guideOpen||!view.cableway.board(state))return;
    game.cancel();school.stop();clear();wheel.hide();audio.suspend();last=debt=0;
    cableButton.hidden=true;showHUD(false);cabinPanel.hidden=false;
    cabinProgress.value=0;cabinEta.textContent='';
    document.getElementById('cabin-origin').textContent=view.cableway.info.station.name;
    canvas.focus({preventScroll:true});
  }
  cableButton.onclick=boardCabin;
  document.getElementById('lift-skip').onclick=()=>exitCabin(view.cableway.skip());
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
  function showHUD(visible){
    document.getElementById('hud').hidden=!visible;document.getElementById('speed-lines').hidden=!visible;
    vignette.hidden=!visible;
  }
  function home(){
    if(atHome)return;
    if(atlas.isOpen)closeMap();
    if(state.gear==='wingsuit')mode='flight';
    else if(state.gear==='bike')mode='timber';
    else if(state.gear==='skate')mode='street';
    else if(!['park','speed'].includes(mode))mode='free';
    clear();audio.suspend();wheel.hide();atHome=true;last=debt=0;
    previewGear(state.gear);lodge.show(mode,state.gear,hasRun);showHUD(false);
  }
  function resumeRide(){
    if(!hasRun||!atHome)return;
    atHome=false;lodge.hide();lodge.equipment(state.gear);wheel.sync(state.gear);showHUD(true);clear();last=debt=0;
    hud.wake();audio.resume();unlock();canvas.focus({preventScroll:true});
  }
  function depart(choice,gear){
    if(!ready||!atHome)return;
    const line=game.routes.find(r=>r.id===(choice==='timber'?'longwood':choice));
    const linked=initialDrop&&choice===mode&&(query.has('drop')||route||requestedGear===gear)&&gear===firstGear;
    const start=linked?drop:choice==='timber'?sites.trail:line?.spawn||(gear==='wingsuit'?terrain.peaks[1]:crown);
    startSession({...start,gear},choice);
  }
  function guide(open){
    clear();debt=last=0;
    if(open)audio.suspend();else if(!atHome&&!atlas.isOpen&&!view.cableway.active){audio.resume();hud.wake()}
  }
  function reset(spawn,returnFromLift=false){
    if(!view)return;
    if(spawn?.x!==undefined)drop={...spawn,gear:spawn.gear||state.gear};
    if(!school.active)delete drop.lesson;
    if(drop.lesson)school.begin(drop.lesson);else school.stop();
    club?.reset();
    if(atlas.isOpen)closeMap();
    state=sports.create(drop,drop.gear||state.gear);wheel.hide();wheel.sync(state.gear);lodge.equipment(state.gear);moments.reset();
    clear();capture();game.reset(state);view.reset(returnFromLift);audio.reset();hud.reset(state);
    last=debt=0;
  }
  function toggleMap(){
    if(!view)return;
    if(atlas.isOpen)closeMap();
    else{
      wheel.hide();clear();last=debt=0;audio.suspend();atlas.show(state,drop);
      document.getElementById('hud').hidden=true;document.getElementById('speed-lines').hidden=true;
      view.drawMap(atlas);
    }
  }
  function startSession(spawn,choice){
    if(!ready)return;
    initialDrop=false;mode=choice;hasRun=true;atHome=false;
    lodge.hide();showHUD(true);reset(spawn);
    audio.resume();unlock();canvas.focus({preventScroll:true});
  }
  function startLesson(gear){
    view.setCamera('chase');
    startSession(school.begin(gear),'free');
  }
  function startRoute(line){
    const choice=line.id==='longwood'?'timber':modes.includes(line.id)?line.id:'free';
    startSession({...line.spawn,gear:line.spawn.gear||'ski'},choice);
  }
  function pause(){
    if(ready&&rideActive())club.pauseRide(state);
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
  function conditions(time,weather,cycle=false,save=true){
    if(!times.includes(time)||!weathers.includes(weather))return;
    timeOfDay=time;weatherType=weather;dynamic=cycle;
    view.setConditions(time,weather,cycle);lodge.settings(time,weather,cycle);
    if(!save)return;
    try{localStorage.setItem('sueshin.valley.conditions',JSON.stringify({time,weather,dynamic:cycle}))}catch{}
    if(location.protocol!=='file:'){
      const url=new URL(location.href);url.searchParams.delete('sky');url.searchParams.set('time',time);url.searchParams.set('weather',weather);
      if(cycle)url.searchParams.set('cycle','1');else url.searchParams.delete('cycle');history.replaceState(history.state,'',url);
    }
  }
  function previewGear(id){if(gears.includes(id)){preview.gear=id;preview.grounded=true;lodge.equipment(id)}}
  function equip(id){
    if(id===state.gear)return;
    sports.equip(state,id);if(state.gear!==id){game.tell('在峰顶、陡崖，或离地至少 3 米时按 5 展翼');return false}
    school.stop();lodge.equipment(id);moments.switchGear();view.switchGear(state);hud.wake();
  }
  function openPhoto(){
    if(!rideActive()||!ready)return;
    wheel.hide();audio.suspend();touch.clear();pointers.clear();mouseLook.id=null;mouseLook.dx=mouseLook.dy=0;
    photoCycle=dynamic;showHUD(false);photo.open(display.position?display:state,timeOfDay,weatherType);last=0;
  }
  function resumePhoto(){
    if(photoCycle&&!dynamic)conditions(timeOfDay,weatherType,true,false);
    if(replay.active)replay.back();else{showHUD(true);hud.wake();audio.resume()}
    last=0;canvas.focus({preventScroll:true});
  }
  function openReplay(){
    if(rideActive()&&!replay.open())game.tell('先滑一小段，再按 Q 回看动作',1.8);
  }
  function openFitting(){
    if(lodge.guideOpen||view.cableway.active)return false;
    fittingGear=atHome?preview.gear:state.gear;
    clear();wheel.hide();audio.suspend();last=debt=0;
    view.openFitting();
    return true;
  }
  function fitAppearance(appearance,category){
    const gear=category==='outfit'?fittingGear:category;
    fittingRider.gear=gear;fittingRider.grounded=true;
    fittingRider.showcase=category;
    view.previewAppearance(appearance,category,gear);
  }
  function closeFitting(){
    view.closeFitting();view.setAppearance(closet.equipped);
    last=debt=0;
    if(atlas.isOpen)atlas.markDirty();
    else if(!atHome){hud.wake();audio.resume()}
  }
  function clear(){
    keys.clear();touch?.clear();pointers.clear();photo?.blur();if(!photo?.active){state.held=false;state.charge=0}
    if(mouseLook.id!==null&&canvas.hasPointerCapture(mouseLook.id))canvas.releasePointerCapture(mouseLook.id);
    mouseLook.id=null;mouseLook.dx=mouseLook.dy=0;
  }
  const bound=new Set(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyA','KeyD','KeyW','KeyS','KeyX','ShiftLeft','ShiftRight','Space','KeyR']);
  const lookKeys=new Set(['KeyI','KeyJ','KeyK','KeyL']);
  addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||!ready||club.key(e))return;
    if(photo?.key(e,true)||replay.key(e))return;
    if(e.code==='KeyQ'&&!e.repeat&&rideActive()){e.preventDefault();openReplay();return}
    if(e.code==='KeyP'&&!e.repeat&&rideActive()){e.preventDefault();openPhoto();return}
    if(fitting?.isOpen){
      if(e.code==='KeyB'&&!e.repeat){e.preventDefault();fitting.hide()}
      return;
    }
    if(e.code==='KeyB'&&!e.repeat&&!lodge.guideOpen&&!view.cableway.active){
      e.preventDefault();fitting.show();return;
    }
    if(e.code==='KeyH'){e.preventDefault();if(!e.repeat)lodge.toggleGuide();return}
    if(lodge.guideOpen){
      if(e.code==='Escape'){e.preventDefault();lodge.closeGuide()}return;
    }
    if(view.cableway.active){
      if(e.code==='KeyF'){e.preventDefault();if(!e.repeat)exitCabin(view.cableway.skip())}
      return;
    }
    if(atHome){
      if(e.target.closest?.('select,input'))return;
      if(/^Digit[1-5]$/.test(e.code)){e.preventDefault();lodge.chooseGear(gears[Number(e.code.slice(-1))-1])}
      else if(e.code==='Enter'&&!e.repeat&&!e.target.closest?.('button')){e.preventDefault();lodge.depart()}
      return;
    }
    if(atlas.isOpen&&e.key==='Tab'){
      const nodes=[...document.querySelectorAll('#atlas button,#atlas select,#atlas input,#map-plate')].filter(el=>el.getClientRects().length);
      const first=nodes[0],end=nodes[nodes.length-1];
      if(e.shiftKey&&document.activeElement===first){e.preventDefault();end.focus()}
      else if(!e.shiftKey&&document.activeElement===end){e.preventDefault();first.focus()}
      return;
    }
    if(e.code==='KeyM'||(e.code==='Escape'&&atlas.isOpen)){
      e.preventDefault();if(!e.repeat){toggleMap();if(!atlas.isOpen)unlock()}return;
    }
    if(atlas.isOpen)return;
    if(e.code==='KeyF'){e.preventDefault();if(!e.repeat)boardCabin();return}
    if(lookKeys.has(e.code)){e.preventDefault();keys.add(e.code);return}
    if(e.code==='KeyE'){e.preventDefault();if(!e.repeat){unlock();wheel.toggle()}return}
    if(e.code==='Escape'&&wheel.visible){e.preventDefault();wheel.hide();return}
    if(e.code==='KeyN'){e.preventDefault();if(!e.repeat)sound();return}
    if(e.code==='Tab'||(e.code==='Space'||e.code==='Enter')&&e.target.closest?.('button'))return;
    unlock();
    if(e.code==='KeyV'){e.preventDefault();if(!e.repeat)camera();return}
    if(e.code==='KeyT'){e.preventDefault();if(!e.repeat)conditions(timeOfDay,weathers[(weathers.indexOf(weatherType)+1)%weathers.length],dynamic);return}
    if(e.code==='Escape'){e.preventDefault();if(!e.repeat)pause();return}
    if(e.code==='Home'){e.preventDefault();if(!e.repeat)home();return}
    if(e.code==='Enter'&&school.feedback?.pass&&!e.repeat){
      e.preventDefault();document.getElementById('lesson-next').click();return;
    }
    if(/^Digit[1-5]$/.test(e.code)){
      e.preventDefault();
      if(!e.repeat){
        const slot=Number(e.code.slice(-1))-1;
        if(e.shiftKey&&slot<3)conditions(...[presets.sunset,presets.overcast,presets.aurora][slot]);else wheel.select(gears[slot]);
      }
      return;
    }
    if(!bound.has(e.code))return;
    e.preventDefault();
    if(e.code==='KeyR'){if(!e.repeat)reset();return;}
    if(!e.repeat)moments.dismiss();
    keys.add(e.code);
  });
  addEventListener('keyup',e=>{photo?.key(e,false);if(bound.has(e.code)||lookKeys.has(e.code)){keys.delete(e.code);if(rideActive()&&!e.target.closest?.('button'))e.preventDefault()}});
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  canvas.addEventListener('pointerdown',e=>{
    if(!view||replay?.active||photo?.active||atHome||fitting?.isOpen||lodge.guideOpen||atlas.isOpen||view.cableway.active)return;unlock();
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
  const rideActive=()=>!replay?.active&&!club?.paused&&!photo?.active&&!atHome&&!atlas?.isOpen&&!lodge?.guideOpen&&!fitting?.isOpen&&!view?.cableway?.active;
  window.addEventListener('focus',()=>{if(rideActive()&&!document.hidden)audio.resume()});
  document.addEventListener('visibilitychange',()=>{clear();last=debt=0;if(document.hidden){pause();audio.suspend();closet?.flush()}else if(rideActive())audio.resume()});
  addEventListener('pagehide',()=>closet?.flush());
  function readInput(){
    const pressed=(a,b)=>Number(keys.has(a)||keys.has(b));
    let turn=pressed('ArrowRight','KeyD')-pressed('ArrowLeft','KeyA'),weight=pressed('ArrowUp','KeyW')-pressed('ArrowDown','KeyS');
    input.brake=pressed('ShiftLeft','ShiftRight');input.charge=keys.has('Space');input.grab=keys.has('KeyX');
    const range=Math.max(42,Math.min(84,canvas.clientWidth*.105));
    for(const p of pointers.values()){
      if(p.role==='steer'){turn+=p.dx/range;weight-=p.dy/range;}
      else if(p.role==='stick'){turn+=p.steer;weight+=p.fore}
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
    if(document.hidden||club.paused){last=debt=0;requestAnimationFrame(frame);return}
    if(photo.active){const dt=last?Math.min(.07,(now-last)/1000):0;last=now;photo.draw(dt);requestAnimationFrame(frame);return}
    if(replay.active){const dt=last?Math.min(.1,(now-last)/1000):0;last=now;replay.draw(dt);requestAnimationFrame(frame);return}
    if(fitting.isOpen){
      const elapsed=last?Math.max(0,(now-last)/1000):0;last=now;debt=0;
      view.draw(fittingRider,Math.min(.12,elapsed),0,true);adjustResolution(elapsed);
      requestAnimationFrame(frame);return;
    }
    if(atlas.isOpen){view.drawMap(atlas);last=debt=0;requestAnimationFrame(frame);return}
    if(atHome||lodge.guideOpen){
      const elapsed=last?Math.max(0,(now-last)/1000):0;last=now;debt=0;
      if(atHome){view.draw(preview,Math.min(.12,elapsed),0,true);adjustResolution(elapsed)}
      requestAnimationFrame(frame);return;
    }
    const elapsed=last?Math.max(0,(now-last)/1000):0;last=now;
    if(view.cableway.active){
      const spawn=view.drawCabin(Math.min(.15,elapsed)),trip=view.cableway.info;
      if(spawn)exitCabin(spawn);
      else{
        cabinProgress.value=trip.progress;
        const title=(trip.waiting?'候车 · ':'上行 · ')+trip.station.name;
        const origin=document.getElementById('cabin-origin');if(origin.textContent!==title)origin.textContent=title;
        const sec=Math.ceil(trip.remaining),eta=Math.floor(sec/60)+'′ '+String(sec%60).padStart(2,'0')+'″';
        if(cabinEta.textContent!==eta)cabinEta.textContent=eta;
      }
      adjustResolution(elapsed);requestAnimationFrame(frame);return;
    }
    const wallDt=Math.min(elapsed,.15),dt=Math.min(.15,moments.advance(elapsed));
    readInput();debt+=dt*school.rate;
    while(debt+1e-10>=physics.fixedStep){
      capture();
      const landings=state.landingCount,speed=state.speed,lastTap=state.railHitCount,result=game.info.result;
      const gear=state.gear;sports.step(state,input,physics.fixedStep);
      if(gear!==state.gear){wheel.sync(state.gear);lodge.equipment(state.gear);view.switchGear(state)}
      const gate=game.info.gate;
      game.step(state,physics.fixedStep,!!school.active);
      club.observe(state,input,physics.fixedStep);
      if(game.info.gate>gate)audio.chime(!!game.info.result);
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
    view.draw(display,dt*school.rate,pulse);
    touch.update(display);club.update(display,input);
    const nearby=view.cableway.near(state);
    cableButton.hidden=!nearby;
    if(nearby&&cableButton.dataset.stop!==nearby.id){cableButton.dataset.stop=nearby.id;cableButton.querySelector('small').textContent=nearby.name}
    audio.update(display,dt);hud.update(display,game.info,view.cameraInfo,wallDt);
    adjustResolution(elapsed);
    requestAnimationFrame(frame);
  }
  async function boot(){try{view=ValleyView.create(canvas,terrain);view.setGame(game);
    closet=ValleyWardrobe.create({game,liveTime:()=>view.climate.liveTime,onUnlock:(item,category)=>fitting?.notify(item,category)});
    view.setAppearance(closet.equipped);game.reset(state);
    const navigation=ValleyNav.create(terrain,game.routes);
    atlas=ValleyMap.create(THREE,terrain,game,reset,navigation);
    wheel=ValleyGearWheel.create(equip);wheel.sync(state.gear);
    hud=ValleyHUD.create({map:toggleMap,camera:()=>{unlock();camera()},sound,reset:()=>reset()},navigation);
    lodge=ValleyLodge.create({routes:game.routes,start:depart,equip:previewGear,conditions,guide,home,resume:resumeRide});
    fitting=ValleyWardrobeUI.create(closet,{open:openFitting,preview:fitAppearance,applied:view.setAppearance,rotate:view.rotateFitting,close:closeFitting});
    const focus=()=>canvas.focus({preventScroll:true});
    function suspend(){
      clear();wheel.hide();audio.suspend();last=debt=0;showHUD(false);
    }
    function resume(){
      last=debt=0;audio.resume();showHUD(true);hud.wake();focus();
    }
    replay=ValleyReplay.create(canvas,view,{suspend,resume,photo(sample,lens){
      photoCycle=dynamic;photo.open(sample,timeOfDay,weatherType,lens);last=0;
    }});
    club=ValleyClub.create(school,game,{
      lesson:startLesson,route:startRoute,home,sound,map:toggleMap,guide:()=>lodge.toggleGuide(),
      retry:()=>reset(),focus,chime:()=>audio.chime(true),
      suspend,resume,replay:openReplay,canReplay:()=>view.film.duration>=.15
    });
    touch=ValleyTouch.create(pointers,{
      active:rideActive,start(){unlock();moments.dismiss()},
      fold(){wheel.select(state.returnGear||'ski')},
      cancelJump(){state.held=false;state.charge=0}
    });
    document.getElementById('pause-ride').onclick=pause;
    if(query.get('cam'))view.setCamera(query.get('cam'));hud.reset(state);hud.sound(!audio.muted,false);
    conditions(timeOfDay,weatherType,dynamic,false);
    photo=ValleyPhoto.create(canvas,view,{resume:resumePhoto,conditions:(t,w)=>conditions(t,w,false,false)});
    document.getElementById('photo-control').onclick=openPhoto;
    sports.setCanopy(ValleyEcology.placements(terrain).canopyDistance);
    drop={...drop,gear:state.gear};previewGear(firstGear);fittingRider.grounded=true;
    if(atHome){lodge.show(mode,firstGear,false);showHUD(false)}else{lodge.hide();showHUD(true);initialDrop=false}
    const launch=document.getElementById('summit-start');launch.disabled=true;launch.querySelector('span').textContent='准备雪场';
    view.draw(preview,0,0,true);sports.prime();audio.prime();await view.warm();
    launch.disabled=false;launch.querySelector('span').textContent='出发';ready=true;
    if(query.get('wardrobe')==='1')fitting.show(document.querySelector(atHome?'#summit-lodge [data-open-wardrobe]':'#wardrobe-control'));
    capture();new ResizeObserver(()=>{view.resize();atlas.markDirty()}).observe(canvas);requestAnimationFrame(frame);}
  catch(e){
    document.getElementById('summit-lodge').hidden=true;document.querySelector('.hud').hidden=true;
    const error=document.getElementById('error');error.hidden=false;error.textContent='雪谷未能开始绘制。请在支持 WebGL 的浏览器中打开，并启用硬件加速。';
    console.error(e);
  }}
  boot();
})();
