// Metres, seconds, radians. position is the point between the two ski bases.
(() => {
  'use strict';
  if(typeof require==='function'&&!globalThis.ValleyTricks)require('./tricks.js');
  const tricks=globalThis.ValleyTricks;
  const fixedStep=1/120;
  const gravity=9.81;
  const surfaces={
    groomed:{slide:.033, edge:1.07, skid:.84},
    powder:{slide:.072, edge:.87, skid:.96},
    rock:{slide:.27, edge:.52, skid:.66},
    dirt:{slide:.21, edge:.67, skid:.76},
    concrete:{slide:.105, edge:.60, skid:.72}
  };
  const clamp=(x,low,high)=>Math.max(low,Math.min(x,high));
  const approach=(a,b,rate,dt)=>a+(b-a)*(-Math.expm1(-rate*dt));
  const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
  const vector=(x=0,y=0,z=0)=>({x,y,z});
  const dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z;
  const mag=v=>Math.hypot(v.x,v.y,v.z);
  function normalAt(terrain,x,z,out,exact=false){
    const sample=exact?terrain.getNormal:terrain.getContactNormal||terrain.getNormal;
    const n=sample.call(terrain,x,z,out);
    if(n && n!==out){out.x=n.x;out.y=n.y;out.z=n.z}
    return out;
  }
  function project(v,n,keepSpeed=false){
    const before=keepSpeed?mag(v):0,along=dot(v,n);
    v.x-=n.x*along;v.y-=n.y*along;v.z-=n.z*along;
    if(before>0){
      const after=mag(v);if(after>.00001)scale(v,before/after);
    }
  }
  function scale(v,k){v.x*=k;v.y*=k;v.z*=k}
  function basis(n,heading,out){
    const x=Math.sin(heading),z=-Math.cos(heading);
    const y=-(x*n.x+z*n.z)/Math.max(.03,n.y);
    const inv=1/Math.hypot(1,y);out.x=x*inv;out.y=y*inv;out.z=z*inv;
    return out;
  }
  function create(terrain,spawn=terrain.spawn || {x:0,z:0,heading:0}){
    const x=spawn.x,z=spawn.z,normal=normalAt(terrain,x,z,vector(0,1,0));
    const heading=spawn.heading||0,forward=basis(normal,heading,vector());
    return tricks.init({
      position:vector(x,terrain.getHeight(x,z),z),velocity:vector(),normal,heading,
      grounded:true,lean:0,compression:0,fore:0,grab:0,pitch:Math.asin(forward.y),
      airtime:0,lastAirtime:0,spinRate:0,lastLanding:'',impact:0,balance:1,stumble:0,
      charge:0,speedCheck:0,speed:0,slope:Math.acos(clamp(normal.y,0,1))*180/Math.PI,
      flexEnergy:0,landingEnergy:0,lastNormalImpact:0,lastLandingAlignment:0,lastLandingIncidence:0,
      edge:0,turnRate:0,held:false,brakeSide:1,popAvailable:false,
      contactTime:1,airOriginY:0,apex:0,lastApex:0,landingCount:0,
      surface:terrain.getSurfaceType(x,z),_ahead:vector(),_behind:vector(),_forward:forward
    });
  }
  // A convex roll cannot pull a ski downwards. Estimate normal acceleration
  // from the change in surface tangent across a ski-length footprint.
  function normalLoad(s,terrain,horizontal){
    const n=s.normal,v=s.velocity;
    if(horizontal<3)return gravity*n.y;
    const dx=v.x/horizontal,dz=v.z/horizontal,p=s.position;
    const probe=clamp(horizontal*.035,.85,2.1);
    const a=normalAt(terrain,p.x+dx*probe,p.z+dz*probe,s._ahead);
    const b=normalAt(terrain,p.x-dx*probe,p.z-dz*probe,s._behind);
    const ahead=-(a.x*dx+a.z*dz)/Math.max(.1,a.y);
    const behind=-(b.x*dx+b.z*dz)/Math.max(.1,b.y);
    return gravity*n.y+(ahead-behind)*horizontal*horizontal*n.y/(2*probe);
  }
  function pushEnergy(v,joulesPerKg){
    const speed=mag(v);if(speed>.1)scale(v,Math.sqrt(Math.max(0,speed*speed+2*joulesPerKg))/speed);
  }
  function leave(s){
    tricks.start(s);
    s.grounded=false;s.airtime=0;s.contactTime=0;s.airOriginY=s.position.y;s.apex=0;
    s.spinRate=s.turnRate*.55;s.popAvailable=true;s.landingEnergy=0;
  }
  function pop(s){
    const v=s.velocity,n=s.normal;
    const impulse=1.35+3.45*s.charge;
    v.x+=n.x*impulse;v.y+=n.y*impulse;v.z+=n.z*impulse;
    s.charge=0;s.popAvailable=false;
  }
  function snowStep(s,input,dt,terrain,released){
    const p=s.position,v=s.velocity,n=normalAt(terrain,p.x,p.z,s.normal);
    const kind=terrain.getSurfaceType(p.x,p.z),material=surfaces[kind]||surfaces.powder;
    s.surface=kind;
    if(s.gear==='snowboard'&&input.fore>0&&!input.brake&&s.speed<3){
      const axis=basis(n,s.heading,s._forward),kick=1.9*(1-s.speed/3)*input.fore*dt;
      v.x+=axis.x*kick;v.y+=axis.y*kick;v.z+=axis.z*kick;
    }
    project(v,n,true);
    let speed=mag(v);
    const load=normalLoad(s,terrain,Math.hypot(v.x,v.z));
    const assist=1-s.stumble*.85;
    const brake=clamp(input.brake||0,0,1)*assist;
    const steer=clamp(input.steer||0,-1,1)*assist;
    const gripLoad=clamp(load,0,gravity*3);
    if(released&&s.charge>.065&&s.stumble<.4){
      leave(s);pop(s);airStep(s,input,dt,terrain,false);return;
    }
    if(load<-.32 && s.contactTime>.045 && speed>4){
      // The analytical normal is smoothed over the footprint. Only release if
      // the sampled surface is also falling away from the projected trajectory.
      const look=clamp(1.1/Math.max(speed,1),dt,.09);
      const clearance=p.y+v.y*look-.5*gravity*look*look-terrain.getHeight(p.x+v.x*look,p.z+v.z*look);
      if(clearance>0){
        leave(s);airStep(s,input,dt,terrain,false);return;
      }
    }
    s.contactTime+=dt;
    s.charge=input.charge&&s.stumble<.4?Math.min(1,s.charge+dt/0.70):0;
    const board=s.gear==='snowboard',floating=board&&kind==='powder';
    s.edge=approach(s.edge,steer,board?(floating?3.7:5.1):6.8,dt);
    let travel=speed>.28?Math.atan2(v.x,-v.z):s.heading;
    if(s.switchStance&&speed>.28)travel=wrap(travel+Math.PI);
    const slip=wrap(s.heading-travel),edge=Math.abs(s.edge);
    const radius=(board?(s.edge>0?13.8:15.6):20)/(1+.48*s.fore)* (1-.25*edge);
    const yawLimit=gripLoad*material.edge/Math.max(3,speed);
    const carveRate=s.edge*Math.min(speed/radius+.11,yawLimit*1.12)+steer*.7/(1+speed*.65);
    if(Math.abs(steer)>.12)s.brakeSide=Math.sign(steer);
    else if(brake<.04&&Math.abs(slip)>.10)s.brakeSide=Math.sign(slip);
    // Pivot the skis across the actual velocity vector to set an edge.
    // Velocity itself is changed only by forces at the snow contact.
    // At rest there is no travel direction to pivot across.
    const brakeYaw=speed<=.28?0:clamp(wrap(travel+s.brakeSide*1.29-s.heading)*5,-3.2,3.2);
    const yawCommand=carveRate*(1-brake)+brakeYaw*brake
      - slip*(1-edge)*(.70+Math.min(1.4,speed*.10))*(1-brake);
    s.turnRate=approach(s.turnRate,yawCommand,9,dt);
    s.heading=wrap(s.heading+s.turnRate*dt);
    const forward=basis(n,s.heading,s._forward);
    const sideX=forward.y*n.z-forward.z*n.y,sideY=forward.z*n.x-forward.x*n.z,sideZ=forward.x*n.y-forward.y*n.x;
    const lateral=v.x*sideX+v.y*sideY+v.z*sideZ;
    const slipRatio=clamp(Math.abs(lateral)/Math.max(1,speed),0,1);
    s.speedCheck=approach(s.speedCheck,slipRatio*(.55+.45*brake),10,dt);
    const edgeGain=(.15+.85*edge)*material.edge;
    // Sidecut reaction does no work: rotate velocity in its current tangent plane.
    // skidding friction then dissipates energy along (and across) the ski.
    if(speed>.25){
      const angle=clamp(carveRate,-gripLoad*edgeGain/speed,gripLoad*edgeGain/speed)*dt*(1-brake)*(1-slipRatio*.72);
      const cos=Math.cos(angle),sin=Math.sin(angle);
      const rx=v.y*n.z-v.z*n.y,ry=v.z*n.x-v.x*n.z,rz=v.x*n.y-v.y*n.x;
      v.x=v.x*cos+rx*sin;v.y=v.y*cos+ry*sin;v.z=v.z*cos+rz*sin;
    }
    const tangentGravityY=-gravity*(1-n.y*n.y);
    v.x+=gravity*n.x*n.y*dt;v.y+=tangentGravityY*dt;v.z+=gravity*n.z*n.y*dt;
    const currentSide=v.x*sideX+v.y*sideY+v.z*sideZ;
    const grip=gripLoad*(.22+.68*edge+.52*brake)*material.edge;
    const sideImpulse=clamp(currentSide,-grip*dt,grip*dt);
    v.x-=sideX*sideImpulse;v.y-=sideY*sideImpulse;v.z-=sideZ*sideImpulse;
    speed=mag(v);
    const snowDrag=material.slide*(floating?.68:1)+material.skid*slipRatio*slipRatio*(.54+.46*brake)+s.stumble*.65;
    const airDrag=(.0034-.0011*s.charge)*speed*speed;
    // A set edge remains planted on a gentle slope when almost at rest.
    const planted=brake>.65&&speed<.26 ? .78*brake : 0;
    const loss=(Math.max(0,load)*Math.max(snowDrag,planted)+airDrag)*dt;
    if(speed>0)scale(v,Math.max(0,1-loss/speed));
    // Bend the skis against a loaded outside edge. Store actual kinetic work.
    // A rearward release returns a fraction once, including across linked turns.
    const flexTarget=12*edge*clamp(speed/12,0,1)*clamp(load/gravity,0,1.5)*(1+.22*s.fore)*(1-brake);
    if(edge>.23&&s.fore>-.20&&flexTarget>s.flexEnergy){
      const stored=Math.min(flexTarget-s.flexEnergy,dt*8,mag(v)**2*.02);
      pushEnergy(v,-stored);s.flexEnergy+=stored;
    }else if(s.fore<-.22&&edge<.65&&brake<.1){
      const returned=Math.min(s.flexEnergy,dt*(10-18*s.fore));
      pushEnergy(v,returned*.84);s.flexEnergy-=returned;
    }else{s.flexEnergy*=Math.exp(-dt*(edge>.25?.12:.62))}
    if(s.landingEnergy>0){
      const releasedEnergy=Math.min(s.landingEnergy,dt*60);
      if(brake<.2)pushEnergy(v,releasedEnergy);
      s.landingEnergy-=releasedEnergy;
    }
    p.x+=v.x*dt;p.z+=v.z*dt;p.y=terrain.getHeight(p.x,p.z);
    normalAt(terrain,p.x,p.z,n);project(v,n,true);
    basis(n,s.heading,forward);
    s.pitch=Math.asin(clamp(forward.y,-1,1));
    const leanTarget=clamp(Math.atan2(carveRate*speed,Math.max(3,gripLoad)),-.97,.97)*(1-brake);
    s.lean=approach(s.lean,leanTarget,7,dt);
    s.grab=approach(s.grab,0,12,dt);
    s.compression=approach(s.compression,clamp(.12+s.charge*.67+Math.abs(s.lean)*.20+s.impact*.47,0,1),13,dt);
    s.spinRate=0;
  }
  function land(s,terrain,normal){
    const v=s.velocity,normalSpeed=Math.max(0,-dot(v,normal));
    const incoming=mag(v);project(v,normal);
    const f=basis(normal,s.heading,s._forward);
    const tangentSpeed=mag(v);
    const faceAngle=tangentSpeed>.4?Math.acos(clamp(dot(v,f)/tangentSpeed,-1,1)):0;
    const backwards=(s.switchTakeoff||Math.abs(s._style.yaw)>2.05)&&faceAngle>Math.PI-.76;
    const alignment=backwards?Math.PI-faceAngle:faceAngle;
    const incidence=Math.atan2(normalSpeed,tangentSpeed);
    const pitchError=Math.abs(wrap(s.pitch-(backwards?-1:1)*Math.asin(f.y)));
    const unsettled=Math.abs(s.spinRate);
    s.grounded=true;s.contactTime=0;s.popAvailable=false;s.charge=0;s.landingEnergy=0;
    if(s.airtime>.14){
      s.lastAirtime=s.airtime;s.lastApex=s.apex;s.lastNormalImpact=normalSpeed;
      s.lastLandingAlignment=alignment;s.lastLandingIncidence=incidence;s.landingCount++;
      const verticalHit=normalSpeed>14 || (normalSpeed>8.5&&incidence>.92);
      const hard=tricks.unfinished(s)||verticalHit || (alignment>1.20&&incoming>4) || (unsettled>3.4&&incoming>3) || (pitchError>1.0&&incoming>5);
      const absorbsImpact=normalSpeed<8.5 || (normalSpeed<11.4&&incidence<.53);
      const clean=tricks.status(s)<.43&&alignment<.48&&unsettled<1.9&&absorbsImpact&&pitchError<.56&&s.grab<.70;
      s.lastLanding=hard?'crash':clean?'clean':'skid';
      s.switchStance=backwards&&!hard;s.impact=clamp(normalSpeed/10,.18,1);
      if(hard){scale(v,.35);s.stumble=1;s.balance=.1;s.flexEnergy=0}
      else if(!clean){scale(v,clamp(.92-.20*alignment-.036*unsettled,.53,.9));s.stumble=.26;s.balance=.57}
      else{
        // Direct a portion of the absorbed impact down a matching landing.
        // The skier's leg extension adds a short drive only on a downhill landing.
        const descending=tangentSpeed>0?Math.max(0,-v.y/tangentSpeed):0;
        if(descending>.06){
          s.landingEnergy=Math.min(28,.38*normalSpeed*normalSpeed+5*clamp(s.airtime/.8,0,1))*clamp(descending/.22,0,1);
          if(tangentSpeed>.1){const first=s.landingEnergy*.4;pushEnergy(v,first);s.landingEnergy-=first}
        }
        s.balance=1;
      }
    }
    tricks.finish(s,s.airtime>.14?s.lastLanding:'',s.airtime);
    s.airtime=0;s.spinRate=0;s.turnRate=0;s.grab*=.72;
    s.pitch=Math.asin(clamp(f.y,-1,1));
  }
  function airStep(s,input,dt,terrain,released){
    const v=s.velocity,p=s.position;
    if(released && s.popAvailable && s.airtime<.105 && s.charge>.065)pop(s);
    if(!input.charge||s.airtime>=.105)s.charge=0;
    tricks.roll(s,input,dt);
    const tuck=input.grab?1:0;
    s.grab=approach(s.grab,tuck,9,dt);
    const spin=s._style.chordSide?0:clamp(input.spin??input.steer??0,-1,1);
    const targetSpin=spin*(3.8+2.1*s.grab);
    s.spinRate=approach(s.spinRate,targetSpin,Math.abs(spin)>.04?4.1:3.5-1.95*s.grab,dt);
    s.heading=wrap(s.heading+s.spinRate*dt);s._style.yaw+=s.spinRate*dt;
    s.lean=approach(s.lean,spin*(.15+s.grab*.21),3.5,dt);
    s.compression=approach(s.compression,.20+.74*s.grab,8,dt);
    const v0y=v.y,drag=(.0032-.0009*s.grab)*mag(v);
    scale(v,1/(1+drag*dt));v.y-=gravity*dt;
    const dx=v.x*dt,dy=(v0y+v.y)*.5*dt,dz=v.z*dt;
    // Continuous crossing along the ballistic segment, including narrow lip faces.
    const probes=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.7));
    let hit=1,contact=false;
    for(let i=1;i<=probes;i++){
      const end=i/probes;
      if(p.y+dy*end>terrain.getHeight(p.x+dx*end,p.z+dz*end))continue;
      let low=(i-1)/probes,high=end;
      for(let k=0;k<10;k++){
        const mid=(low+high)/2;
        if(p.y+dy*mid>terrain.getHeight(p.x+dx*mid,p.z+dz*mid))low=mid;else high=mid;
      }
      hit=high;contact=true;break;
    }
    p.x+=dx*hit;p.y+=dy*hit;p.z+=dz*hit;
    s.airtime+=dt*hit;s.apex=Math.max(s.apex,p.y-s.airOriginY);
    const forwardSpeed=Math.max(1,Math.hypot(v.x,v.z));
    const flightPitch=clamp(Math.atan2(v.y,forwardSpeed)-.18*s.fore,-.95,.85);
    s.pitch=approach(s.pitch,flightPitch,2.4,dt*hit);
    normalAt(terrain,p.x,p.z,s.normal,contact);
    if(contact){
      p.y=terrain.getHeight(p.x,p.z);
      land(s,terrain,s.normal);
      normalAt(terrain,p.x,p.z,s.normal);
      const rest=dt*(1-hit);
      if(rest>1e-5)snowStep(s,input,rest,terrain,false);
    }
  }
  function safeguardBoundary(s,t){
    if(!Number.isFinite(t.min)||!Number.isFinite(t.max))return;
    const p=s.position,v=s.velocity;
    const x=clamp(p.x,t.min,t.max),z=clamp(p.z,t.minZ??t.min,t.maxZ??t.max);
    if(x===p.x&&z===p.z)return;
    if(x!==p.x){p.x=x;v.x=0}if(z!==p.z){p.z=z;v.z=0}
    if(s.grounded)p.y=t.getHeight(p.x,p.z);
  }
  function tick(s,input,dt,terrain){
    const held=!!input.charge,released=s.held&&!held;s.held=held;
    s.fore=approach(s.fore,clamp(input.fore||0,-1,1),7,dt);
    s.impact*=Math.exp(-dt*5.2);s.stumble=Math.max(0,s.stumble-dt*.83);
    s.balance=Math.min(1,s.balance+dt*.70);
    if(s.grounded){s._style.groundFore=Math.sign(input.fore||0);snowStep(s,input,dt,terrain,released)}
    else airStep(s,input,dt,terrain,released);
    safeguardBoundary(s,terrain);
    s.speed=mag(s.velocity);s.slope=Math.acos(clamp(s.normal.y,0,1))*180/Math.PI;
  }
  function step(s,input,dt,terrain){
    if(!Number.isFinite(dt)||dt<=0)return s;
    let remaining=Math.min(.25,dt);
    while(remaining>1e-8){const h=Math.min(remaining,fixedStep);tick(s,input,h,terrain);remaining-=h}
    return s;
  }
  globalThis.ValleyPhysics={create,step,fixedStep};
})();
