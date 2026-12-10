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
    const info={id:'chase',name:rigs[0].name,speedLines:0,hideRider:false,bank:0};
    let mode=0,ready=false,yaw=0,trackYaw=0,grade=0,speedFactor=0,bank=0,fov=58;
    let age=1,strike=0,landings=0;
    function reset(){ready=false;age=1;strike=0;info.speedLines=0;info.bank=0;}
    function setMode(id){
      const i=rigs.findIndex(r=>r.id===id);
      if(i<0||i===mode)return info;
      mode=i;info.id=rigs[i].id;info.name=rigs[i].name;info.hideRider=id==='goggles';
      // Cutting between mounts avoids moving the viewer through the skier or the hillside.
      reset();return info;
    }
    function cycle(){return setMode(rigs[(mode+1)%rigs.length].id);}
    function boomClearance(anchor,cam,intervals){
      const shoulder=anchor.y+1.03;
      for(let i=1;i<intervals;i++){
        const t=i/intervals,x=anchor.x+(cam.x-anchor.x)*t,z=anchor.z+(cam.z-anchor.z)*t;
        const extra=terrain.getHeight(x,z)+.19-(shoulder+(cam.y-shoulder)*t);
        if(extra>0)cam.y+=extra/t;
      }
    }
    function update(s,elapsed,model){
      const dt=clamp(elapsed,0,.15),p=s.position,v=s.velocity,r=rigs[mode],gentle=!!reduced?.matches;
      const chase=mode===0,goggles=mode===1,tips=mode===2,side=mode===3;
      if(tips)info.name=s.gear==='bike'?'前叉 GoPro':s.gear==='skate'?'板头 GoPro':rigs[mode].name;
      const horiz=Math.hypot(v.x,v.z),speed=s.speed??Math.hypot(v.x,v.y,v.z);
      const effect=smoothUnit((speed*3.6-60)/65),motion=gentle?.19:1;
      speedFactor=ready?speedFactor+(effect-speedFactor)*ease(3.5,dt):effect;
      info.speedLines=gentle?0:speedFactor;
      const travel=horiz>.8?Math.atan2(v.x,-v.z):(ready&&!s.grounded?yaw:s.heading);
      const slip=wrap(s.heading-travel);
      const skiBias=(goggles?.50:tips?.61:.14)*(1-smoothUnit((Math.abs(slip)-.6)/1.7));
      const orientation=s.grounded?travel+clamp(slip,-1.05,1.05)*skiBias:travel;
      const turn=wrap(orientation-yaw);
      yaw=ready?yaw+clamp(turn*ease(tips?7.5:6,dt),-2.05*dt,2.05*dt):orientation;
      // A side operator pans from the same shoulder of the valley across short S turns.
      trackYaw=ready?trackYaw+clamp(wrap(yaw-trackYaw)*ease(1.35,dt),-.66*dt,.66*dt):yaw;
      forward.set(Math.sin(yaw),0,-Math.cos(yaw));right.set(-forward.z,0,forward.x);
      const ground=terrain.getHeight(p.x,p.z),sample=tips?3.6:7;
      const ahead=terrain.getHeight(p.x+forward.x*sample,p.z+forward.z*sample);
      const nearGrade=clamp((ahead-ground)/sample,-.91,.63);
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
        const length=4.80+.021*Math.min(speed,40);
        wanted.copy(p).addScaledVector(forward,-length);
        const groundBehind=terrain.getHeight(wanted.x,wanted.z);
        const mount=2.16-.47*fast;
        wanted.y=Math.max(p.y+mount+.23,groundBehind+mount+Math.max(0,p.y-ground)*.26);
        const lead=3.4+Math.min(horiz,40)*.069;
        subject.copy(p).addScaledVector(forward,lead);
        subject.y=p.y+1.01+grade*lead*.66;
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
            height=clamp(eye.y-p.y,.65,1.68);
          }
          wanted.copy(p).addScaledVector(forward,.25);
          if(model?.headAnchor){wanted.x+=(eye.x-p.x)*.7;wanted.z+=(eye.z-p.z)*.7;}
          wanted.y=p.y+height-.11*fast;
        }else{
          // Just above the forebody of the right ski. The upturned shovel remains in frame.
          const bike=s.gear==='bike',skate=s.gear==='skate';
          const mountAhead=bike?.36:skate?.04:.45;
          wanted.copy(p).addScaledVector(forward,mountAhead).addScaledVector(right,bike?.24:skate?.09:.13);
          const deckHeight=s.grounded?terrain.getHeight(wanted.x,wanted.z):p.y+Math.sin(s.pitch||0)*mountAhead;
          wanted.y=deckHeight+(bike?.78:skate?.25:.36)-.075*fast;
        }
        subject.copy(wanted).addScaledVector(forward,14);
        subject.y+=14*(grade*(goggles?.78:.86)-(goggles?.032:.061));
      }
      const clearance=tips?.17:goggles?.35:side?.9:.55;
      if(chase||side)boomClearance(p,wanted,side?9:5);
      if(!ready){boom.reset(wanted);focus.reset(subject);}
      else{boom.step(wanted,dt,r.positionRate);focus.step(subject,dt,goggles||tips?17:9);}
      camera.position.copy(boom.value);
      const scale=tips?.065:goggles?.095:side?.105:.15;
      camera.position.y+=scale*(-cushion+.20*tremor);
      camera.position.y=Math.max(camera.position.y,terrain.getHeight(camera.position.x,camera.position.z)+clearance);
      if(chase||side)boomClearance(p,camera.position,side?9:5);
      aim.copy(focus.value);
      const needBank=s.grounded?clamp(-s.lean/1.05,-1,1)*r.bank*RAD*motion:0;
      bank=ready?bank+(needBank-bank)*ease(4.2,dt):needBank;
      info.bank=bank;
      camera.up.set(0,1,0);camera.lookAt(aim);camera.rotateZ(bank+.0025*tremor);
      camera.rotateX((-.006*cushion+.0038*tremor)*(side?.6:1));
      const lens=r.fov+(camera.aspect<.9?6:0)+r.wide*fast;
      fov=ready?fov+(lens-fov)*ease(5,dt):lens;
      const near=tips?.045:goggles?.075:.12;
      if(Math.abs(fov-camera.fov)>.025||near!==camera.near){camera.fov=fov;camera.near=near;camera.updateProjectionMatrix();}
      ready=true;return info;
    }
    return {update,cycle,setMode,reset,info};
  }
  globalThis.ValleyCamera={create};
})();
