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

  function tuft(T,f,bone,color,points,radius){
    const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    const segments=8,resolution=5,g=new T.TubeGeometry(curve,segments,radius,resolution);
    const center=new T.Vector3(),v=new T.Vector3(),attr=g.attributes.position;
    for(let i=0;i<=segments;i++){
      const t=i/segments;curve.getPointAt(t,center);
      for(let j=0;j<=resolution;j++){
        const k=i*(resolution+1)+j;
        v.fromBufferAttribute(attr,k).lerp(center,Math.pow(t,1.68));
        attr.setXYZ(k,v.x,v.y,v.z);
      }
    }
    g.computeVertexNormals();f.piece(bone,g,color);g.dispose();
  }

  function thoroughbred(T,f,limbs){
    const trunk=f.bone('horse / barrel'),neck=f.bone('horse / neck',trunk),tail=f.bone('horse / tail',trunk);
    const chestnut=0x804028,coat=0x773922,dark=0x4f291d,hair=0x2b1e1a,lock=0x442c22;
    const leather=0x392723,honey=0x8b522f,brass=0xdbb875,ink=0x201f20,ivory=0xe7d6b2;
    const swept=(b,c,stations,n)=>loft(T,f,b,c,stations,true,n);
    const upright=(b,c,stations,n)=>loft(T,f,b,c,stations,false,n);
    f.treatment('horseHide',()=>swept(trunk,coat,[[-.957,1.115,.001,.004],[-.943,1.116,.115,.115],[-.872,1.131,.207,.218],[-.747,1.165,.261,.32],
      [-.606,1.174,.287,.375],[-.44,1.155,.292,.401],[-.228,1.107,.319,.411],[.013,1.08,.337,.405],
      [.228,1.11,.318,.372],[.398,1.158,.266,.361],[.59,1.191,.292,.35],[.721,1.211,.313,.321],
      [.855,1.204,.278,.29],[.96,1.16,.196,.211],[1.014,1.141,.113,.13],[1.037,1.136,.001,.003]],24));
    // The poll sits above the withers. The cheeks taper into a dark muzzle.
    const curve=[[-.27,-.053,.13,.133],[-.112,-.072,.218,.215],[.067,-.05,.244,.304],
      [.24,-.086,.218,.33],[.401,-.18,.168,.3],[.552,-.269,.132,.242],[.662,-.363,.113,.197],
      [.748,-.431,.098,.144],[.81,-.463,.077,.088],[.841,-.466,.005,.003]];
    f.treatment('horseHide',()=>upright(neck,coat,curve,24));
    f.treatment('horseHide',()=>upright(neck,chestnut,[[.269,-.863,.055,.048],[.314,-.846,.088,.075],[.389,-.805,.096,.096],
      [.48,-.741,.095,.108],[.557,-.684,.121,.135],[.662,-.626,.129,.155],[.739,-.58,.118,.152],
      [.807,-.539,.095,.106],[.843,-.515,.06,.071],[.86,-.504,.001,.001]],22));
    f.oval(neck,0x553733,[0,.291,-.865],[.106,.096,.086],[.6,0,0]);
    f.oval(neck,0x442c29,[0,.257,-.823],[.086,.073,.06],[.68,0,0]);
    f.pipe(neck,0x231918,[[-.075,.27,-.817],[0,.208,-.881],[.075,.27,-.817]],.007);
    for(const d of sides){
      f.treatment('horseHide',()=>f.oval(neck,chestnut,[d*.058,.561,-.598],[.063,.134,.131],[.52,0,0]));
      f.oval(neck,0x714639,[d*.066,.337,-.922],[.034,.027,.014],[.48,-d*.62,-d*.42]);
      f.oval(neck,ink,[d*.068,.338,-.929],[.023,.018,.014],[.48,-d*.62,-d*.42]);
      f.oval(neck,dark,[d*.100,.656,-.716],[.022,.032,.048],[.09,0,-d*.27]);
      f.oval(neck,0x211b1a,[d*.109,.654,-.726],[.021,.021,.032],[0,-d*.42,0],true);
      f.oval(neck,ivory,[d*.119,.665,-.748],[.005,.005,.006]);
      f.pipe(neck,coat,[[d*.105,.674,-.74],[d*.116,.688,-.718],[d*.123,.677,-.682]],.012);
      upright(neck,dark,[[.775,-.47,.032,.04,d*.075],[.838,-.474,.036,.047,d*.091],
        [.895,-.484,.032,.041,d*.103],[.958,-.503,.019,.022,d*.113],[.988,-.517,.002,.004,d*.117]],10);
      f.oval(neck,hair,[d*.105,.899,-.513],[.021,.063,.012],[-.33,-d*.13,-d*.20]);
      // Leather cheek pieces, browband, bit and brass fasteners.
      f.pipe(neck,leather,[[d*.086,.82,-.432],[d*.134,.677,-.606],[d*.128,.55,-.692],[d*.091,.354,-.814]],.013);
      f.pipe(neck,leather,[[-d*.009,.729,-.766],[d*.083,.737,-.71],[d*.122,.73,-.615],[d*.123,.705,-.571]],.013);
      f.pipe(neck,leather,[[-d*.009,.407,-.909],[d*.079,.403,-.86],[d*.099,.406,-.785],[d*.043,.41,-.722]],.017);
      f.oval(neck,brass,[d*.136,.555,-.698],[.009,.014,.011],null,true);
      f.oval(neck,brass,[d*.109,.349,-.805],[.011,.024,.025],null,true);
      f.oval(neck,hair,[d*.12,.349,-.805],[.006,.016,.016]);
    }
    upright(neck,ivory,[[.409,-.892,.013,.008],[.493,-.842,.018,.01],[.564,-.812,.013,.009,.007],
      [.624,-.784,.026,.012],[.682,-.758,.031,.014],[.735,-.733,.022,.012],[.768,-.709,.005,.009]],12);
    f.treatment('horseHair',()=>{
      upright(neck,hair,[[.233,.232,.027,.042],[.339,.195,.052,.086],[.48,.107,.071,.086],
        [.64,-.086,.067,.098],[.786,-.286,.062,.13],[.866,-.471,.057,.092],[.873,-.529,.014,.014]]);
      // The hair roots follow the crest. Each tapered lock drapes over
      // the actual cross-section of the neck, rather than ending as a tube.
      for(let i=0;i<68;i++){
        const t=i/67,d=i%4?1:-1,points=[];
        for(let j=0;j<=6;j++){
          const v=j/6,y=.33+.48*t-(.173+.044*Math.cos(i*1.7))*v*v;
          const k=curve.findIndex(p=>p[0]>=y),a=curve[k-1],b=curve[k];
          const u=(y-a[0])/(b[0]-a[0]),w=a[2]+(b[2]-a[2])*u,h=a[3]+(b[3]-a[3])*u;
          const angle=v*(1.27+.12*Math.sin(i*2.1));
          const offset=.039-.021*v+.008*Math.cos(i*.62+v*1.7);
          points.push([d*(w+offset)*Math.sin(angle),y,a[1]+(b[1]-a[1])*u+(h+offset)*Math.cos(angle)]);
        }
        tuft(T,f,neck,i%5?hair:lock,points,(.029-.01*t)*(i%5?.99:.49));
      }
      for(let i=-3;i<=3;i++)tuft(T,f,neck,i===1?lock:hair,[[i*.017,.85,-.49],[i*.019,.861,-.589],
        [i*.013+.009,.813,-.68],[.022+i*.011,.74+.019*Math.sin(i),-.758]],.016);
      swept(tail,hair,[[-.086,.008,.036,.046],[.078,.018,.076,.094],[.201,-.132,.083,.135],
        [.283,-.405,.096,.195],[.377,-.69,.064,.14],[.448,-.81,.007,.037]]);
      for(let i=-12;i<=12;i++)tuft(T,f,tail,i%4?hair:lock,[[.006*i,.02,0],[.008*i,-.045,.175],
        [.009*i,-.377,.31],[.010*i,-.60,.38+.068*Math.cos(i)],[.011*i+.024,-.916+.096*Math.sin(i),.466+.068*Math.cos(i)]],i%4?.027:.018);
    });
    // Pad, woven blanket with bound edges, contoured saddle and leather boots.
    for(const l of limbs){
      const d=l.side;
      f.oval(trunk,0x204546,[d*.261,1.316,-.007],[.069,.225,.437],[0,0,-d*2.59]);
      for(const y of [1.166,1.21])f.pipe(trunk,y<1.2?ivory:0xc16d3a,[[d*.325,y+.027,-.24],[d*.375,y,-.04],[d*.342,y+.024,.206],[d*.30,y+.06,.28]],.012);
      f.oval(trunk,honey,[d*.208,1.428,.024],[.067,.167,.32],[-.17,0,d*.691]);
      f.pipe(trunk,leather,[[d*.137,1.548,-.15],[d*.308,1.33,-.162],[d*.348,1.07,-.208],[d*.297,.883,-.21],[d*.204,.76,-.217],[0,.673,-.212]],.027);
      f.oval(trunk,brass,[d*.31,1.365,.171],[.011,.024,.025],null,true);
      f.oval(l.foot,ink,[0,.01,-.044],[.064,.025,.154]);
      f.oval(l.foot,leather,[0,.036,-.053],[.059,.049,.137]);
      f.oval(l.foot,leather,[0,.103,.008],[.082,.115,.089]);
      f.oval(l.shin,leather,[0,.313,.007],[.089,.164,.086]);
      f.oval(l.shin,0x67412c,[0,.216,.006],[.083,.018,.086]);
      f.pipe(l.foot,brass,[[0,.163,-.087],[d*.069,.078,-.089],[d*.063,.008,-.089],[0,-.006,-.089],[-d*.067,.009,-.089],[-d*.067,.077,-.089],[0,.163,-.087]],.008,true);
      l.rein=f.bone('leather rein '+d);l.stirrup=f.bone('stirrup strap '+d);
      f.bar(l.rein,leather,[0,0,0],[0,1,0],.008);f.bar(l.stirrup,honey,[0,0,0],[0,1,0],.014);
    }
    f.oval(trunk,leather,[0,1.487,0],[.268,.103,.35]);
    f.oval(trunk,honey,[0,1.571,.239],[.218,.129,.073],[-.64,0,0]);
    f.oval(trunk,honey,[0,1.553,-.255],[.172,.104,.058],[.26,0,0]);
    const legs=[];
    f.treatment('horseHide',()=>{
      for(const rear of [false,true])for(const d of sides){
        const name=(rear?'hind':'fore')+' '+d+' / ',a=f.bone(name+'muscle'),b=f.bone(name+'forearm'),c=f.bone(name+'cannon'),hoof=f.bone(name+'hoof');
        upright(a,coat,[[-.31,.017,.012,.025],[-.245,0,.089,.137],[-.098,0,.13,.192],
          [.183,0,.15,rear?.232:.195],[.41,.006,.135,.172],[.688,0,.12,.151],[.94,0,.091,.099],[1.11,0,.045,.052],[1.16,0,.003,.004]]);
        upright(b,rear?coat:chestnut,[[-.18,0,.006,.009],[-.083,0,.078,.081],[.107,0,.087,.106],
          [.297,-.007,.083,.101],[.728,0,.049,.055],[.931,0,.047,.058],[1.061,0,.039,.039],[1.109,0,.002,.002]]);
        upright(c,dark,[[-.115,0,.003,.004],[-.047,0,.055,.063],[.063,0,.052,.067],
          [.21,0,.036,.046],[.674,0,.031,.041],[.936,0,.05,.054],[1.04,0,.038,.047],[1.09,0,.001,.004]],12);
        f.oval(hoof,(rear&&d<0)||(!rear&&d>0)?ivory:dark,[0,.138,.006],[.051,.09,.056],[.43,0,0]);
        upright(hoof,0x443a34,[[.002,-.038,.001,.002],[.003,-.038,.069,.085],[.016,-.038,.07,.086],[.089,-.021,.054,.066],[.106,-.018,.047,.052],[.107,-.018,.003,.003]],12);
        legs.push({rear,d,a,b,c,hoof});
      }
    });
    return {trunk,neck,tail,legs};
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
    const steed=horse?thoroughbred(T,f,limbs):null,deck=surf?surfboard(T,f,limbs):null;
    if(climb)climbingKit(T,f,body,limbs);
    if(!horse)for(const {foot} of limbs){
      f.oval(foot,0x192324,[0,.007,-.048],[.053,.022,.131]);
      f.oval(foot,surf?0x303c3c:0xe5aa4a,[0,.036,-.05],[.053,.043,.118]);
      f.oval(foot,0x20272b,[0,.073,.018],[.055,.065,.069]);
      f.oval(foot,0x232829,[0,.029,-.135],[.045,.034,.043]);
      f.pipe(foot,surf?0x287c78:0x252c2b,[[-.048,.043,-.059],[0,.082,-.051],[.048,.043,-.04]],.01);
    }
    const {mesh,finish}=f.finish();
    root.name='Sueshin / '+gear;
    mesh.name=horse?'Copper bay / jumping tack':surf?'Tide / squash tail':'Summit / climbing harness';
    const V=()=>new T.Vector3(),Y=V().set(0,1,0),norm=V(),front=V(),right=V(),axes=new T.Matrix4();
    const aim=V(),hint=V(),hip=V(),knee=V(),ankle=V(),shoulder=V(),elbow=V(),hand=V(),point=V(),end=V(),chord=V(),bend=V();
    const a=V(),b=V(),c=V(),toe=V();
    let ready=false,time=0;
    function link(bone,start,stop,rest=1,planar=false){
      aim.subVectors(stop,start);const distance=Math.max(.0001,aim.length());
      bone.position.copy(start);bone.scale.y=distance/rest;
      if(planar)bone.rotation.x=Math.atan2(aim.z,aim.y);
      else bone.quaternion.setFromUnitVectors(Y,aim.multiplyScalar(1/distance));
    }
    function joint(start,stop,hint,u,v,out){
      chord.subVectors(stop,start);
      const span=Math.max(.0001,chord.length()),d=clamp(span,Math.abs(u-v)+.001,u+v-.001);
      chord.multiplyScalar(1/span);
      const x=(u*u-v*v+d*d)/(2*d);
      bend.copy(hint).addScaledVector(chord,-hint.dot(chord)).normalize();
      out.copy(start).addScaledVector(chord,x).addScaledVector(bend,Math.sqrt(Math.max(0,u*u-x*x)));
    }
    function gallop(s,phase,lean,speed,air){
      const {trunk,neck,tail,legs}=steed;
      const stride=clamp(speed/13),motion=clamp(speed/2),gait=s.horseGait??(speed>8?3:speed>4?2:1);
      const lift=air?clamp((s.airtime??.12)*6)*clamp(1+Math.min(0,s.velocity?.y||0)*.145):0;
      const bob=(.022+.052*stride)*Math.sin(phase*(gait===2?2:1))*motion;
      trunk.position.set(0,bob+.006*Math.sin(time*2.2),.012*Math.cos(phase)*motion);
      neck.position.set(0,1.204,-.592);
      neck.rotation.x=.018*Math.sin(1.75*time)+motion*.076*Math.cos(phase)-.128*stride-.14*lift;
      tail.position.set(0,1.371,.877);tail.rotation.set(-.057-.33*stride-.076*Math.cos(phase),.21*Math.sin(time*2.8),.15*Math.sin(time*4.5));
      // Walk is a four-beat gait, trot uses diagonal pairs and the gallop
      // has a brief all-hooves-off-ground phase between strikes.
      for(const l of legs){
        const {d,rear}=l,pair=d<0?0:1;
        const lag=gait===3?(rear?0:.43)+pair*.135:(rear?0:gait===2?.5:.25)+pair*.5;
        const t=((phase/tau+lag)%1+1)%1,stance=gait===3?.30:gait===2?.46:.62;
        const u=clamp((t-stance)/(1-stance)),swing=Math.sin(pi*u)*motion;
        const travel=t<stance?2*t/stance-1:Math.cos(pi*u);
        const rest=(rear?.605:-.656)+.056*d*(1-motion);
        const sweep=(.245+.342*stride)*travel*motion;
        const x=d*(rear?.182:.16),z=rest+sweep*(1-lift)+(rear?.38:.288)*lift;
        const y=(.153+.125*stride)*swing+(rear?.18:.35)*lift;
        l.hoof.position.set(x,y,z);l.hoof.rotation.x=-.59*swing-.87*lift;
        toe.set(0,.176,.022).applyQuaternion(l.hoof.quaternion).add(l.hoof.position);
        a.set(x,(rear?1.297:1.258)+trunk.position.y,rear?.66:-.609);
        b.set(x,(rear?.925:.877)+.12*swing+.12*lift+trunk.position.y,rear?.491:-.65);
        b.z+=sweep*.215-(rear?.132:.163)*(swing+lift);
        c.set(x,.53+y*.83,rest+sweep*.63+(rear?.148:-.057)+(rear?.08:-.134)*swing+(rear?.19:.022)*lift);
        link(l.a,a,b,1,true);link(l.b,b,c,1,true);link(l.c,c,toe,1,true);
      }
      const fold=.07*(s.charge||0)+.063*(s.impact||0);
      body.position.set(.048*lean,1.641-.37*fold+trunk.position.y+.046*stride*(1+Math.cos(phase))+.046*lift,.044-.09*stride);
      body.rotation.set(-.132-.42*stride-.191*lift-2.1*fold,-.09*lean,-.296*lean,'YXZ');
      head.rotation.set(-.103-.058*stride,-.219*lean,-.16*lean,'YXZ');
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
      if(horse)gallop(s,phase,lean,speed,air);
      if(surf){
        root.rotateZ(-.19*lean);
        const crouch=clamp(.23+.3*Math.abs(lean)+.34*load+.44*grab);
        body.position.set(.23*lean*(1-paddle),(.878-.338*crouch)*(1-paddle)+.194*paddle,.099+.144*paddle);
        body.rotation.set(-.27-.24*crouch+(-1.161+.24*crouch)*paddle,1.05*(1-paddle),-.225*lean*(1-paddle),'YXZ');
        head.rotation.set(-.047-.41*paddle,.226*(1-paddle)-.32*lean,-.17*lean,'YXZ');
      }
      const detached=climb?orientClimber(s,lean,load):0;
      rider.breathe(s,dt);body.updateMatrix();
      head.position.set(0,.624,-.01).applyMatrix4(body.matrix);rider.blinkEyes(s);
      for(const l of limbs){
        const d=l.side;
        hip.set(d*.096,.013,0).applyMatrix4(body.matrix);
        shoulder.set(d*.186,.402,-.008).applyMatrix4(body.matrix);
        if(horse){
          l.foot.position.set(d*.376,.967+steed.trunk.position.y,-.092);l.foot.rotation.set(.103,-d*.166,0);
          hint.set(d*.739,0,-1);
          hand.set(d*.173,1.723+steed.trunk.position.y,-.454-.174*clamp(speed/12));
          point.set(d*.124,.349,-.805).applyQuaternion(steed.neck.quaternion).add(steed.neck.position).add(steed.trunk.position);
          link(l.rein,point,hand);
          point.set(0,.163,-.087).applyQuaternion(l.foot.quaternion).add(l.foot.position);
          link(l.stirrup,point,end.set(d*.263,1.391,-.16).add(steed.trunk.position));
        }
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
        // During a lateral dyno, release the trailing foot before the leg
        // reaches full extension. Preserve the boot-to-ankle offset.
        if(climb){
          aim.subVectors(ankle,hip);
          if(aim.lengthSq()>.862**2){
            point.copy(hip).add(aim.setLength(.862)).sub(ankle);
            ankle.add(point);l.foot.position.add(point);
          }
        }
        joint(hip,ankle,hint,.427,.436,knee);link(l.thigh,hip,knee,.427);link(l.shin,knee,ankle,.436);
        aim.subVectors(hand,shoulder);
        if(aim.lengthSq()>.546**2)hand.copy(shoulder).add(aim.setLength(.546));
        hint.set(d*.592,-.397,.787);
        joint(shoulder,hand,hint,.284,.264,elbow);link(l.arm,shoulder,elbow,.284);link(l.forearm,elbow,hand,.264);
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
