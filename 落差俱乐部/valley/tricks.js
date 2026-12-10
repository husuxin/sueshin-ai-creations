// Rider-local angular motion. Air tricks never add impulses to the ballistic trajectory.
(() => {
  'use strict';
  const tau=Math.PI*2, clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
  const damp=(a,b,rate,dt)=>a+(b-a)*(-Math.expm1(-rate*dt));
  const names=['','Indy','Nose Grab','Tail Grab','Mute','Method','Whip 甩尾','Barspin','Superman','Toboggan',
    'Kickflip 翻板','360 Flip','Pop Shuvit','Heelflip','Melon'];
  const controls={ski:[1,2,3,4,5],bike:[6,7,8,9,6],skate:[10,11,12,13,10],snowboard:[1,2,3,14,5]};
  const values=[0,76,105,105,120,145,108,165,190,162,165,230,135,173,125];
  function init(s){
    Object.assign(s,{airFlip:0,airAxis:0,airFlipRate:0,airTrick:false,trickId:0,trickPose:0,barSpin:0,boardYaw:0,
      switchStance:false,switchTakeoff:false,lastSwitchTakeoff:false,trickKind:'',trickSerial:0,trickName:'',trickPoints:0,
      lastFlipTurns:0,lastGrabId:0,
      manual:0,manualBalance:0,manualTime:0,manualActive:false,manualWindow:0});
    s._style={groundFore:0,lockFore:0,yaw:0,peakAxis:0,peakPose:0,pressAge:0,held:false,spinTime:-1,bank:0,
      manualHeld:false,manualArmed:false,clock:0};
    return s;
  }
  function award(s,name,points,kind){
    s.trickName=name;s.trickKind=kind;s.trickPoints=Math.max(1,Math.round(points));s.trickSerial++;
  }
  function start(s){
    const f=s._style;
    Object.assign(f,{lockFore:f.groundFore,previousSteer:0,chordSide:0,yaw:0,peakAxis:0,peakPose:0,pressAge:0,held:false,spinTime:-1,bank:0});
    s.airTrick=true;s.airFlip=s.airFlipRate=s.airAxis=s.trickPose=s.trickId=s.barSpin=s.boardYaw=0;
    s.switchTakeoff=!!s.switchStance;
  }
  function roll(s,input,dt){
    if(!s.airTrick)start(s);
    const f=s._style,gear=s.gear||'ski',fore=clamp(input.fore||0,-1,1),steer=clamp(input.steer||0,-1,1),held=!!input.grab;
    if(Math.sign(fore)!==f.lockFore||Math.abs(fore)<.27)f.lockFore=0;
    const pitch=f.lockFore?0:fore,command=held?0:pitch;
    // Hold through a revolution or release close to vertical. The assist can
    // only catch the last 40 degrees: an inverted rider cannot self-right instantly.
    const error=wrap(s.airFlip),active=Math.abs(command)>.28;
    if(active){
      s.airFlipRate=damp(s.airFlipRate,command*(gear==='bike'?5.65:6.25),5.8,dt);
      if(Math.abs(steer)>.28){
        s.airAxis=damp(s.airAxis,.67*steer,5.5,dt);
        f.peakAxis=Math.max(f.peakAxis,Math.abs(s.airAxis));
      }
    }else if(Math.abs(error)<.70){
      s.airFlipRate=damp(s.airFlipRate,-error*6.4,12,dt);
    }else{
      s.airFlipRate*=Math.exp(-1.24*dt);
    }
    s.airFlip+=s.airFlipRate*dt;
    if(held&&!f.held){f.chordSide=0;f.pressAge=0;f.peakPose=0;f.bank=0;f.spinTime=0;}
    const side=Math.abs(steer)>.31?Math.sign(steer):0,along=Math.abs(fore)>.31?Math.sign(fore):0;
    const combo=along>0?1:along<0?2:side<0?3:side>0?4:0;
    // Read a short chord window so pressing X a frame before the direction still works.
    if(held&&(!f.held||f.pressAge<.115)){
      s.trickId=controls[gear][combo];
      if(side&&Math.abs(f.previousSteer)<.31)f.chordSide=side;
    }
    if(!held||side!==f.chordSide)f.chordSide=0;
    f.previousSteer=steer;
    if(held)f.pressAge+=dt;
    s.trickPose=damp(s.trickPose,held?1:0,held?9:12,dt);
    f.peakPose=Math.max(f.peakPose,s.trickPose);
    if(f.spinTime>=0)f.spinTime+=dt;
    const spin=Math.min(1,Math.max(0,f.spinTime)/(s.trickId===11?.57:.44));
    const phase=spin*spin*(3-2*spin);
    s.barSpin=s.trickId===7?tau*phase:0;
    s.boardYaw=s.trickId===11?tau*phase:s.trickId===12?Math.PI*phase:0;
    if(gear==='skate'){
      s.boardRoll=(s.trickId===10||s.trickId===11?1:s.trickId===13?-1:0)*tau*phase;
    }
    if(s.trickId&&(gear==='ski'||gear==='snowboard'||(gear==='bike'&&s.trickId!==7)?f.peakPose>.55:spin>=1))f.bank=s.trickId;
    f.held=held;
  }
  function status(s){
    return s.airTrick?Math.abs(wrap(s.airFlip)):0;
  }
  function unfinished(s){
    const f=s._style;
    return status(s)>.86||(Math.abs(s.airFlip)>.45&&Math.abs(s.airFlipRate)>3.9)||
      ((s.gear==='skate'||s.trickId===7)&&f.spinTime>=0&&f.bank===0);
  }
  function finish(s,quality,seconds){
    const f=s._style;
    s.lastSwitchTakeoff=s.switchTakeoff;
    s.lastFlipTurns=0;s.lastGrabId=0;
    if(quality==='clean'&&seconds>.14){
      const turns=Math.round(Math.abs(s.airFlip)/tau),rotation=turns>0?(f.peakAxis>.24?(s.airFlip>0?'Cork':'Rodeo'):(s.airFlip>0?'Frontflip':'Backflip')):'';
      s.lastFlipTurns=turns;
      if(((s.gear||'ski')==='ski'||s.gear==='snowboard')&&(f.bank>=1&&f.bank<=5||f.bank===14))s.lastGrabId=f.bank;
      const labels=[];let points=0;
      if(rotation){labels.push((turns>1?turns+' × ':'')+rotation);points+=turns*(f.peakAxis>.24?290:225)}
      if(f.bank){labels.push(names[f.bank]);points+=values[f.bank]+seconds*45}
      if(s.switchTakeoff&&labels.length)labels.unshift('Switch');
      if(labels.length)award(s,labels.join(' + '),points,'air');
    }
    s.airTrick=false;s.airFlip=s.airAxis=s.airFlipRate=s.trickPose=s.trickId=s.barSpin=s.boardYaw=0;
    if(s.gear==='skate')s.boardRoll=0;
    s.manualWindow=quality==='clean'?.36:0;
  }
  function manual(s,input,dt){
    const f=s._style,back=(input.fore||0)<-.42,bike=s.gear==='bike';
    const arrived=s.grounded&&!s.grinding&&s.manualWindow>0;
    f.clock+=dt;
    // A tap buffered just before touchdown counts, a held S for an entire
    // backflip does not automatically latch a skateboard manual.
    if(back&&!f.manualHeld)f.manualArmed=.22;else f.manualArmed=Math.max(0,(f.manualArmed||0)-dt);
    if(arrived&&!s.manualActive&&s.speed>1.8&&s.stumble<.24&&(bike?back:f.manualArmed>0)){
      s.manualActive=true;s.manualTime=s.manualBalance=s.manualWindow=0;f.manualArmed=0;
    }
    if(s.manualActive){
      s.manualTime+=dt;
      const steering=clamp(input.steer||0,-1,1);
      s.manualBalance+=dt*(.22+.29*Math.sin(s.manualTime*2.4)+s.manualBalance*.66+steering*1.38);
      const valid=s.grounded&&!s.grinding&&s.speed>1.3&&s.stumble<.32;
      if(!valid||(bike&&!back)||input.brake||s.manualTime>(bike?4.4:5.1)||Math.abs(s.manualBalance)>=1){
        const popped=!s.grounded&&!s.grinding&&s.airTrick&&s.stumble<.32;
        const safe=(valid||popped)&&!input.brake&&Math.abs(s.manualBalance)<1;
        if(s.manualTime>.45&&safe)award(s,'Manual',s.manualTime*(bike?23:34),'manual');
        s.manualActive=false;
      }
    }
    s.manual=damp(s.manual,s.manualActive?1:0,s.manualActive?10:15,dt);
    if(!s.manualActive)s.manualBalance=damp(s.manualBalance,0,12,dt);
    s.manualWindow=Math.max(0,s.manualWindow-dt);f.manualHeld=back;
  }
  function orient(root,s,axis){
    if(!s.airFlip||s.grounded||s.grinding)return;
    const tilt=s.airAxis||0,height=s.gear==='bike'?.88:.79;
    axis.set(Math.cos(tilt),0,Math.sin(tilt));
    root.translateY(height);root.rotateOnAxis(axis,-s.airFlip);root.translateY(-height);
  }
  globalThis.ValleyTricks={init,start,roll,finish,status,unfinished,manual,orient,award,names};
})();
