// Stabilised alpine camera rigs. All lengths are in metres, angles are in radians.
(() => {
  'use strict';
  const RAD=Math.PI/180;
  const rigs=[
    {id:'chase',name:'动态追尾',fov:58,wide:10,bank:1.4,positionRate:11},
    {id:'goggles',name:'第一人称护目镜',fov:73,wide:9,bank:3.0,positionRate:20},
    {id:'tips',name:'板尖 GoPro',fov:79,wide:8,bank:2.1,positionRate:24},
    {id:'side',name:'远景侧拍',fov:46,wide:6,bank:.55,positionRate:6}
  ];
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const ease=(rate,dt)=>-Math.expm1(-rate*dt);
  const wrap=angle=>Math.atan2(Math.sin(angle),Math.cos(angle));
  function smoothUnit(t){t=clamp(t,0,1);return t*t*(3-2*t)}

  // Exact critically damped response to a linearly moving mount. A constant travel
  // velocity produces no steady offset, while changes of velocity still load the spring.
  function spring(T){
    const previous=new T.Vector3(),velocity=new T.Vector3(),mountVelocity=new T.Vector3();
    const error=new T.Vector3(),change=new T.Vector3(),value=new T.Vector3();
    function reset(wanted){value.copy(wanted);previous.copy(wanted);velocity.set(0,0,0)}
    function step(wanted,dt,rate){
      if(dt<=0)return;
      const decay=Math.exp(-rate*dt);
      mountVelocity.subVectors(wanted,previous).multiplyScalar(1/dt);
      error.subVectors(value,previous);
      change.subVectors(velocity,mountVelocity).addScaledVector(error,rate);
      value.copy(wanted).addScaledVector(error,decay).addScaledVector(change,dt*decay);
      velocity.sub(mountVelocity).addScaledVector(change,-rate*dt).multiplyScalar(decay).add(mountVelocity);
      previous.copy(wanted);
    }
    return {value,step,reset};
  }

  function create(T,terrain,camera){
    const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
    const boom=spring(T),focus=spring(T),wanted=new T.Vector3(),subject=new T.Vector3();
    const forward=new T.Vector3(),right=new T.Vector3(),eye=new T.Vector3(),aim=new T.Vector3();
    const offset=new T.Vector3(),pivot=new T.Vector3(),worldUp=new T.Vector3(0,1,0);
    const info={id:'chase',name:rigs[0].name,speedLines:0,hideRider:false,bank:0};
    let mode=0,ready=false,yaw=0,trackYaw=0,grade=0,speedFactor=0,bank=0,fov=58;
    let age=1,strike=0,landings=0;
    let lookYaw=0,lookPitch=0,yawTarget=0,pitchTarget=0,releaseDelay=0;
    function reset(){
      ready=false;age=1;strike=0;info.speedLines=0;info.bank=0;
      lookYaw=lookPitch=yawTarget=pitchTarget=releaseDelay=0;
    }
    // Wall-clock look input stays responsive even during a landing or equipment change.
    function look(horizontal,vertical,dragX,dragY,held,wallDt){
      const dt=clamp(wallDt,0,.15);
      if(horizontal||vertical||dragX||dragY||held){
        releaseDelay=.6;
        yawTarget=wrap(yawTarget+horizontal*2.15*dt+dragX*.0055);
        pitchTarget=clamp(pitchTarget+vertical*1.18*dt-dragY*.0044,-1.11,1.04);
      }else{
        const returnTime=Math.max(0,dt-releaseDelay);
        releaseDelay=Math.max(0,releaseDelay-dt);
        yawTarget*=Math.exp(-5.5*returnTime);pitchTarget*=Math.exp(-5.5*returnTime);
      }
      lookYaw=wrap(lookYaw+wrap(yawTarget-lookYaw)*ease(15,dt));
      lookPitch+=(pitchTarget-lookPitch)*ease(15,dt);
    }
    function setMode(id){
      const i=rigs.findIndex(r=>r.id===id);
      if(i<0||i===mode)return info;
      mode=i;info.id=rigs[i].id;info.name=rigs[i].name;info.hideRider=id==='goggles';
      // Cutting between mounts avoids moving the viewer through the skier or the hillside.
      reset();return info;
    }
    function cycle(){return setMode(rigs[(mode+1)%rigs.length].id);}
    function boomClearance(anchor,cam,intervals,height){
      const shoulder=anchor.y+1.03;
      for(let i=1;i<intervals;i++){
        const t=i/intervals,x=anchor.x+(cam.x-anchor.x)*t,z=anchor.z+(cam.z-anchor.z)*t;
        const extra=height(x,z)+.19-(shoulder+(cam.y-shoulder)*t);
        if(extra>0)cam.y+=extra/t;
      }
    }
    function update(s,elapsed,model){
      const dt=clamp(elapsed,0,.15),p=s.position,v=s.velocity,r=rigs[mode],gentle=!!reduced?.matches;
      const chase=mode===0,goggles=mode===1,tips=mode===2,side=mode===3;
      const horse=s.gear==='horse',surf=s.gear==='surf',climb=s.gear==='climb';
      const surfaceHeight=surf?(x,z)=>ValleySurf.height(x,z,s.surfTime):s.gear&&s.gear!=='ski'&&!s.underDeck&&terrain.park?terrain.park.rideHeight:terrain.getHeight;
      if(tips)info.name=horse?'马背机位':surf?'浪尖 GoPro':climb?'岩壁近景':s.gear==='wingsuit'?'翼尖 GoPro':s.gear==='snowboard'?'单板 GoPro':s.gear==='bike'?'前叉 GoPro':s.gear==='skate'?'板头 GoPro':rigs[mode].name;
      const horiz=Math.hypot(v.x,v.z),speed=s.speed??Math.hypot(v.x,v.y,v.z);
      const effect=smoothUnit((speed*3.6-60)/65),motion=gentle?.19:1;
      speedFactor=ready?speedFactor+(effect-speedFactor)*ease(3.5,dt):effect;
      info.speedLines=gentle?0:speedFactor;
      const travel=horiz>.8?Math.atan2(v.x,-v.z):(ready&&!s.grounded?yaw:s.heading);
      const slip=wrap(s.heading-travel);
      const skiBias=(goggles?.50:tips?.61:.14)*(1-smoothUnit((Math.abs(slip)-.6)/1.7));
      const orientation=climb?0:horse?s.heading:s.grounded?travel+clamp(slip,-1.05,1.05)*skiBias:travel;
      const turn=wrap(orientation-yaw);
      yaw=ready?yaw+clamp(turn*ease(tips?7.5:6,dt),-2.05*dt,2.05*dt):orientation;
      // A side operator pans from the same shoulder of the valley across short S turns.
      trackYaw=ready?trackYaw+clamp(wrap(yaw-trackYaw)*ease(1.35,dt),-.66*dt,.66*dt):yaw;
      forward.set(Math.sin(yaw),0,-Math.cos(yaw));right.set(-forward.z,0,forward.x);
      const ground=terrain.getHeight(p.x,p.z),sample=tips?3.6:7;
      const ahead=terrain.getHeight(p.x+forward.x*sample,p.z+forward.z*sample);
      const nearGrade=surf||climb?0:clamp((ahead-ground)/sample,-.91,.63);
      // In the air, keep a soft horizon reference instead of following the ski's spin or pitch.
      const lookGrade=s.grounded?nearGrade:nearGrade*.48;
      grade=ready?grade+(lookGrade-grade)*ease(s.grounded?4.6:2.1,dt):lookGrade;
      if(ready&&s.landingCount>landings){
        strike=clamp((s.lastNormalImpact||0)/13,0,1)*smoothUnit((s.lastAirtime||0)/.35);
        age=0;
      }else age+=dt;
      landings=s.landingCount;
      const cushion=age<1?strike*(age/.082)*Math.exp(1-age/.082)*motion:0;
      const tremor=age<.65?strike*Math.sin(2*Math.PI*3.0*age)*Math.exp(-age*9)*motion:0;
      const fast=speedFactor*motion;
      if(chase){
        const length=horse?6.3:surf?4.6:4.80+.021*Math.min(speed,40);
        wanted.copy(p).addScaledVector(forward,-length);
        const groundBehind=terrain.getHeight(wanted.x,wanted.z);
        const mount=horse?3.07:surf?1.83:2.16-.47*fast;
        wanted.y=surf?p.y+mount:Math.max(p.y+mount+.23,groundBehind+mount+Math.max(0,p.y-ground)*.26);
        const lead=3.4+Math.min(horiz,40)*.069;
        subject.copy(p).addScaledVector(forward,lead);
        subject.y=p.y+(horse?1.64:surf?.72:1.01)+grade*lead*.66;
      }else if(side){
        const sx=Math.cos(trackYaw),sz=Math.sin(trackYaw);
        wanted.set(p.x+sx*14.5-sz*4,p.y+5.3-.60*fast,p.z+sz*14.5+sx*4);
        wanted.y=Math.max(wanted.y,terrain.getHeight(wanted.x,wanted.z)+3.3);
        subject.copy(p).addScaledVector(forward,.95);
        subject.y=p.y+.86+grade*.6;
      }else{
        let height;
        if(goggles){
          height=1.47-.18*(s.compression||0);
          if(model?.headAnchor){
            model.headAnchor.getWorldPosition(eye);
            height=clamp(eye.y-p.y,surf?.4:.65,horse?2.66:1.68);
          }
          wanted.copy(p).addScaledVector(forward,.25);
          if(model?.headAnchor){wanted.x+=(eye.x-p.x)*.7;wanted.z+=(eye.z-p.z)*.7;}
          wanted.y=p.y+height-.11*fast;
        }else{
          // Just above the forebody of the right ski. The upturned shovel remains in frame.
          const bike=s.gear==='bike',skate=s.gear==='skate';
          const mountAhead=horse?1.13:surf?.84:bike?.36:skate?.04:.45;
          wanted.copy(p).addScaledVector(forward,mountAhead).addScaledVector(right,bike?.24:skate?.09:.13);
          if(s.gear==='wingsuit'&&model?.root){
            const glove=model.root.userData?.wingTips?.[1];
            if(glove){wanted.copy(glove);wanted.x+=.03;wanted.z-=.035}
            else wanted.set(.75,1.19,-.10);
            model.root.localToWorld(wanted);
          }
          const deckHeight=s.grounded?surfaceHeight(wanted.x,wanted.z):p.y+Math.sin(s.pitch||0)*mountAhead;
          if(s.gear!=='wingsuit')wanted.y=deckHeight+(horse?1.92:bike?.78:skate?.25:.36)-.075*fast;
        }
        subject.copy(wanted).addScaledVector(forward,14);
        subject.y+=14*(grade*(goggles?.78:.86)-(goggles?.032:.061));
      }
      // Exterior mounts orbit around the athlete. Helmet and deck mounts swivel in place.
      const looking=Math.abs(lookYaw)+Math.abs(lookPitch);
      if(looking>.0001){
        if(chase||side){
          pivot.set(p.x,p.y+(side?.91:1.04),p.z);
          offset.subVectors(wanted,pivot);
          const radius=offset.length(),planar=Math.hypot(offset.x,offset.z);
          const elevation=clamp(Math.atan2(offset.y,planar)-lookPitch,-.21,1.33);
          offset.applyAxisAngle(worldUp,-lookYaw);
          const ratio=radius*Math.cos(elevation)/Math.max(.001,planar);
          wanted.set(pivot.x+offset.x*ratio,pivot.y+radius*Math.sin(elevation),pivot.z+offset.z*ratio);
          offset.subVectors(subject,pivot).applyAxisAngle(worldUp,-lookYaw);
          const keepLead=1-.82*smoothUnit(looking/1.12);
          subject.copy(pivot).addScaledVector(offset,keepLead);subject.y+=.38*Math.sin(lookPitch);
        }else{
          offset.subVectors(subject,wanted);
          const distance=offset.length(),angle=Math.atan2(offset.x,-offset.z)+lookYaw;
          const elevation=clamp(Math.asin(clamp(offset.y/distance,-1,1))+lookPitch,-1.38,1.38);
          const planar=distance*Math.cos(elevation);
          subject.set(wanted.x+Math.sin(angle)*planar,wanted.y+Math.sin(elevation)*distance,wanted.z-Math.cos(angle)*planar);
        }
      }
      if(climb){
        // Keep the camera in front of the stone, including when orbiting and looking up.
        const yawOffset=clamp(lookYaw,-1.24,1.24);
        const radius=goggles?.35:tips?2.7:side?6.8:4.35;
        const angle=clamp(yawOffset+(side?1.08:tips?-.55:goggles?0:.36),-1.24,1.24);
        wanted.set(p.x-Math.sin(angle)*radius,p.y+(goggles?1.62:side?2.72:.97)-Math.sin(lookPitch)*1.7,p.z-Math.cos(angle)*radius);
        subject.set(p.x-.12*lookYaw,p.y+(goggles?2.16:1.37)+.8*Math.sin(lookPitch),p.z+.3);
      }
      const cut=s.finishShot??-1;
      const finish=cut>=0&&cut<1?smoothUnit(cut/.65)*smoothUnit((1-cut)/.35)*motion:0;
      if(finish){
        wanted.addScaledVector(right,finish*(side?2.8:2.3)).addScaledVector(forward,-finish*(side?2.8:3.6));
        wanted.y+=finish*1.1;
        pivot.set(p.x,p.y+.86,p.z).addScaledVector(forward,1.7);
        subject.lerp(pivot,finish*.84);
      }
      info.hideRider=goggles&&finish<.62;
      const clearance=tips?.17:goggles?.35:side?.9:.55;
      if(chase||side||finish>.1)boomClearance(p,wanted,side?9:5,surfaceHeight);
      if(!ready){boom.reset(wanted);focus.reset(subject);}
      else{boom.step(wanted,dt,r.positionRate);focus.step(subject,dt,goggles||tips?17:9);}
      camera.position.copy(boom.value);
      const scale=tips?.065:goggles?.095:side?.105:.15;
      camera.position.y+=scale*(-cushion+.20*tremor);
      const wipe=s.wipeout??-1;
      const hit=wipe>=0&&wipe<1?motion*clamp(s.wipePower||0,0,1):0;
      const impact=hit*Math.exp(-9*Math.max(0,wipe))*Math.sin(15*Math.max(0,wipe));
      const tilt=hit*smoothUnit(wipe/.10)*smoothUnit((1-wipe)/.67)*(s.wipeSide<0?-1:1);
      const tap=clamp(s.railTap||0,0,1)*motion;
      camera.position.addScaledVector(right,.085*impact+.021*tap);
      camera.position.y-=.09*Math.abs(impact);
      camera.position.y=Math.max(camera.position.y,surfaceHeight(camera.position.x,camera.position.z)+clearance);
      if(chase||side||finish>.1)boomClearance(p,camera.position,side?9:5,surfaceHeight);
      aim.copy(focus.value);
      const needBank=s.grounded?clamp(-s.lean/1.05,-1,1)*r.bank*RAD*motion:0;
      bank=ready?bank+(needBank-bank)*ease(4.2,dt):needBank;
      info.bank=bank;
      camera.up.set(0,1,0);camera.lookAt(aim);camera.rotateZ(bank+.0025*tremor+tilt*(goggles?2.2:4.6)*RAD+.008*tap);
      camera.rotateX((-.006*cushion+.0038*tremor)*(side?.6:1));
      const lens=r.fov+(camera.aspect<.9?6:0)+r.wide*fast;
      fov=ready?fov+(lens-fov)*ease(5,dt):lens;
      const near=tips?.045:goggles?.075:.12;
      if(Math.abs(fov-camera.fov)>.025||near!==camera.near){camera.fov=fov;camera.near=near;camera.updateProjectionMatrix();}
      ready=true;return info;
    }
    return {look,update,cycle,setMode,reset,info};
  }
  globalThis.ValleyCamera={create};
})();
