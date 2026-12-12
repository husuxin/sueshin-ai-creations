/* Articulated equipment in metres, -Z forward. The same jacket, proportions and
   anatomical joints follow the rider through all five disciplines. */
(() => {
  'use strict';
  const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
  const tau=Math.PI*2;
  const paint={carbon:0x303c3a,tyre:0x242a2a,tread:0x343936,alloy:0xaebbb4,
    frame:0xc0663c,cream:0xd8c9a6,gold:0xbd9a53,teal:0x355c59,grain:0xaa7951,
    shell:0xd6d7c9,skin:0xad795a,leather:0x484b43,grip:0x323937};

  // Each rigid component is weighted to one bone. The tread, spokes, tubes,
  // clothing and flip graphic share the existing geometry batches.
  function workshop(T,rig){
    const pos=[],norm=[],rgb=[],weight=[],skin=[],layers=[[],[]],pieces=[];
    let tag='';
    function treatment(role,build){tag=role;build();tag=''}
    const bones=[...rig.skeleton.bones],index=new Map(bones.map((b,i)=>[b,i]));
    const v=new T.Vector3(),n=new T.Vector3(),yAxis=new T.Vector3(0,1,0),m=new T.Matrix4(),nm=new T.Matrix3(),q=new T.Quaternion(),col=new T.Color();
    const ball=new T.SphereGeometry(1,16,10),cylinder=new T.CylinderGeometry(1,1,1,12),box=new T.BoxGeometry(1,1,1);
    const origin=[0,0,0],unit=[1,1,1];
    function bone(name,parent){
      const b=new T.Bone();b.name=name;index.set(b,bones.length);bones.push(b);(parent||rig).add(b);return b;
    }
    function piece(b,geo,color,at=origin,scale=unit,turn=null,metal=false){
      const base=pos.length/3,a=geo.attributes.position,z=geo.attributes.normal;
      if(turn?.isQuaternion)q.copy(turn);
      else if(turn)q.setFromEuler(new T.Euler(...turn));
      else q.identity();
      m.compose(new T.Vector3(...at),q,new T.Vector3(...scale));nm.getNormalMatrix(m);col.setHex(color);
      for(let i=0;i<a.count;i++){
        v.fromBufferAttribute(a,i).applyMatrix4(m);n.fromBufferAttribute(z,i).applyNormalMatrix(nm);
        pos.push(v.x,v.y,v.z);norm.push(n.x,n.y,n.z);rgb.push(col.r,col.g,col.b);
        skin.push(index.get(b),0,0,0);weight.push(1,0,0,0);
      }
      let role=tag||'fixed';
      if(!tag){
        if(b.name==='Skateboard'){
          if(color===paint.cream)role='wheel';
        }else if(color===paint.frame)role='frame';
        else if(color===paint.teal)role='frameAccent';
        else if(color===paint.gold)role='stanchion';
        else if(color===0x705c48)role='sidewall';
        else if(color===paint.cream)role='frameMark';
      }
      pieces.push({start:base,end:pos.length/3,role,metal});
      const face=geo.index,layer=layers[metal?1:0];
      for(let i=0;i<(face?face.count:a.count);i++)layer.push(base+(face?face.getX(i):i));
    }
    function oval(b,c,at,sc,turn,metal){piece(b,ball,c,at,sc,turn,metal)}
    function block(b,c,at,sc,turn,metal){piece(b,box,c,at,sc,turn,metal)}
    function bar(b,c,start,end,r,metal=false,w=r){
      const a=new T.Vector3(...start),delta=new T.Vector3(...end).sub(a),length=delta.length();
      const rotation=new T.Quaternion().setFromUnitVectors(yAxis,delta.normalize());
      piece(b,cylinder,c,a.addScaledVector(delta,length*.5).toArray(),[r,length,w],rotation,metal);
    }
    function pipe(b,c,points,r,metal=false){
      const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
      const geo=new T.TubeGeometry(curve,points.length*3,r,5,false);piece(b,geo,c,origin,unit,null,metal);geo.dispose();
    }
    function finish(){
      ball.dispose();cylinder.dispose();box.dispose();
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(skin,4));geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weight,4));
      geo.setIndex(layers[0].concat(layers[1]));
      const finish=ValleyWardrobeMaterials.bind(T,geo,pieces,'Sueshin / bicycle and skate hardware');
      const mesh=new T.SkinnedMesh(geo,finish.material);mesh.name='Equipment and protective gear';mesh.bind(new T.Skeleton(bones));
      mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=true;rig.parent.add(mesh);
      return {finish,mesh};
    }
    return {bone,piece,oval,block,bar,pipe,finish,treatment};
  }

  function shoes(f,sides,bike,winter){
    const p=paint;
    for(const {foot} of sides){
      if(winter){
        f.oval(foot,p.carbon,[0,.012,-.034],[.059,.024,.137]);
        f.oval(foot,p.leather,[0,.051,-.040],[.057,.051,.12]);
        f.oval(foot,p.carbon,[0,.101,.013],[.058,.097,.069]);
        for(const z of [-.087,-.044]){
          f.pipe(foot,0x727a72,[[-.05,.043,z],[0,.093,z-.009],[.05,.043,z]],.009);
        }
        f.oval(foot,p.teal,[0,.145,.009],[.06,.015,.07]);
        continue;
      }
      f.oval(foot,bike?p.carbon:0xccb89c,[0,.011,-.034],[.058,.023,.133]);
      f.oval(foot,p.grip,[0,.001,-.034],[.057,.011,.132]);
      f.oval(foot,bike?0x5d5946:0x47504b,[0,.045,-.041],[.054,.043,.116]);
      f.oval(foot,p.leather,[0,.081,.014],[.048,.051,.063]);
      for(const s of [-1,1]){
        f.pipe(foot,bike?0x8a8a73:0xc7b593,[[s*.053,.046,-.069],[s*.056,.040,-.035],[s*.047,.060,.016]],.003);
        for(let i=0;i<4;i++){
          f.bar(foot,bike?p.carbon:0xd9ccaf,[-s*.024,.079+i*.003,-.087+i*.021],[s*.023,.082+i*.003,-.071+i*.021],.0025);
        }
      }
    }
  }

  function makeBike(T,f){
    const p=paint,rig=f.bone('Whipping bike'),frame=f.bone('Sprung frame',rig),wheels=[],links=[];
    const torus=(b,c,r,thick,at=[0,0,0],metal=false)=>{
      const g=new T.TorusGeometry(r,thick,8,52);f.piece(b,g,c,at,[1,1,1],[0,Math.PI/2,0],metal);g.dispose();
    };
    for(const z of [-.64,.64]){
      const wheel=f.bone(z<0?'Front wheel':'Rear wheel',rig);wheels.push(wheel);
      torus(wheel,p.tyre,.321,.038);torus(wheel,0x705c48,.322,.015,[-.026,0,0]);torus(wheel,0x705c48,.322,.015,[.026,0,0]);
      torus(wheel,p.carbon,.298,.011,[0,0,0],true);torus(wheel,p.alloy,.294,.003,[.013,0,0],true);
      f.bar(wheel,p.carbon,[-.049,0,0],[.049,0,0],.025,true);
      for(let i=0;i<24;i++){
        const a=i*tau/24,b=a+(i%2?.47:-.47);
        f.bar(wheel,i%3?p.carbon:p.alloy,[i%2?.034:-.034,.023*Math.cos(a),.023*Math.sin(a)],[0,.295*Math.cos(b),.295*Math.sin(b)],.0028,true);
      }
      for(let i=0;i<35;i++){
        const a=i*tau/35;
        for(const side of [-1,1]){
          const b=a+side*.035;f.block(wheel,p.tread,[side*.019,.354*Math.cos(b),.354*Math.sin(b)],[.022,.009,.025],[b,0,side*.22]);
        }
      }
      torus(wheel,p.alloy,.083,.006,[-.057,0,0],true);
      for(let i=0;i<6;i++){const a=i*tau/6;f.bar(wheel,p.alloy,[-.057,.018*Math.cos(a),.018*Math.sin(a)],[-.057,.081*Math.cos(a+.48),.081*Math.sin(a+.48)],.0055,true);}
      for(const s of [-1,1])f.oval(wheel,p.carbon,[s*.054,0,0],[.009,.013,.013],null,true);
      if(z>0)for(let j=0;j<5;j++)f.bar(wheel,p.alloy,[.038+j*.0035,0,0],[.042+j*.0035,0,0],.081-j*.009,true);
    }
    const bb=[0,.349,.072],seat=[0,.695,.201],top=[0,.816,-.40],crown=[0,.67,-.46];
    f.bar(frame,p.frame,bb,crown,.049,true,.057);f.bar(frame,p.frame,seat,top,.038,true,.043);
    f.bar(frame,p.frame,bb,seat,.037,true);f.bar(frame,p.teal,crown,top,.047,true);
    f.bar(frame,p.cream,[0,.702,.169],[0,.720,.077],.041,true);
    f.bar(frame,p.carbon,seat,[0,.807,.261],.019,true);
    f.oval(frame,p.carbon,[0,.826,.247],[.078,.026,.131]);
    f.oval(frame,p.leather,[0,.837,.241],[.075,.018,.117]);
    f.bar(frame,p.carbon,top,[0,.924,-.454],.02,true);
    const bars=f.bone('Rotating handlebar',frame);
    f.pipe(bars,p.carbon,[[-.344,.958,-.46],[-.21,.94,-.477],[-.095,.899,-.49],[.095,.899,-.49],[.21,.94,-.477],[.344,.958,-.46]],.014,true);
    for(const s of [-1,1]){
      f.bar(bars,0x494a42,[s*.236,.943,-.474],[s*.352,.958,-.46],.021);
      f.pipe(bars,p.carbon,[[s*.232,.943,-.47],[s*.16,.945,-.60],[s*.05,.715,-.52],[s*.066,.56,-.55]],.004);
      f.bar(bars,p.alloy,[s*.208,.936,-.48],[s*.292,.915,-.53],.006,true);
    }
    // Rear coilover, trunnion plates and stanchions have separate reflective surfaces.
    f.bar(frame,p.alloy,[0,.628,.146],[0,.45,-.027],.013,true);
    const coil=[];for(let j=0;j<=44;j++){const u=j/44,a=u*tau*5.5;coil.push([.025*Math.cos(a),.614-.139*u+.017*Math.sin(a),.137-.135*u-.017*Math.sin(a)])}
    f.pipe(frame,p.cream,coil,.006,true);
    for(const s of [-1,1])f.bar(frame,p.teal,[s*.041,.627,.139],[s*.041,.574,.24],.019,true);
    function link(label,from,to,bands){
      const bone=f.bone(label,rig);
      for(const [a,b,r,c,metal] of bands)f.bar(bone,c,[0,a,0],[0,b,0],r,metal);
      links.push({bone,from:new T.Vector3(...from),to:new T.Vector3(...to)});
    }
    for(const s of [-1,1]){
      link('Fork slider',[s*.066,.36,-.64],[s*.066,.752,-.43],[[0,.55,.028,p.carbon],[.55,.62,.030,p.frame],[.62,1,.017,p.gold,true]]);
      link('Chain stay',[s*.067,.36,.64],[s*.053,.35,.072],[[0,1,.020,p.teal,true]]);
      link('Seat stay',[s*.067,.36,.64],[s*.050,.609,.184],[[0,1,.017,p.teal,true]]);
    }
    link('Upper chain',[.062,.418,.64],[.062,.429,.072],[[0,1,.0055,p.alloy,true]]);
    link('Lower chain',[.062,.292,.64],[.062,.272,.072],[[0,1,.0055,p.carbon,true]]);
    f.bar(frame,p.carbon,[.052,.349,.072],[.067,.349,.072],.082,true);
    const cranks=[],pedals=[];
    for(const s of [-1,1]){
      const crank=f.bone('Crank',frame),pedal=f.bone('Flat pedal',frame);
      f.bar(crank,p.alloy,[s*.06,0,0],[s*.111,0,.152],.012,true);
      f.block(pedal,p.carbon,[0,0,0],[.099,.025,.084]);
      for(const z of [-.034,.034])f.bar(pedal,p.alloy,[-.041,.014,z],[.041,.014,z],.003,true);
      cranks.push(crank);pedals.push(pedal);
    }
    return {rig,frame,bars,wheels,links,cranks,pedals};
  }

  function makeBoard(T,f,snow=false){
    const b=f.bone(snow?'Twin-tip snowboard':'Skateboard'),p=paint,segments=26,across=8;
    // A continuous moulded concave deck with tapered round kicktails and exposed maple plies.
    const profile=[];
    for(let i=0;i<=segments;i++){
      const t=i/segments*2-1,end=clamp((Math.abs(t)-.69)/.31,0,1);
      const width=(snow?.144+.017*t*t:.108)*Math.sqrt(Math.max(.028,1-end*end*.97));
      profile.push({z:(snow?.805:.42)*t,w:width,y:(snow?.018:.078)+(snow?.080:.066)*end*end});
    }
    function sheet(offset,c){
      const pos=[],idx=[];
      for(const r of profile)for(let j=0;j<=across;j++){
        const u=j/across*2-1;pos.push(r.w*u,r.y+offset+.014*u*u,r.z);
      }
      for(let i=0;i<segments;i++)for(let j=0;j<across;j++){
        const a=i*(across+1)+j,d=a+across+1;idx.push(a,d,a+1,a+1,d,d+1);
      }
      if(offset<0)idx.reverse();
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();f.piece(b,g,c);g.dispose();
    }
    f.treatment(snow?'snowTop':'grip',()=>sheet(.003,p.grip));f.treatment(snow?'snowBase':'deck',()=>sheet(-.012,p.teal));
    if(snow){
      for(const side of [-1,1]){
        f.pipe(b,p.alloy,profile.map(r=>[side*r.w,r.y+.005,r.z]),.006,true);
        const z=side*.265;
        f.oval(b,p.carbon,[0,.041,z],[.120,.024,.067]);
        f.pipe(b,p.leather,[[-.085,.052,z-.046],[-.069,.123,z],[-.078,.054,z+.049]],.014);
        f.oval(b,p.teal,[.089,.091,z],[.026,.071,.055],[0,0,.18]);
      }
      return b;
    }
    for(const side of [-1,1]){
      const rim=profile.map(r=>[side*r.w,r.y+.008,r.z]);f.pipe(b,p.grain,rim,.006);
      for(const z of [-.237,-.19,.19,.237])f.oval(b,p.alloy,[side*.025,.085,z],[.004,.002,.004],null,true);
    }
    for(const z of [-.246,.246]){
      f.block(b,p.alloy,[0,.061,z],[.052,.014,.076],null,true);
      f.bar(b,p.alloy,[0,.065,z+.014],[0,.034,z],.012,true);f.bar(b,p.alloy,[-.100,.032,z],[.100,.032,z],.009,true);
      for(const side of [-1,1]){
        f.bar(b,p.cream,[side*.084,.03,z],[side*.112,.03,z],.030);f.bar(b,p.alloy,[side*.112,.03,z],[side*.116,.03,z],.010,true);
      }
    }
    return b;
  }

  // Sewn ram-air cells, built in rider space and batched with the boots and helmet.
  function makeSuit(T,f){
    const rig=f.bone('Flight envelope'),wings=[];
    function panel(bone,a,b,c,color,cells){
      const pos=[],idx=[],rows=8,columns=cells*4;
      for(let i=0;i<=rows;i++){
        const t=i/rows;
        for(let j=0;j<=columns;j++){
          const u=j/columns;
          const camber=.026*Math.sin(u*Math.PI)+.009*Math.abs(Math.sin(u*cells*Math.PI));
          pos.push((1-t)*a[0]+t*(b[0]*(1-u)+c[0]*u),(1-t)*a[1]+t*(b[1]*(1-u)+c[1]*u),
            (1-t)*a[2]+t*(b[2]*(1-u)+c[2]*u)+camber*Math.sin(t*Math.PI));
        }
      }
      for(let i=0;i<rows;i++)for(let j=0;j<columns;j++){
        const k=i*(columns+1)+j,next=k+columns+1;
        if(i)idx.push(k,k+1,next);
        idx.push(k+1,next+1,next);
      }
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      g.setIndex(idx);g.computeVertexNormals();f.piece(bone,g,color);
      g.setIndex(idx.reverse());g.computeVertexNormals();f.piece(bone,g,color);g.dispose();
    }
    for(const side of [-1,1]){
      const wing=f.bone(side<0?'Port airfoil':'Starboard airfoil',rig);
      const wrist=[side*.711,1.19,-.045],hip=[side*.088,.78,.02],ankle=[side*.22,.13,.03];
      panel(wing,wrist,[side*.17,1.32,.01],hip,0x467f80,4);
      panel(wing,wrist,hip,ankle,0xbf643e,6);
      f.bar(wing,0xe6c192,wrist,hip,.008);
      f.bar(wing,0x293b42,wrist,ankle,.012);
      wings.push({bone:wing,wrist:new T.Vector3(...wrist),tip:new T.Vector3()});
    }
    panel(rig,[0,1.03,.01],[-.23,.13,.03],[.23,.13,.03],0x344f59,4);
    return wings;
  }
  function create(T,gear){
    if(gear==='ski')return ValleySkier.create(T);
    const bike=gear==='bike',snow=gear==='snowboard',wing=gear==='wingsuit',rider=ValleySkier.create(T,gear),root=rider.root;
    const skin=root.children.find(o=>o.isSkinnedMesh),bones=skin.skeleton.bones;
    const named=name=>bones.find(b=>b.name===name);
    const body=named('pelvis / jacket'),head=rider.headAnchor;
    const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
    const limbs=[-1,1].map(s=>{
      const n=s<0?'left ':'right ';return {s,foot:named(n+'ski and boot'),thigh:named(n+'thigh'),shin:named(n+'shin'),arm:named(n+'upper arm'),forearm:named(n+'forearm')};
    });
    const f=workshop(T,skin);shoes(f,limbs,bike,snow||wing);
    const wings=wing?makeSuit(T,f):null;
    if(wing)root.userData.wingTips=wings.map(panel=>panel.tip);
    const cycle=bike?makeBike(T,f):null,board=bike||wing?null:makeBoard(T,f,snow);
    const bikeGrips=bike?[vec(),vec()]:null;
    const {finish,mesh}=f.finish();
    root.name=wing?'Sueshin / ram-air suit':snow?'Sueshin / alpine twin':bike?'Sueshin / downhill bike':'Sueshin / street deck';
    const up=vec(0,1,0),Y=vec(0,1,0),forward=vec(),right=vec(),back=vec(),aim=vec(),normal=vec(),point=vec(),hint=vec(),h=vec(),knee=vec(),ankle=vec(),shoulder=vec(),hand=vec(),elbow=vec();
    const axes=new T.Matrix4(),q=new T.Quaternion(),euler=new T.Euler();
    const tumble=ValleySkier.fallPose(T),settle=ValleySkier.landingPose(T);
    const contacts=[[body,.13],[head,.13]];
    for(const limb of limbs)contacts.push([limb.shin,.07],[limb.forearm,.061],[limb.foot,.04]);
    const deckSurface=new T.Quaternion(),axesTurn=new T.Quaternion();
    const ik=rider.ik, waist=rider.waist,targets=[vec(),vec()];
    const fitContacts=snow||bike;
    let ready=false,wheelAngle=0,showcase=null;
    function segment(b,start,end,length){
      aim.subVectors(end,start);const d=aim.length();b.position.copy(start);b.scale.y=d/length;
      b.quaternion.setFromUnitVectors(Y,aim.multiplyScalar(1/Math.max(.001,d)));
    }
    function grabbingSide(id){return id===2||id===14||id===5?1:-1}
    function boardGrip(id,out){
      const z=id===2?-.70:id===3?.70:id===5?.28:-.09;
      return out.set(id===14||id===5?.14:-.14,.036,z).applyQuaternion(board.quaternion).add(board.position);
    }
    function update(s,terrain,dt=1/60){
      const p=s.position,heading=s.heading,air=!s.grounded&&!s.grinding;
      const handCarry=!!board&&(s.showcase===gear||showcase===gear);
      const lean=clamp(s.lean||0,-1.15,1.15),load=clamp(s.compression||0,0,1),drive=clamp(s.drive||0,0,1),cadence=s.cadence||0;
      const n=s.normal||terrain.getContactNormal(p.x,p.z,normal),pitch=clamp(s.pitch||0,-1.22,1.22);
      root.position.set(p.x,p.y,p.z);forward.set(Math.sin(heading),0,-Math.cos(heading));
      if(air||s.grinding){
        right.set(Math.cos(heading),0,Math.sin(heading));forward.multiplyScalar(Math.cos(pitch));forward.y=Math.sin(pitch);up.crossVectors(right,forward);
      }else{
        normal.set(n.x,n.y,n.z);up.lerp(normal,ready?1-Math.exp(-30*dt):1).normalize();
        forward.y=-(up.x*forward.x+up.z*forward.z)/Math.max(.13,up.y);forward.normalize();right.crossVectors(forward,up).normalize();
      }
      root.quaternion.setFromRotationMatrix(axes.makeBasis(right,up,back.copy(forward).negate()));
      if(wing&&!s.grounded){root.rotateZ(-lean);root.rotateX(-Math.PI*.5);root.translateY(-.70)}
      if(s.airFlip)ValleyTricks.orient(root,s,aim);
      const manual=clamp(s.manual||0,0,1),pivot=bike?.64:.19;
      if(manual>0){root.translateZ(pivot);root.rotateX(manual*(bike?.48:.28));root.translateZ(-pivot)}
      if(!bike)deckSurface.copy(root.quaternion);
      const down=tumble.apply(root,s,dt),fallSide=s.wipeSide<0?-1:1;
      const whip=air?(s.whip||0):0,bank=s.grinding?(s.railBalance||0)*.19:lean;
      const roll=air?(s.boardRoll||0):0,lift=air?Math.sin(clamp((s.airtime||0)*8,0,Math.PI)):0;
      const trickPose=s.trickPose||0,superman=s.trickId===8?trickPose:0,toboggan=s.trickId===9?trickPose:0;
      const trim=clamp(s.fore||0,-1,1);
      if(wing){
        body.position.set(0,.87,0);body.rotation.set(-.055-.10*trim,0,0);
      }else if(bike){
        const front=clamp(s.frontTravel||0,0,1),rear=clamp(s.rearTravel||0,0,1);
        cycle.rig.rotation.set(.13*toboggan,.79*whip+.29*toboggan+fallSide*.17*down,-.73*bank-.53*toboggan+fallSide*.12*down,'YXZ');cycle.rig.updateMatrix();
        cycle.frame.position.set(0,-.068*(front+rear),0);cycle.frame.rotation.x=(rear-front)*.105;cycle.frame.updateMatrix();
        wheelAngle=(wheelAngle-(s.speed||0)*dt/.36)%tau;
        const steer=clamp(s.turnRate||0,-1.8,1.8)*.15+.16*whip;
        const barYaw=(s.barSpin||0)+.36*toboggan+steer;
        cycle.bars.rotation.y=barYaw;
        // The bars are authored in frame coordinates. Rotate about the stem.
        cycle.bars.position.set(.46*Math.sin(barYaw),0,.46*(Math.cos(barYaw)-1));
        cycle.bars.updateMatrix();
        for(let i=0;i<2;i++){
          const wheel=cycle.wheels[i];wheel.position.set(0,.36,i===0?-.64:.64);wheel.rotation.set(wheelAngle,i===0?barYaw:0,0,'YXZ');
        }
        for(const link of cycle.links){
          point.copy(link.to).applyMatrix4(cycle.frame.matrix);segment(link.bone,link.from,point,1);
        }
        body.position.set(.083*bank+.08*toboggan,.997-.068*load-.059*(front+rear)+.13*superman,.195+.065*load+.20*superman+.10*toboggan+.11*manual);
        body.rotation.set(-.83-.25*load-.61*superman+.16*toboggan-.24*manual,.27*whip+.46*toboggan,-.48*bank,'YXZ');
        body.position.applyMatrix4(cycle.rig.matrix);
        settle.apply(body,s,dt);
        // Both grips are fixed in the sprung frame. Shift the rider's centre
        // towards an extended arm instead of stretching its sleeve to the bars.
        for(let i=0;i<2;i++){
          const side=limbs[i].s,grip=bikeGrips[i];
          grip.set(side*.314,.956,-.463).applyMatrix4(cycle.bars.matrix);
          if(s.trickId===7){
            const open=Math.min(1,Math.abs(Math.sin((s.barSpin||0)*.5))*2.5);
            grip.lerp(point.set(side*.39,1.07+side*.10,-.20),open);
          }else if(toboggan&&side>0)grip.lerp(point.set(.075,.94,.23),toboggan);
          grip.applyMatrix4(cycle.frame.matrix).applyMatrix4(cycle.rig.matrix);
          shoulder.set(side*.186,.402,-.008).applyQuaternion(body.quaternion).add(body.position);
          const span=aim.subVectors(grip,shoulder).length();
          if(span>.534)body.position.addScaledVector(aim,(span-.534)/span);
        }
      }else{
        const pop=.18*lift-.05*load;
        board.rotation.set(pop,(s.boardYaw||0)-fallSide*.26*down,roll-.19*bank,'YXZ');
        board.position.set(fallSide*.44*down,air?.036+.12*Math.abs(Math.sin(roll)):.021*Math.abs(bank),.17*down);
        const push=drive>.02&&s.grounded&&!s.grinding?drive*(.5-.5*Math.cos(cadence)):0;
        body.position.set(.104*bank-.055*push,.903-.265*load-.077*lift,.025+.083*load);
        body.rotation.set(-.22-.36*load-.14*manual,1.22+.09*bank,-.24*bank,'YXZ');
        if(snow){
          const grab=air?trickPose:0,method=s.trickId===5?grab:0;
          const nose=s.trickId===2,tail=s.trickId===3,heel=s.trickId===14||s.trickId===5;
          board.rotation.set((nose?.45:tail?-.45:0)*grab+.10*lift,.42*method,
            -bank*.63+method*.78+(heel?.12:-.24)*grab,'YXZ');
          board.position.set(.035*Math.sin(bank)+.18*method,.14*Math.abs(Math.sin(board.rotation.z))+.205*grab-.055*method,.12*method);
          body.position.set(.17*bank+.097*grab,.82-.20*load-.067*grab,.055*bank+(tail?.04:nose?-.04:0)*grab);
          body.rotation.set(-.17-.28*load+(heel?.43:-.32)*grab+.30*method,
            1.39-.18*bank-.49*method,-.37*bank-grabbingSide(s.trickId)*.54*grab,'YXZ');
        }
        if(handCarry){
          // Tilt the printed underside toward a viewer standing in front of the rider.
          board.rotation.set(Math.PI*.51,-.13,.075,'YXZ');board.position.set(snow?.39:.303,snow?.85:.63,-.245);
          body.position.set(-.015,.91,.005);body.rotation.set(-.05,.09,-.025,'YXZ');
        }
      }
      if(board&&!handCarry)settle.apply(body,s,dt);
      body.position.x-=fallSide*.12*down;body.position.y-=.24*down;body.position.z+=.10*down;
      body.rotation.x-=.40*down;body.rotation.y-=fallSide*.21*down;
      rider.breathe(s,dt);
      if(snow&&!handCarry){
        waist.quaternion.copy(board.quaternion).multiply(q.setFromEuler(euler.set(0,1.45,0)));
        waist.quaternion.slerp(body.quaternion,.22);
      }else if(bike){
        waist.quaternion.copy(cycle.rig.quaternion).slerp(body.quaternion,.38+.62*superman);
      }else waist.quaternion.copy(body.quaternion);
      if(fitContacts&&!handCarry&&!down){
        // Solve for a feasible pelvis over both bindings/pedals before the
        // skeleton poses. Extend neither the shin nor the sleeve to "reach".
        for(let i=0;i<2;i++){
          const l=limbs[i],side=l.s,a=cadence+i*Math.PI;
          if(snow){
            q.setFromEuler(euler.set(0,1.45-side*.22,0));
            targets[i].set(0,.085,.01).applyQuaternion(q).add(point.set(0,.052,-side*.265))
              .applyQuaternion(board.quaternion).add(board.position);
          }else{
            q.setFromEuler(euler.set(-.07*Math.sin(a),0,0));
            point.set(side*.122,.372+.152*Math.sin(a),.072+.152*Math.cos(a));
            if(superman)point.lerp(h.set(side*.15,1.17+side*.045,1.15+side*.04),superman);
            targets[i].set(0,.085,.01).applyQuaternion(q).add(point)
              .applyMatrix4(cycle.frame.matrix).applyMatrix4(cycle.rig.matrix);
          }
        }
        for(let pass=0;pass<6;pass++){
          let correction=0;
          for(let i=0;i<2;i++){
            const side=limbs[i].s;
            waist.position.copy(body.position);
            correction+=ik.fit(waist,h.set(side*.096,.013,0),targets[i],.258,.86);
            body.position.copy(waist.position);
          }
          if(bike){
            for(let i=0;i<2;i++)
              correction+=ik.fit(body,shoulder.set(limbs[i].s*.186,.402,-.008),bikeGrips[i],.148,.542);
          }else if(air&&trickPose>0&&pass===0){
            const d=grabbingSide(s.trickId);
            ik.reach(body,shoulder.set(d*.186,.402,-.008),boardGrip(s.trickId,point),trickPose);
          }
          if(pass>0&&correction<.0001)break;
        }
      }
      settle.capture(body);waist.position.copy(body.position);waist.updateMatrix();
      body.updateMatrix();head.position.set(0,.624,-.01).applyMatrix4(body.matrix);
      head.rotation.set((bike?-.14-.11*load:-.07-.12*load)-.30*down,
        (bike?.20*whip:.12+.13*bank)-fallSide*.18*down,-.21*bank,'YXZ');
      if(snow&&!handCarry){
        head.rotation.y+=(s.switchStance?2.59:0)+.22*trickPose;
        head.rotation.x-=.23*trickPose;
      }
      if(air&&snow&&trickPose>0)head.quaternion.slerp(body.quaternion,.53*trickPose);
      if(wing){
        // Lift the visor towards the flight path. The whole root already banks.
        head.rotation.set(1.08-.12*trim,-.26*bank,.12*bank,'YXZ');
        head.position.z+=.064;
      }
      rider.blinkEyes(s);
      for(let i=0;i<limbs.length;i++){
        const l=limbs[i],side=l.s;
        h.set(side*.096,.013,0).applyMatrix4(waist.matrix);
        shoulder.set(side*.186,.402,-.008).applyMatrix4(body.matrix);
        if(wing){
          const panel=wings[i],dihedral=.092-.14*trim-.10*side*bank;
          // Fold around the torso seam. The glove and vapour source share the
          // transformed corner of the membrane even in a steep bank.
          panel.bone.rotation.y=-side*dihedral;
          panel.bone.position.set(side*.16*(1-Math.cos(dihedral)),0,-.16*Math.sin(dihedral));
          hand.copy(panel.wrist).applyQuaternion(panel.bone.quaternion).add(panel.bone.position);
          panel.tip.copy(hand);
          l.foot.position.set(side*.22,.076,.024);l.foot.rotation.set(-1.02,-side*.10,0);
          hint.set(side*.15,0,-1);
        }else if(bike){
          const a=cadence+i*Math.PI;
          cycle.cranks[i].position.set(0,.349,.072);cycle.cranks[i].rotation.x=-a;
          cycle.pedals[i].position.set(side*.122,.349+.152*Math.sin(a),.072+.152*Math.cos(a));
          l.foot.position.copy(cycle.pedals[i].position).y+=.023;
          if(superman)l.foot.position.lerp(point.set(side*.15,1.17+side*.045,1.15+side*.04),superman);
          l.foot.position.applyMatrix4(cycle.frame.matrix).applyMatrix4(cycle.rig.matrix);
          l.foot.quaternion.copy(cycle.rig.quaternion).multiply(cycle.frame.quaternion).multiply(q.setFromEuler(euler.set(-.07*Math.sin(a),0,0)));
          hand.copy(bikeGrips[i]);
          hint.set(side*.30,0,-1);
        }else{
          const push=side<0&&s.grounded&&!s.grinding?drive*(.5-.5*Math.cos(cadence)):0;
          l.foot.position.set(side*.007+.19*push,.102+.19*lift+.16*Math.abs(Math.sin(roll))-.092*push,-side*.219+.42*push*Math.sin(cadence));
          l.foot.rotation.set(-.09*push,1.28+side*.14-.86*push,-.13*bank,'YXZ');
          if(!snow&&!air&&!down){
            // Non-pushing feet share the board basis, including bank and
            // manual. Release only the rear sole for the street push.
            point.set(side*.007,.095,-side*.219).applyQuaternion(board.quaternion).add(board.position);
            l.foot.position.lerp(point,1-push);
            q.copy(board.quaternion).multiply(axesTurn.setFromEuler(euler.set(0,1.28+side*.14,0)));
            l.foot.quaternion.slerp(q,1-push);
          }
          if(air&&!snow){
            // The leading foot flicks past the rail and returns as the grip
            // tape faces up. A Shuvit lifts the rear foot over the rotating tail.
            const flick=Math.abs(Math.sin(roll*.5)),scoop=Math.abs(Math.sin(s.boardYaw||0));
            l.foot.position.y+=.08*flick+(side<0?.12:.06)*scoop;
            l.foot.position.x+=(side>0?-.15*Math.sign(roll)*flick:.07*scoop);
            l.foot.rotation.x+=side*.24*flick;
          }
          hint.set(-1+.40*bank,0,-side*.22);
          const spread=.12*Number(air)+.12*Number(!!s.grinding);
          hand.set(side*(.377+spread+.13*manual)+.10*bank,.915-.27*load+.19*Number(air)+.15*manual-side*.16*bank,-side*(.276+.12*spread));
          if(snow){
            l.foot.position.set(0,.052,-side*.265).applyQuaternion(board.quaternion).add(board.position);
            l.foot.quaternion.copy(board.quaternion).multiply(q.setFromEuler(euler.set(0,1.45-side*.22,0)));
            if(air&&trickPose>.01){
              // Fold the knee above the edge instead of through the deck.
              hint.set(-1,.62*trickPose,-side*(.63+.20*trickPose)).applyQuaternion(board.quaternion);
              if(side===grabbingSide(s.trickId)){
                hand.lerp(boardGrip(s.trickId,point),trickPose);
              }else{
                hand.lerp(point.set(s.trickId===5?-.52:.05,shoulder.y+.25,-side*.64),trickPose);
              }
            }
          }
          if(handCarry){
            l.foot.position.set(side*.126,.019,side*.04);l.foot.rotation.set(0,-side*.12,0);
            hand.set(side>0?.315:-.247,side>0?1.03:.862,side>0?-.196:-.065);
            hint.set(side*.12,0,-1);
          }
          aim.subVectors(hand,shoulder);if(aim.lengthSq()>.546*.546)hand.copy(shoulder).add(aim.setLength(.546));
        }
        if(down>0){
          if(!snow)l.foot.position.lerp(point.set(side*(bike?.22:.18),bike?.43:.20,-side*.16),.72*down);
          // One forearm braces, the other folds toward the sternum.
          point.set(side*(side===fallSide?.38:.15),side===fallSide?.39:.26,-.20).applyMatrix4(body.matrix);
          hand.lerp(point,.88*down);
        }
        ankle.set(0,.085,.01).applyQuaternion(l.foot.quaternion).add(l.foot.position);
        point.copy(ankle);
        ik.solve(l.thigh,l.shin,h,ankle,hint,knee,body,true);
        if(!snow&&!bike)l.foot.position.add(ankle.sub(point));
        // A side stance needs outward elbows along the deck. A forward
        // stance pole would line up with a reaching arm and flip the elbow.
        if(board&&!handCarry)hint.set(.50,-.40,-side*.90);
        else hint.set(side*.62,-.23,.78);
        const grasp=bike?1-Math.min(1,Math.abs(Math.sin((s.barSpin||0)*.5))*2.5):
          handCarry&&side>0?1:snow&&air&&side===grabbingSide(s.trickId)?trickPose:0;
        ik.solve(l.arm,l.forearm,shoulder,hand,hint,elbow,body,false,grasp);
        if(wing)wings[i].tip.copy(hand);
      }
      if(down>0){
        tumble.ground(root,s,n,contacts);
        if(board&&!snow){
          // The rider rolls away from the deck. Re-express its slope-space
          // pose in the fallen root's frame so the wheels keep skimming the ground.
          q.copy(root.quaternion).invert();
          board.position.applyQuaternion(deckSurface).add(p).sub(root.position).applyQuaternion(q);
          board.quaternion.premultiply(q.multiply(deckSurface));
        }
      }
      ready=true;
    }
    return {...rider,update,reset(){rider.reset();ready=false;wheelAngle=0;tumble.reset();settle.reset()},
      applyAppearance(look){rider.applyAppearance(look);finish.apply(look)},
      setAtmosphere(info){rider.setAtmosphere(info);finish.setAtmosphere(info)},
      setFittingLighting(strength){rider.setFittingLighting(strength);finish.setFittingLighting(strength)},
      setGhost(opacity,atmosphere){rider.setGhost(opacity,atmosphere);mesh.castShadow=mesh.receiveShadow=false;finish.setGhost(opacity,atmosphere)},
      setShowcase(category){showcase=category},
      focusAnchor(category,target){
        if((category==='skate'||category==='snowboard')&&board)return board.localToWorld(target.set(0,.065,0));
        if(category==='bike'&&cycle)return cycle.frame.localToWorld(target.set(0,.53,0));
        return rider.focusAnchor(category,target);
      }};

  }
  globalThis.ValleyGearModel={create,workshop};
})();
