/* Rigs in metres, +Y up, -Z forward. Every moving part is a bone so replay
   captures both the athlete and their equipment in the same pose. */
(() => {
  'use strict';
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),pi=Math.PI,tau=pi*2;
  const sides=[-1,1];

  // A profile consists of stations [axis, offset, halfWidth, halfDepth, lateral].
  // Sweeping in Y builds articulated limbs. Sweeping in Z builds the barrel
  // and the surfboard, including the rocker and a continuous rounded rail.
  function loft(T,f,bone,color,rows,alongZ=false,count=16){
    const positions=[],indices=[];
    for(let j=0;j<rows.length;j++){
      const [u,c,w,h,x=0]=rows[j];
      for(let i=0;i<count;i++){
        const a=i*tau/count,l=x+Math.cos(a)*w,r=c+Math.sin(a)*h;
        positions.push(l,alongZ?r:u,alongZ?u:r);
        if(!j)continue;
        const v=(j-1)*count+i,k=(j-1)*count+(i+1)%count;
        if(alongZ)indices.push(v,k,v+count,k,k+count,v+count);
        else indices.push(v,v+count,k,k,v+count,k+count);
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(indices);
    g.computeVertexNormals();f.piece(bone,g,color);g.dispose();
  }

  function surfboard(T,f,limbs){
    const board=f.bone('surf / squash tail'),ink=0x222f31,cream=0xf9e5b9;
    const stations=[[-1.06,.153,.001,.001],[-1,.123,.064,.012],[-.9,.092,.122,.017],[-.74,.062,.18,.024],
      [-.51,.038,.228,.03],[-.2,.021,.264,.038],[.11,.018,.272,.039],[.46,.024,.253,.037],[.72,.043,.204,.028],
      [.875,.063,.142,.023],[.934,.072,.103,.021],[.949,.071,.099,.013],[.951,.071,.001,.001]];
    loft(T,f,board,0x167e86,stations,true,28);
    loft(T,f,board,cream,stations.map(([z,c,w,h])=>[z,c,w*.89,h*1.05]),true,28);
    for(const d of sides){
      loft(T,f,board,0xc6693d,stations.map(([z,c,w,h])=>[z,c,w*.22,h*1.063,w*.22*d]),true,18);
      f.oval(board,ink,[d*.084,.063,.465],[.093,.018,.265],[.052,0,d*-.071]);
      f.oval(board,ink,[d*.11,-.006,.608],[.007,.071,.062],[-.407,d*.1,d*.14]);
      f.pipe(board,0xe1a044,[[d*.103,.076,.76],[d*.146,.066,.711],[d*.174,.052,.607]],.014);
    }
    f.pipe(board,0x753729,stations.slice(1,-1).map(([z,c,,h])=>[0,c+h*1.044,z]),.005);
    f.oval(board,ink,[0,-.013,.789],[.008,.093,.061],[-.57,0,0]);
    // Ankle cuff and a two-link leash.
    const cuff=limbs[0].foot;
    f.oval(cuff,ink,[0,.106,0],[.071,.031,.075]);
    f.oval(cuff,0xc49547,[0,.094,0],[.072,.007,.077]);
    const lead=[0,1].map(i=>{
      const b=f.bone('surf leash '+i);
      f.bar(b,ink,[0,0,0],[0,1,0],.006);return b;
    });
    return {board,lead};
  }

  function climbingKit(T,f,body,limbs){
    const red=0xb14321,rope=0xf1b444,alloy=0x8f9c9a,trim=0x212e33;
    // Waist belt, leg loops, chalk bag, two quickdraws and belay loop.
    f.oval(body,trim,[0,.028,0],[.203,.056,.154]);
    f.oval(body,red,[0,.033,0],[.205,.037,.156]);
    f.oval(body,trim,[.034,-.066,.166],[.087,.113,.061],[-.16,0,.12]);
    f.oval(body,rope,[.034,.012,.177],[.091,.026,.066],[-.16,0,.12]);
    f.oval(body,0xdfded2,[.034,.032,.174],[.069,.009,.051],[-.16,0,.12]);
    for(const l of limbs){
      const d=l.side;
      f.oval(l.thigh,trim,[0,.148,.001],[.112,.047,.114]);
      f.oval(l.thigh,red,[0,.148,.001],[.115,.028,.115]);
      f.pipe(body,rope,[[d*.16,.049,-.06],[d*.19,.031,.025],[d*.209,-.057,.061],[d*.224,.014,.098],[d*.18,.039,.073]],.008);
      f.pipe(body,alloy,[[d*.172,.006,.109],[d*.206,-.062,.146],[d*.215,-.118,.129],[d*.203,-.104,.085],[d*.172,.006,.109]],.008,true);
      f.bar(body,red,[d*.202,-.035,.133],[d*.212,-.09,.138],.01,true);
    }
    f.pipe(body,rope,[[.13,.016,.099],[.158,.069,.104],[.153,.112,.09],[.123,.052,.078]],.012);
    f.pipe(body,rope,[[0,.05,.126],[-.112,.017,.202],[-.13,-.167,.175],[-.134,-.058,.146],[-.125,.013,.13]],.008);
  }

  function create(T,gear){
    const horse=gear==='horse',surf=gear==='surf',climb=gear==='climb';
    if(!horse&&!surf&&!climb)throw new RangeError('Unknown adventure model '+gear);
    const rider=ValleySkier.create(T,gear),root=rider.root,skin=root.children.find(o=>o.isSkinnedMesh);
    const named=name=>skin.skeleton.bones.find(b=>b.name===name);
    const body=named('pelvis / jacket'),head=rider.headAnchor;
    const limbs=sides.map(side=>{
      const p=side<0?'left ':'right ';
      return {side,foot:named(p+'ski and boot'),thigh:named(p+'thigh'),shin:named(p+'shin'),arm:named(p+'upper arm'),forearm:named(p+'forearm')};
    });
    const f=ValleyGearModel.workshop(T,skin);
    if(horse&&!globalThis.ValleyHorse&&typeof require==='function')require('./horse-rig.js');
    const steed=horse?ValleyHorse.create(T,f,limbs):null,deck=surf?surfboard(T,f,limbs):null;
    if(climb)climbingKit(T,f,body,limbs);
    if(!horse)for(const {foot} of limbs){
      f.oval(foot,0x192324,[0,.007,-.048],[.053,.022,.131]);
      f.oval(foot,surf?0x303c3c:0xe5aa4a,[0,.036,-.05],[.053,.043,.118]);
      f.oval(foot,0x20272b,[0,.073,.018],[.055,.065,.069]);
      f.oval(foot,0x232829,[0,.029,-.135],[.045,.034,.043]);
      f.pipe(foot,surf?0x287c78:0x252c2b,[[-.048,.043,-.059],[0,.082,-.051],[.048,.043,-.04]],.01);
    }
    const {mesh,finish}=f.finish();
    steed?.bind(mesh);
    root.name='Sueshin / '+gear;
    mesh.name=horse?'Copper bay / jumping tack':surf?'Tide / squash tail':'Summit / climbing harness';
    const V=()=>new T.Vector3(),Y=V().set(0,1,0),norm=V(),front=V(),right=V(),axes=new T.Matrix4();
    const aim=V(),hint=V(),hip=V(),knee=V(),ankle=V(),shoulder=V(),elbow=V(),hand=V(),point=V(),end=V();
    let ready=false,time=0;
    function link(bone,start,stop,rest=1,planar=false){
      aim.subVectors(stop,start);const distance=Math.max(.0001,aim.length());
      bone.position.copy(start);bone.scale.y=distance/rest;
      if(planar)bone.rotation.x=Math.atan2(aim.z,aim.y);
      else bone.quaternion.setFromUnitVectors(Y,aim.multiplyScalar(1/distance));
    }

    function orientClimber(s,lean,load){
      const left=s.climb?.leftHand,right=s.climb?.rightHand;
      const roll=left&&right?clamp((right.y-left.y)*.54,-.19,.19):0;
      const reach=left&&right?clamp(Math.max(left.y,right.y)-1.66,-.08,.09):0;
      const shift=left&&right?(left.x+right.x)*.15:0;
      const detached=s.ascent?.move?.fall?Math.sin(pi*s.ascent.move.t):0;
      // Lead with the shoulder on the higher hold. When the safety rope
      // catches the climber the legs tuck and the hands release the wall.
      body.position.set(lean*.095+shift,.816+reach*.73-.06*load-.067*detached,-.009);
      body.rotation.set(-.22+.58*detached,-.139*lean,roll-.09*lean,'YXZ');
      head.rotation.set(.358-.47*detached,-.33*lean,roll*.54,'YXZ');
      return detached;
    }
    function update(s,terrain,dt=1/60){
      const p=s.position,heading=s.heading||0,air=!s.grounded;
      const lean=clamp(s.lean||0,-1,1),speed=s.speed||0,load=clamp(s.compression||0);
      const phase=s.cadence??time*9,paddle=clamp(s.paddle??(s.paddling?1:0)),grab=clamp(s.grab||0);
      time+=dt;
      root.position.copy(p);
      if(climb||air)root.rotation.set(climb?0:clamp(s.pitch||0,-.72,.72),-heading,0,'YXZ');
      else{
        const n=s.normal||terrain?.getContactNormal(p.x,p.z,point)||Y;
        norm.lerp(n,ready?1-Math.exp(-22*dt):1).normalize();
        front.set(Math.sin(heading),0,-Math.cos(heading));
        front.y=-(norm.x*front.x+norm.z*front.z)/Math.max(.15,norm.y);
        front.normalize();right.crossVectors(front,norm).normalize();
        root.quaternion.setFromRotationMatrix(axes.makeBasis(right,norm,front.negate()));
      }
      if(horse){
        steed.pose(s,root,terrain,time,dt,ready,lean,speed,phase);
        steed.followSeat(body,head,lean,speed,phase,s);
      }
      if(surf){
        root.rotateZ(-.19*lean);
        const crouch=clamp(.23+.3*Math.abs(lean)+.34*load+.44*grab);
        body.position.set(.23*lean*(1-paddle),(.878-.338*crouch)*(1-paddle)+.194*paddle,.099+.144*paddle);
        body.rotation.set(-.27-.24*crouch+(-1.161+.24*crouch)*paddle,1.05*(1-paddle),-.225*lean*(1-paddle),'YXZ');
        head.rotation.set(-.047-.41*paddle,.226*(1-paddle)-.32*lean,-.17*lean,'YXZ');
      }
      const detached=climb?orientClimber(s,lean,load):0;
      rider.breathe(s,dt);body.updateMatrix();
      rider.waist.position.copy(body.position);rider.waist.quaternion.copy(body.quaternion);
      head.position.set(0,.624,-.01).applyMatrix4(body.matrix);rider.blinkEyes(s);
      for(const l of limbs){
        const d=l.side;
        hip.set(d*.096,.013,0).applyMatrix4(body.matrix);
        shoulder.set(d*.186,.402,-.008).applyMatrix4(body.matrix);
        if(horse)steed.seat(l,speed,hint,hand);
        if(surf){
          l.foot.position.set(0,d>0?.071:.079,d>0?-.297:.457).lerp(point.set(d*.104,.123+.034*Math.sin(phase)*d,1.059),paddle);
          l.foot.rotation.set(-.44*paddle,(1.216-d*.307)*(1-paddle)+pi*paddle,0,'YXZ');
          hint.set(-1+paddle+d*.537*paddle,.18*paddle,-d*.337+paddle);
          hand.set(d*.54+.18*lean,.962-.33*load-.34*d*lean,-d*.539);
          if(d<0)hand.lerp(point.set(-.219,.204,.182),grab);
          hand.lerp(point.set(d*(.375+.057*Math.cos(phase)),.224+.344*d*Math.cos(phase),-.18+.475*d*Math.sin(phase)),paddle);
          if(d<0){
            point.set(0,.108,.023).applyQuaternion(l.foot.quaternion).add(l.foot.position);
            end.set(.21,.18,.692+.424*paddle);link(deck.lead[0],point,end);link(deck.lead[1],end,point.set(.028,.094,.883));
          }
        }
        if(climb){
          const contact=s.climb,grip=d<0?contact?.leftHand:contact?.rightHand,shoe=d<0?contact?.leftFoot:contact?.rightFoot;
          l.foot.position.set(shoe?.x??d*.237,(shoe?.y??.032)+.054,(shoe?.z??-.3)+.135);
          l.foot.position.lerp(point.set(d*.297,.11,-.32),detached);
          l.foot.rotation.set(.11,-d*.329,0);
          hint.set(d*.87,0,-.51);
          hand.set(grip?.x??d*.31,grip?.y??1.47,(grip?.z??-.30)+.043);
          hand.lerp(point.set(d*.196,.961,-.069),detached);
        }
        ankle.set(0,.085,.01).applyQuaternion(l.foot.quaternion).add(l.foot.position);
        // Detach the trailing foot on a dyno before fully straightening
        // the leg. Follow the solved ankle with the boot, preserving its pivot.
        point.copy(ankle);
        rider.ik.solve(l.thigh,l.shin,hip,ankle,hint,knee,body,true);
        l.foot.position.add(ankle.sub(point));
        hint.set(d*.592,-.397,.787);
        rider.ik.solve(l.arm,l.forearm,shoulder,hand,hint,elbow,body,false);
        if(horse)steed.tack(l,hand,link);
      }
      ready=true;
    }
    return {...rider,update,reset(){rider.reset();ready=false;time=0},
      applyAppearance(look){rider.applyAppearance(look);finish.apply(look)},
      setAtmosphere(info){rider.setAtmosphere(info);finish.setAtmosphere(info)},
      setFittingLighting(strength){rider.setFittingLighting(strength);finish.setFittingLighting(strength)},
      setGhost(opacity,atmosphere){rider.setGhost(opacity,atmosphere);mesh.castShadow=mesh.receiveShadow=false;finish.setGhost(opacity,atmosphere)}};
  }
  globalThis.ValleyAdventureModel={create};
})();
