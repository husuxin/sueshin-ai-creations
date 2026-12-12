// Wheel contacts and rail motion in metres, seconds and radians. All three
// disciplines carry the same contact point, 3D velocity and heading across a swap.
(() => {
  'use strict';
  if(typeof require==='function'&&!globalThis.ValleyFlight)require('./flight.js');
  const snow=gear=>gear==='ski'||gear==='snowboard';
  const tricks=globalThis.ValleyTricks;
  const G=9.81, TAU=2*Math.PI;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const damp=(a,b,rate,dt)=>a+(b-a)*(-Math.expm1(-rate*dt));
  const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
  const vector=()=>({x:0,y:0,z:0});
  const dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z;
  const length=v=>Math.hypot(v.x,v.y,v.z);
  function scale(v,f){v.x*=f;v.y*=f;v.z*=f}
  function along(v,axis,amount){v.x+=axis.x*amount;v.y+=axis.y*amount;v.z+=axis.z*amount}
  function project(v,n,conserve){
    const speed=conserve?length(v):0;
    along(v,n,-dot(v,n));
    const end=length(v);
    if(speed>0&&end>.001)scale(v,speed/end);
  }
  // Rolling resistance and lateral tyre/truck friction are independent.
  const rolls={
    bike:{concrete:.017,dirt:.035,rock:.048,groomed:.055,powder:.104},
    skate:{concrete:.020,dirt:.133,rock:.24,groomed:.14,powder:.26}
  };
  const grip={
    bike:{concrete:1.05,dirt:.92,rock:.86,groomed:.60,powder:.64},
    skate:{concrete:1.03,dirt:.61,rock:.46,groomed:.40,powder:.34}
  };
  const tuning={
    bike:{wheelbase:1.28,steer:.58,fastSteer:.022,gripRate:13,drag:.0030,brake:7.6,stepHeight:.27},
    skate:{wheelbase:.56,steer:.26,fastSteer:.014,gripRate:18,drag:.0048,brake:4.6,stepHeight:.085}
  };

  function create(terrain,skis){
    const front=vector(),back=vector(),forward=vector(),right=vector(),railPoint=vector(),tangent=vector(),before=vector();
    const flight=ValleyFlight.create(terrain);
    let indexedRails=null;
    function getContactHeight(x,z,gear,state){
      if(snow(gear)||gear==='wingsuit'||state?.underDeck||!terrain.park?.rideHeight)return terrain.getHeight(x,z);
      return terrain.park.rideHeight(x,z);
    }
    function ground(s,x,z){return getContactHeight(x,z,s.gear,s)}
    function normal(s,x,z,out){
      if(!s.underDeck&&terrain.park?.rideNormal)return terrain.park.rideNormal(x,z,out)||out;
      return (terrain.getContactNormal||terrain.getNormal)(x,z,out)||out;
    }
    function axes(n,heading){
      const x=Math.sin(heading),z=-Math.cos(heading),y=-(x*n.x+z*n.z)/Math.max(.09,n.y);
      const inverse=1/Math.hypot(1,y);
      forward.x=x*inverse;forward.y=y*inverse;forward.z=z*inverse;
      right.x=forward.y*n.z-forward.z*n.y;
      right.y=forward.z*n.x-forward.x*n.z;
      right.z=forward.x*n.y-forward.y*n.x;
    }
    function rideState(){
      return {peakWhip:0,flipTime:-1,flipped:false,trickHeld:false,rail:null,railU:0,
        railDirection:1,railSpeed:0,railLock:0,sideContact:null,pumpWork:0,previousGrade:0};
    }
    function createState(spawn,gear='ski'){
      const s=skis.create(terrain,spawn);
      Object.assign(s,{gear:'ski',ride:rideState(),trickSerial:0,trickName:'',trickPoints:0,frontTravel:0,rearTravel:0,
        whip:0,boardRoll:0,drive:0,cadence:0,grinding:false,railBalance:0,railMeters:0,underDeck:false,
        railHitCount:0,railHitPower:0,railHitPoint:vector()});
      if(gear!=='ski'){
        // A chosen map start is on the uppermost rideable surface. An in-place swap below a deck is different.
        s.position.y=getContactHeight(s.position.x,s.position.z,gear);
        equip(s,gear);
      }
      return s;
    }
    function equip(s,gear){
      if(s.gear===gear||!['ski','bike','skate','snowboard','wingsuit'].includes(gear))return s;
      const p=s.position;
      if(gear==='wingsuit'){
        if(!flight.allowed(s))return s;
        flight.launch(s,s.gear);
      }else if(s.gear==='wingsuit'){
        s.airTrick=false;s.airOriginY=p.y;s.airtime=0;s.spinRate=s.turnRate=0;s.proximity=s.flyAward=s.flyChain=0;
      }
      s.gear=gear;s.grinding=false;s.railBalance=0;s.railMeters=0;
      s.underDeck=!snow(gear)&&gear!=='wingsuit'&&p.y+.12<getContactHeight(p.x,p.z,gear);
      const floor=ground(s,p.x,p.z);
      if(s.grounded&&p.y>floor+.045){
        s.grounded=false;s.airtime=0;s.airOriginY=p.y;s.apex=0;
      }
      s.held=false;s.charge=0;s.popAvailable=false;s.flexEnergy=0;s.landingEnergy=0;
      s.whip=s.boardRoll=s.frontTravel=s.rearTravel=s.drive=s.cadence=0;
      s.grab=0;s.ride=rideState();s.switchStance=false;s.switchTakeoff=false;
      s.manual=s.manualBalance=s.manualTime=s.manualWindow=0;s.manualActive=false;
      s.trickId=s.trickPose=s.barSpin=s.boardYaw=0;
      s._style.peakPose=s._style.bank=0;s._style.spinTime=-1;s._style.held=false;
      return s;
    }
    function leave(s){
      tricks.start(s);
      s.grounded=false;s.airtime=0;s.contactTime=0;s.airOriginY=s.position.y;s.apex=0;
      s.ride.peakWhip=0;s.ride.flipped=false;s.ride.flipTime=-1;s.boardRoll=0;
    }
    function hop(s,charge,normalSpeed){
      leave(s);
      along(s.velocity,s.normal,normalSpeed);
      s.charge=0;s.compression=clamp(.22+.48*charge,0,1);
    }
    function settle(s,n,onRail=false){
      const v=s.velocity,hit=Math.max(0,-dot(v,n)),speed=length(v),air=s.airtime;
      const travel=Math.atan2(v.x,-v.z);
      const alignment=speed>2?Math.abs(wrap(s.heading-travel)):0;
      const incidence=Math.atan2(hit,Math.max(1,Math.sqrt(Math.max(0,speed*speed-hit*hit))));
      const flipMiss=s.gear==='skate'&&s.ride.flipTime>=0&&!s.ride.flipped;
      const cross=snow(s.gear)&&onRail?0:alignment+(s.gear==='bike'?Math.abs(s.whip)*.65:0);
      const bike=s.gear==='bike',absorbed=hit<9.3||(bike&&hit<12.1&&incidence<.76&&cross<.42);
      const hard=tricks.unfinished(s)||hit>(bike?14:11.1)||(speed>3&&(cross>1.40||flipMiss));
      const clean=!hard&&tricks.status(s)<.43&&absorbed&&cross<.72;
      if(air>.14){
        s.landingCount++;s.lastAirtime=air;s.lastApex=s.apex;s.lastNormalImpact=hit;
        s.lastLandingAlignment=cross;s.lastLandingIncidence=incidence;
        s.lastLanding=hard?'crash':clean?'clean':'skid';s.impact=clamp(hit/8,.09,1);
        s.stumble=hard?.9:clean?0:.28;
      }
      tricks.finish(s,hard?'crash':clean?'clean':'skid',air);
      if(!onRail){project(v,n,false);scale(v,hard?.40:clean?.995:.82)}
      s.airtime=0;s.spinRate=0;s.whip=s.boardRoll=0;s.grab=0;
      s.ride.peakWhip=0;s.ride.flipTime=-1;s.ride.flipped=false;s.contactTime=0;
      s.grounded=!onRail;
    }
    function rails(){
      if(indexedRails)return indexedRails;
      const street=terrain.park?.rails||[],snow=terrain.park?.snowRails||[];
      indexedRails=[...street,...snow].map(rail=>{
        const count=Math.max(2,Math.ceil(rail.length/.45)),vertices=[];
        let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity;
        for(let j=0;j<=count;j++){
          const a=vector();rail.sample(j/count,a);vertices.push(a);
          minX=Math.min(minX,a.x);minZ=Math.min(minZ,a.z);maxX=Math.max(maxX,a.x);maxZ=Math.max(maxZ,a.z);
        }
        return {rail,vertices,count,minX,minZ,maxX,maxZ,snow:snow.includes(rail)};
      });
      return indexedRails;
    }
    function catchRail(s,x,y,z){
      const p=s.position,v=s.velocity;
      if(s.gear==='bike'||s.ride.railLock>0||s.airtime<.055||Math.hypot(v.x,v.z)<1.6)return false;
      if((s.ride.flipTime>=0&&!s.ride.flipped)||tricks.unfinished(s))return false;
      let nearest=null,best=Infinity;
      for(const line of rails()){
        if(line.snow!==(snow(s.gear)))continue;
        const radius=line.rail.kind==='box'?line.rail.width*.5+.16:.52;
        if(x<line.minX-radius||x>line.maxX+radius||z<line.minZ-radius||z>line.maxZ+radius)continue;
        for(let i=0;i<line.count;i++){
          const a=line.vertices[i],b=line.vertices[i+1],dx=b.x-a.x,dz=b.z-a.z;
          const f=clamp(((x-a.x)*dx+(z-a.z)*dz)/Math.max(.00001,dx*dx+dz*dz),0,1);
          const d=(x-a.x-dx*f)**2+(z-a.z-dz*f)**2;
          if(d>=best||d>=radius*radius)continue;
          const u=(i+f)/line.count;
          line.rail.sample(u,railPoint);line.rail.tangent(u,tangent);
          const longitudinal=dot(v,tangent),relativeFall=v.y-longitudinal*tangent.y;
          if(Math.abs(longitudinal)<Math.max(1.6,length(v)*.63)||relativeFall>.68)continue;
          if(p.y<railPoint.y-.035||y>railPoint.y+.105)continue;
          if((u<.006&&longitudinal<0)||(u>.994&&longitudinal>0))continue;
          best=d;nearest={rail:line.rail,u,signed:longitudinal};
        }
      }
      if(!nearest)return false;
      nearest.rail.sample(nearest.u,railPoint);nearest.rail.tangent(nearest.u,tangent);
      const drift=(x-railPoint.x)*(-tangent.z)+(z-railPoint.z)*tangent.x;
      if(snow(s.gear))s.railSide=Math.sign(s.lean||wrap(s.heading-Math.atan2(tangent.x,-tangent.z))||1);
      settle(s,{x:0,y:1,z:0},true);
      if(s.lastLanding==='crash'){s.grounded=false;s.ride.railLock=.3;return false}
      s.grinding=true;s.grab=0;s.manualWindow=0;
      s.ride.rail=nearest.rail;s.ride.railU=nearest.u;s.ride.railDirection=Math.sign(nearest.signed);
      s.ride.railSpeed=Math.abs(nearest.signed)*.94;s.railBalance=clamp(drift*.55,-.32,.32);s.railMeters=0;
      railPose(s);
      return true;
    }
    // Sweep the short edge of the airborne deck against each nearby tube. A top
    // landing is handled by catchRail first. A side hit only removes inward motion.
    const swept={x:0,z:0};
    function clipRailSide(s,dx,dy,dz){
      const p=s.position,r=s.ride,radius=.16;
      swept.x=dx;swept.z=dz;
      let near=false;
      for(const line of rails()){
        if(line.snow)continue;
        if(Math.max(p.x,p.x+dx)<line.minX-radius||Math.min(p.x,p.x+dx)>line.maxX+radius||
          Math.max(p.z,p.z+dz)<line.minZ-radius||Math.min(p.z,p.z+dz)>line.maxZ+radius)continue;
        const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz,dy)/.075));
        for(let step=0;step<=steps;step++){
          const t=step/steps,x=p.x+dx*t,y=p.y+dy*t,z=p.z+dz*t;
          for(let i=0;i<line.count;i++){
            const a=line.vertices[i],b=line.vertices[i+1],sx=b.x-a.x,sz=b.z-a.z;
            const u=clamp(((x-a.x)*sx+(z-a.z)*sz)/(sx*sx+sz*sz),0,1);
            const rx=a.x+sx*u,rz=a.z+sz*u,top=a.y+(b.y-a.y)*u;
            if(y>top-.029||y<top-.27)continue;
            const nx=x-rx,nz=z-rz,dist=Math.hypot(nx,nz);
            if(dist>=radius)continue;
            near=true;
            // At a sampled joint, the previous segment's cap is inside the next tube.
            if((u===0&&i>0)||(u===1&&i<line.count-1))continue;
            if(dist<1e-7)continue;
            const ax=nx/dist,az=nz/dist;
            const inward=-(s.velocity.x*ax+s.velocity.z*az);
            if(inward<=.015)continue;
            const left=(1-t)*(dx*ax+dz*az);
            swept.x=dx+ax*(radius-dist-Math.min(0,left));
            swept.z=dz+az*(radius-dist-Math.min(0,left));
            s.velocity.x+=1.05*inward*ax;s.velocity.z+=1.05*inward*az;
            if(r.sideContact!==line.rail){
              s.railHitCount++;s.railHitPower=clamp(.18+inward*.11,0,1);
              Object.assign(s.railHitPoint,{x:rx,y:top-.04,z:rz});
            }
            r.sideContact=line.rail;r.railLock=Math.max(r.railLock,.12);
            return swept;
          }
        }
      }
      if(!near)r.sideContact=null;
      return swept;
    }
    function railPose(s){
      const r=s.ride;r.rail.sample(r.railU,railPoint);r.rail.tangent(r.railU,tangent);
      const sign=r.railDirection;
      Object.assign(s.position,railPoint);s.position.y+=.025;
      Object.assign(s.velocity,tangent);scale(s.velocity,sign*r.railSpeed);
      s.heading=wrap(Math.atan2(tangent.x*sign,-tangent.z*sign)+(snow(s.gear)?(s.railSide||1)*1.44:0));s.pitch=Math.asin(clamp(tangent.y*sign,-1,1));
      s.lean=s.railBalance*.46;
      s.normal.x=0;s.normal.y=1;s.normal.z=0;
    }
    function railStep(s,input,dt,released){
      const r=s.ride;r.rail.tangent(r.railU,tangent);
      r.railSpeed=Math.max(0,r.railSpeed+(-G*tangent.y*r.railDirection-.38-.0032*r.railSpeed**2)*dt);
      const u=r.railU+dt*r.railSpeed*r.railDirection/r.rail.length,old=r.railU;
      r.railU=clamp(u,0,1);s.railMeters+=Math.abs(r.railU-old)*r.rail.length;
      s.railBalance+=dt*(s.railBalance*.64+.17*Math.sin(s.railMeters*.79)+.17+(input.steer||0)*1.58);
      s.balance=clamp(1-Math.abs(s.railBalance),0,1);
      if(input.charge)s.charge=Math.min(1,s.charge+dt*2.8);
      railPose(s);s.surface=snow(s.gear)?'groomed':'concrete';s.compression=.26+.34*s.charge;
      const lost=Math.abs(s.railBalance)>=1,ollie=released&&s.charge>.055;
      if(!lost&&!ollie&&u>0&&u<1&&r.railSpeed>.65)return;
      if(!lost&&s.railMeters>.9){
        const label=s.gear==='snowboard'?'Boardslide':snow(s.gear)?(r.rail.kind==='box'?'Snow Box 横板':'Ski Railslide 横板'):'磨杆';
        tricks.award(s,label+' '+s.railMeters.toFixed(1)+' m',34+s.railMeters*(snow(s.gear)?16:13),'grind');
      }
      if(snow(s.gear)){s.heading=Math.atan2(s.velocity.x,-s.velocity.z);s.switchStance=false}
      s.grinding=false;r.railLock=.30;
      if(lost){s.stumble=.5;const sign=Math.sign(s.railBalance);s.velocity.x-=Math.cos(s.heading)*sign*1.15;s.velocity.z-=Math.sin(s.heading)*sign*1.15}
      const up=ollie?2.4+2.5*s.charge:.18;leave(s);s.velocity.y+=up;s.charge=0;s.railBalance=0;
    }
    function airStep(s,input,dt){
      const p=s.position,v=s.velocity,r=s.ride,bike=s.gear==='bike',steer=clamp(input.steer||0,-1,1);
      const held=!!input.grab;
      tricks.roll(s,input,dt);
      if(bike){
        const sign=Math.abs(steer)>.08?Math.sign(steer):Math.sign(s.whip||s.lean||1);
        s.whip=damp(s.whip,held&&s.trickId===6?sign*1.08:0,held?6.6:8.6,dt);
        r.peakWhip=Math.max(r.peakWhip,Math.abs(s.whip));s.grab=s.trickPose;
      }else{
        r.flipTime=s._style.spinTime;r.flipped=s._style.bank!==0;s.grab=0;
      }
      r.trickHeld=held;
      s.spinRate=damp(s.spinRate,(s._style.chordSide?0:steer)*(bike?(held?.70:2.15):3.64),4.4,dt);s.heading=wrap(s.heading+s.spinRate*dt);
      const oldY=v.y;scale(v,1/(1+.0028*length(v)*dt));v.y-=G*dt;
      let dx=v.x*dt,dz=v.z*dt;
      const dy=(oldY+v.y)*.5*dt;
      s.airtime+=dt;s.apex=Math.max(s.apex,p.y+dy-s.airOriginY);
      s.pitch=damp(s.pitch,clamp(Math.atan2(v.y,Math.max(1,Math.hypot(v.x,v.z)))-s.fore*.15,-.83,.86),3.2,dt);
      s.compression=damp(s.compression,bike?.19:.25+.31*(r.flipTime>=0&&!r.flipped),8,dt);
      s.frontTravel=damp(s.frontTravel,0,13,dt);s.rearTravel=damp(s.rearTravel,0,12,dt);
      if(catchRail(s,p.x+dx,p.y+dy,p.z+dz))return;
      if(!bike){
        const sweep=clipRailSide(s,dx,dy,dz);dx=sweep.x;dz=sweep.z;
      }
      const samples=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.40));let fraction=1,hit=false;
      for(let i=1;i<=samples;i++){
        const t=i/samples;
        if(p.y+dy*t>ground(s,p.x+dx*t,p.z+dz*t))continue;
        let lo=(i-1)/samples,hi=t;
        for(let j=0;j<9;j++){
          const mid=(lo+hi)*.5;
          if(p.y+dy*mid>ground(s,p.x+dx*mid,p.z+dz*mid))lo=mid;else hi=mid;
        }
        fraction=hi;hit=true;break;
      }
      p.x+=dx*fraction;p.y+=dy*fraction;p.z+=dz*fraction;
      if(hit){p.y=ground(s,p.x,p.z);normal(s,p.x,p.z,s.normal);settle(s,s.normal)}
    }
    function wheels(s,input,dt,released){
      const p=s.position,v=s.velocity,r=s.ride,bike=s.gear==='bike',spec=tuning[s.gear],n=normal(s,p.x,p.z,s.normal);
      project(v,n,true);const speed=length(v);
      s.surface=terrain.getSurfaceType(p.x,p.z);
      const wet=terrain.park?.isFord?.(p.x,p.z)===true;
      const mu=(grip[s.gear][s.surface]||.77)*(wet?.72:1);
      const roll=(rolls[s.gear][s.surface]||.070)+(wet?.052:0);
      axes(n,s.heading);
      const axle=spec.wheelbase*.5,fx=Math.sin(s.heading),fz=-Math.cos(s.heading);
      const hf=ground(s,p.x+fx*axle,p.z+fz*axle),hb=ground(s,p.x-fx*axle,p.z-fz*axle);
      const wheelPitch=Math.atan2(hf-hb,spec.wheelbase),horizontal=Math.hypot(v.x,v.z);
      const ux=horizontal>.2?v.x/horizontal:fx,uz=horizontal>.2?v.z/horizontal:fz;
      const span=clamp(horizontal*.096,1.40,2.55);
      normal(s,p.x+ux*span,p.z+uz*span,front);normal(s,p.x-ux*span,p.z-uz*span,back);
      const uphill=-(front.x*ux+front.z*uz)/Math.max(.17,front.y);
      const behind=-(back.x*ux+back.z*uz)/Math.max(.17,back.y);
      const curvature=(uphill-behind)/(2*span),load=G*n.y+curvature*horizontal*horizontal*n.y;
      const brake=clamp(input.brake||0,0,1),drive=Math.max(0,input.fore||0);
      s.drive=damp(s.drive,drive*(1-brake),7,dt);
      if(input.charge)s.charge=Math.min(1,s.charge+dt/(bike?.45:.46));
      if(bike&&input.charge){
        const loaded=clamp((load/G-.55)*.75+Math.max(0,wheelPitch)*.95,0,1.5);
        // Body extension stores work only across loaded terrain transitions. Cycling on a level slab yields no boost.
        const transition=clamp(Math.abs(curvature)*24+Math.abs(wheelPitch-r.previousGrade)*15,0,1);
        r.pumpWork=Math.min(17,r.pumpWork+dt*38*loaded*transition*clamp(speed/5,0,1));
      }
      r.previousGrade=wheelPitch;
      if(released&&s.charge>.055&&s.stumble<.55){
        const charge=s.charge;
        if(bike&&speed>.4&&r.pumpWork>0)scale(v,Math.sqrt(speed*speed+2*r.pumpWork*charge)/speed);
        r.pumpWork=0;
        hop(s,charge,bike?.80+charge*(1.54+Math.max(0,Math.sin(wheelPitch))*.9):2.05+2.95*charge);
        airStep(s,input,dt);return;
      }
      if(load<-.5&&speed>4&&s.contactTime>.07){
        const t=clamp(1.35/speed,.022,.11),gap=p.y+v.y*t-.5*G*t*t-ground(s,p.x+v.x*t,p.z+v.z*t);
        if(gap>.013){
          if(bike&&input.charge&&r.pumpWork>0)scale(v,Math.sqrt(speed*speed+2*r.pumpWork*.60)/speed);
          leave(s);r.pumpWork=0;airStep(s,input,dt);return;
        }
      }
      s.contactTime+=dt;
      const steer=clamp(input.steer||0,-1,1)*(1-.7*s.stumble);
      const travel=horizontal>.3?Math.atan2(v.x,-v.z):s.heading;
      const slip=wrap(travel-s.heading),longitudinal=dot(v,forward);
      const requested=steer*spec.steer/(1+speed*spec.fastSteer*(bike?1:1.22));
      const yawLimit=mu*clamp(load,4,17)/Math.max(2,Math.abs(longitudinal));
      const caster=horizontal>.7?clamp(slip,-1.2,1.2)*(bike?.78:.34):0;
      const turn=clamp(longitudinal*Math.tan(requested)/spec.wheelbase,-yawLimit,yawLimit);
      s.turnRate=damp(s.turnRate,turn+caster,bike?7.8:5.5,dt);s.heading=wrap(s.heading+s.turnRate*dt);
      axes(n,s.heading);
      const acceleration=bike?Math.min(3.05,19/(1.6+Math.max(0,longitudinal))):
        Math.min(5.7,31/(2+Math.max(0,longitudinal)))*Math.max(0,Math.sin(s.cadence+.30));
      if(s.drive>.01)s.cadence+=dt*(bike?5.6+Math.min(3,speed*.33):6.4)*s.drive;
      along(v,forward,acceleration*s.drive*dt);
      v.x+=G*n.x*n.y*dt;v.y-=G*(1-n.y*n.y)*dt;v.z+=G*n.z*n.y*dt;
      const lateral=dot(v,right),sideways=clamp(Math.abs(lateral)/Math.max(1,speed),0,1);
      const limit=Math.max(2,load)*mu*(bike?1-.35*brake:1-.55*brake);
      along(v,right,-clamp(lateral*spec.gripRate,-limit,limit)*dt);
      const now=length(v),drag=(roll*G*n.y+spec.drag*now*now+brake*spec.brake*(bike?.85+.15*mu:.76+.24*mu)+s.stumble*1.6)*dt;
      if(now>0)scale(v,Math.max(0,1-drag/now));
      const dx=v.x*dt,dz=v.z*dt,next=ground(s,p.x+dx,p.z+dz),expected=p.y+v.y*dt;
      if(next>expected+spec.stepHeight){
        // A high vertical riser stops the wheels; an airborne board may clear it.
        v.x*=.30;v.y*=.30;v.z*=.30;s.impact=Math.max(s.impact,.38);
      }else if(next<expected-.13&&speed>1.8){
        leave(s);airStep(s,input,dt);return;
      }else{
        p.x+=dx;p.z+=dz;p.y=next;normal(s,p.x,p.z,n);project(v,n,true);
      }
      s.edge=damp(s.edge,steer,9,dt);
      s.lean=damp(s.lean,clamp(Math.atan2(turn*horizontal,Math.max(4.8,load)),-1.02,1.02),bike?7.6:5.3,dt);
      s.pitch=damp(s.pitch,wheelPitch,bike?12:20,dt);s.spinRate=0;
      s.speedCheck=damp(s.speedCheck,clamp(sideways*.9+brake*.51,0,1),9,dt);
      const frontLoad=clamp(.13+(load/G-1)*.18+brake*.24+s.charge*.37+s.impact*.43+(uphill-behind)*.5,0,1);
      const rearLoad=clamp(.16+(load/G-1)*.23+s.charge*.49+s.impact*.56-(uphill-behind)*.31,0,1);
      s.frontTravel=damp(s.frontTravel,frontLoad,frontLoad>s.frontTravel?19:7,dt);
      s.rearTravel=damp(s.rearTravel,rearLoad,rearLoad>s.rearTravel?16:6,dt);
      s.compression=bike?(s.frontTravel+s.rearTravel)*.5:clamp(.12+s.charge*.67+s.impact*.62+Math.abs(s.lean)*.14,0,1);
      s.whip=s.boardRoll=s.grab=0;
      if(!input.charge){s.charge=0;r.pumpWork*=Math.exp(-dt*3.5)}
    }
    function tick(s,input,dt){
      const p=s.position,r=s.ride;
      if(s.underDeck){
        const top=getContactHeight(p.x,p.z,s.gear);
        if(top<=terrain.getHeight(p.x,p.z)+.06||p.y>=top+.01)s.underDeck=false;
      }
      const released=s.held&&!input.charge;s.held=!!input.charge;
      s.fore=damp(s.fore,clamp(input.fore||0,-1,1),7,dt);
      r.railLock=Math.max(0,r.railLock-dt);
      s.impact*=Math.exp(-5.2*dt);s.stumble=Math.max(0,s.stumble-.88*dt);
      if(s.grinding)railStep(s,input,dt,released);
      else if(!s.grounded)airStep(s,input,dt);
      else {s._style.groundFore=Math.sign(input.fore||0);wheels(s,input,dt,released)}
      if(!s.grinding){s.balance=Math.min(1,s.balance+.72*dt)}
      if(Number.isFinite(terrain.min)&&Number.isFinite(terrain.max)){
        const x=clamp(p.x,terrain.min,terrain.max),z=clamp(p.z,terrain.minZ??terrain.min,terrain.maxZ??terrain.max);
        if(x!==p.x){p.x=x;s.velocity.x=0}if(z!==p.z){p.z=z;s.velocity.z=0}
        if(s.grounded)p.y=ground(s,p.x,p.z);
      }
      s.speed=length(s.velocity);s.slope=Math.acos(clamp(s.normal.y,0,1))*180/Math.PI;
      r.trickHeld=!!input.grab;tricks.manual(s,input,dt);
    }
    // Push off with both poles only at walking pace. Taper the extra impulse
    // away as the slope takes over, before the normal carving regime.
    function pushOff(s,input,dt){
      if(s.gear!=='ski'||!s.grounded||s.speed>=3.8||s.slope>=9||
         !(input.fore>0)||input.brake||s.stumble>.15||s.switchStance)return;
      axes(s.normal,s.heading);
      const flat=clamp((9-s.slope)/4,0,1);
      const push=2.8*flat*(1-s.speed/3.8)*Math.min(1,input.fore);
      along(s.velocity,forward,push*dt);
    }
    function step(s,input,dt){
      if(!Number.isFinite(dt)||dt<=0)return s;
      let remaining=Math.min(dt,.25);
      while(remaining>1e-8){
        const h=Math.min(skis.fixedStep,remaining);Object.assign(before,s.position);
        if(snow(s.gear)){
          s.ride.railLock=Math.max(0,s.ride.railLock-h);
          if(s.grinding){
            const released=s.held&&!input.charge;s.held=!!input.charge;
            railStep(s,input,h,released);
          }else{
            const p=s.position,v=s.velocity;
            const captured=!s.grounded&&terrain.park?.snowRails?.length&&
              catchRail(s,p.x+v.x*h,p.y+v.y*h-.5*G*h*h,p.z+v.z*h);
            if(!captured){
              pushOff(s,input,h);
              skis.step(s,input,h,terrain);
            }
          }
        }else if(s.gear==='wingsuit'){
          if(flight.step(s,input,h))equip(s,s.returnGear||'ski');
          s.speed=length(s.velocity);remaining-=h;continue;
        }else tick(s,input,h);
        terrain.park?.resolveObstacle?.(s,before);s.speed=length(s.velocity);remaining-=h;
      }
      return s;
    }
    return {prime:rails,create:createState,equip,step,getContactHeight,setCanopy:flight.setCanopy};
  }
  globalThis.ValleySports={create};
})();
