/* Three original coastal courses. Distances, depths, wall heights and offsets are in metres. */
(() => {
  'use strict';
  const park=window.ParkSports ||= {};
  const PI=Math.PI, clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const mix=(a,b,t)=>a+(b-a)*t;
  const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
  const rng=n=>{const k=Math.sin(n*78.233+37.719)*43758.5453;return k-Math.floor(k)};
  const bank=d=>2.7*Math.sin(d*.046-.8)+1.15*Math.sin(d*.103+.51);
  const routeDive={
    id:'10',title:'珊瑚听湾',english:'Coral Observatory',sportName:'潜水',discipline:'水下声标巡检',
    length:170,color:'#9de4d5',keyColor:'#187a78',cruise:3.45,medals:[430,920],
    action:'下潜',goal:'声标记录',feature:'beacon',
    intro:'穿过礁石和鱼群，在声标前调好深度，发出声呐脉冲，带回六段海底记录。',
    detail:'白环中心是声标。左右调整横向位置，↑下潜、↓上浮，接近环时按空格扫描。水面附近可以补气，X 踢蹼冲刺会多消耗空气。',
    startHint:'先下潜至 5 米，接近第一枚白环时按扫描。',
    controls:{fast:'下潜',brake:'上浮',primary:'扫描',secondary:'踢蹼'},
    layout:[['beacon',19,0],['beacon',45,-3.1],['beacon',70,2.9],['beacon',94,1.25],['beacon',119,-2.8],['beacon',147,1.15]]
  };
  const depths=[5,7.1,9.6,6.2,8.2,4.2];
  const routeSurf={
    id:'11',title:'白沫右肩',english:'Right Point',sportName:'冲浪',discipline:'浪肩走线',
    length:310,color:'#a1e8dc',keyColor:'#18746d',cruise:7.6,medals:[500,1000],
    action:'压板',goal:'浪门',feature:'wavegate',
    intro:'沿着右手浪的白沫边缘追浪，在橙色浮标之间穿行，借浪肩的能量做回切。',
    detail:'左右切向浪肩，观察橙色双浮标。↑压板提速，↓收板稳身。空格泵板加速，在白沫边蓄好浪能后按 X 回切。',
    startHint:'追随橙色浮标，滑上白沫旁的浪肩。',
    controls:{fast:'压板',brake:'收板',primary:'泵板',secondary:'回切'},
    layout:[34,76,117,159,201,244,282].map(d=>['wavegate',d,bank(d)+1.2])
  };
  const routeClimb={
    id:'12',title:'赤湾岩针',english:'Ember Spire',sportName:'攀岩',discipline:'海崖先锋攀登',
    length:18,color:'#f1c99a',keyColor:'#9b553b',cruise:1,medals:[850,1650],
    action:'探身',goal:'抓点',feature:'handhold',
    intro:'沿着赤色海崖向上攀登。看清发亮的下一枚岩点，移到它下方，再伸手抓牢。',
    detail:'左右移动并对准下一抓点，空格伸手。↑探身扩大抓取范围，也会更耗握力。按住↓在岩点上休息，X 镁粉可快速回握力。',
    startHint:'对准发亮的抓点，按伸手向上攀。',
    controls:{fast:'探身',brake:'休息',primary:'伸手',secondary:'镁粉'},
    layout:[[1.2,0],[2.55,-.85],[3.85,-1.68],[5.3,-.46],[6.75,.82],[8.2,1.72],[9.55,.51],[11.1,-.74],[12.65,-1.6],[14.1,-.35],[15.45,1],[16.8,1.56],[18,.47]].map(([d,x])=>['handhold',d,x])
  };
  const routeById={dive:routeDive,surf:routeSurf,climb:routeClimb};
  function stageAt(s) {return s.features[s.next]}
  function newRun(s) {
    const route=routeById[s.sport];
    s.distance=0;s.time=0;s.x=0;s.vx=0;s.lean=0;s.speed=route.cruise;s.next=0;
    s.coast={depth:4.2,diveVelocity:0,air:1,boost:0,cool:0,echo:0,refloat:0,returning:false,
      energy:.52,edge:0,cut:0,turn:1,grip:1,reach:null,chalk:0,aim:false};
    if(!s.features?.length) s.features=route.layout.map(([type,d,x],i)=>({id:s.sport+i,type,d,x,done:false}));
    s.features.forEach((f,i)=>{f.done=false;if(s.sport==='dive')f.depth=depths[i]});
    if(s.sport==='climb')s.speed=0;
  }
  function grade(s,label,base,goal,emit) {
    s.chain=Math.min(5,(s.chain||0)+1);s.maxChain=Math.max(s.maxChain||0,s.chain);
    const pts=Math.round(base*(1+.2*(s.chain-1)));s.score+=pts;if(goal)s.goals++;
    emit('score',label,pts);
  }
  function fail(s,msg,emit) {s.chain=0;emit('miss',msg,0)}
  function end(s,emit){s.distance=s.length;s.mode='finished';s.speed=0;emit('finish','',0)}
  function inputTick(s,input,dt,limit,agility,grip) {
    s.time+=dt;
    const steer=Number(!!input.right)-Number(!!input.left);
    s.lean=mix(s.lean,steer,Math.min(1,dt*5));
    s.vx=mix(s.vx,steer*agility,Math.min(1,dt*grip));
    s.x=clamp(s.x+s.vx*dt,-limit,limit);
    const st=s.coast;st.cool=Math.max(0,st.cool-dt);st.boost=Math.max(0,st.boost-dt);st.echo=Math.max(0,st.echo-dt);st.chalk=Math.max(0,st.chalk-dt);
    return steer;
  }
  function diveTick(s,input,dt,emit){
    const st=s.coast;
    inputTick(s,input,dt,7.7,3.6,3.4);
    if(st.returning){
      s.speed=0;st.diveVelocity=input.brake?-2.85:-1.15;st.depth=Math.max(.55,st.depth+st.diveVelocity*dt);
      s.x=mix(s.x,0,Math.min(1,dt*2));
      if(st.depth<=1.1)end(s,emit);return;
    }
    const drift=s.weather==='snowfall'?.68:s.weather==='flurry'?.32:0;
    s.x=clamp(s.x+dt*drift*Math.sin(s.distance*.047+s.time*.15),-7.7,7.7);
    const rising=st.refloat>0;
    const v=rising?-3.8:(Number(!!input.fast)-Number(!!input.brake))*2.85;
    st.diveVelocity=mix(st.diveVelocity,v,Math.min(1,4*dt));
    st.depth=clamp(st.depth+st.diveVelocity*dt,.55,12);
    if(st.depth<1.65)st.air=Math.min(1,st.air+dt*.12);
    else st.air=Math.max(0,st.air-dt*(.0072+.00032*st.depth+(st.boost>0?.012:0)));
    if(st.air<=0&&!rising){st.refloat=1;s.chain=0;emit('miss','空气见底，自动返浅水补气',0)}
    if(rising&&st.depth<1.5){st.refloat=0;st.air=.42}
    const target=st.refloat?1.25:routeDive.cruise+(st.boost>0?2.85:0);
    s.speed=mix(s.speed,target,Math.min(1,dt*3));s.distance=Math.min(s.length,s.distance+s.speed*dt);
    let f=stageAt(s);
    while(f&&s.distance>f.d+3.6){fail(s,'游过了声标',emit);f.done=true;f.outcome='miss';s.next++;f=stageAt(s)}
    if(s.distance>=s.length-1){st.returning=true;s.distance=s.length-1;emit('jump','到达归航索，沿绳上浮',0)}
  }
  function diveAction(s,kind,emit){
    const st=s.coast;if(st.refloat||st.returning)return;
    if(kind==='secondary'){
      if(st.boost>0||st.cool>0||st.air<.075)return;
      st.boost=1.45;st.cool=2.1;st.air-=.032;emit('jump','踢蹼加速',0);return;
    }
    if(kind!=='primary'||st.echo>.31)return;
    st.echo=.65;const f=stageAt(s);
    if(!f||Math.abs(s.distance-f.d)>4.1){emit('jump','脉冲发出，继续接近白环',0);return}
    if(Math.abs(s.x-f.x)>1.9 || Math.abs(st.depth-f.depth)>1.55){emit('miss','横向或深度偏离声标',0);return}
    f.done=true;f.outcome='hit';s.next++;grade(s,'记录水下声标',140,true,emit);
  }
  function surfTick(s,input,dt,emit){
    const st=s.coast,steer=inputTick(s,input,dt,8.5,5.7,4.7);
    const gap=Math.abs(s.x-(bank(s.distance)+1.20));
    st.edge=1-smooth(1.05,4.2,gap);st.energy=clamp(st.energy+dt*(st.edge*.094-.018),0,1);
    st.cut=Math.max(0,st.cut-dt);if(st.cut>.02)s.x-=Math.sin(st.cut*PI/.72)*st.turn*1.35*dt;
    let target=5.05+st.edge*3.0+(input.fast?2.3:0)+(st.boost>0?3.3:0);
    if(input.brake)target*=.69;
    s.speed=mix(s.speed,target,Math.min(1,dt*2.4));s.distance=Math.min(s.length,s.distance+s.speed*dt);
    const f=stageAt(s);if(f&&s.distance>=f.d) {
      f.done=true;s.next++;const inside=Math.abs(s.x-f.x)<=2.25;
      f.outcome=inside?'hit':'miss';
      if(inside)grade(s,'穿过双浮标',95+Math.round(Math.abs(steer)*10),true,emit);
      else fail(s,'错过浪门',emit);
    }
    if(s.distance>=s.length)end(s,emit);
  }
  function surfAction(s,kind,emit){
    const st=s.coast;if(st.cool>0)return;
    if(kind==='primary'){st.boost=1.25;st.cool=1.6;emit('jump','泵板追浪',0);return}
    if(kind!=='secondary')return;
    if(st.edge<.42||st.energy<.40){emit('miss','靠近浪肩积攒浪能',0);return}
    st.cool=1.15;st.cut=.72;st.turn=s.lean>=0?1:-1;st.energy-=.40;
    grade(s,'浪肩回切',95,false,emit);
  }
  function climbTick(s,input,dt,emit){
    const st=s.coast,r=st.reach;
    s.time+=dt;st.chalk=Math.max(0,st.chalk-dt);st.cool=Math.max(0,st.cool-dt);
    st.aim=!!input.fast;
    const steer=Number(!!input.right)-Number(!!input.left);
    s.lean=mix(s.lean,steer,Math.min(1,dt*6));
    if(r){
      r.t=Math.min(1,r.t+dt/.46);const ease=smooth(0,1,r.t);
      s.x=mix(r.fromX,r.toX,ease);s.distance=mix(r.fromD,r.toD,ease);s.speed=(r.toD-r.fromD)*Math.sin(PI*r.t)*3.4;
      if(r.t>=1){
        st.reach=null;const f=stageAt(s);f.done=true;f.outcome='hit';s.next++;
        grade(s,'抓稳岩点',105,true,emit);if(!stageAt(s))end(s,emit);
      }
      return;
    }
    s.speed=0;const resting=!!input.brake;
    const move=steer*(resting?.6:1.95);s.x=clamp(s.x+move*dt,-3.3,3.3);
    st.grip=clamp(st.grip+dt*(resting?.23:Math.abs(move)>.01?-.035:st.aim?-.036:.045),.015,1);
  }
  function climbAction(s,kind,emit){
    const st=s.coast;if(st.reach||st.cool>0)return;
    if(kind==='secondary'){
      if(st.chalk>0)return;st.chalk=5;st.grip=Math.min(1,st.grip+.35);emit('jump','双手补镁粉',0);return;
    }
    const f=stageAt(s);if(kind!=='primary'||!f)return;
    if(st.grip<.14){emit('miss','握力不足，按住休息或用镁粉',0);st.cool=.35;return}
    if(Math.abs(s.x-f.x)>(st.aim?1.21:.77)){
      st.grip=Math.max(.015,st.grip-.085);st.cool=.30;fail(s,'抓点偏远，先横移对准',emit);return
    }
    st.grip=Math.max(.015,st.grip-(st.aim?.143:.10));st.reach={t:0,fromX:s.x,fromD:s.distance,toX:f.x,toD:f.d};
  }
  const side=(a,b,t=.85)=>Math.abs(a-b)<t?'正前方':b<a?'左侧':'右侧';
  function status(s){
    const st=s.coast,f=stageAt(s);
    if(s.sport==='dive'){
      const close=f&&Math.abs(f.d-s.distance)<4.1,aligned=close&&Math.abs(s.x-f.x)<1.9&&Math.abs(st.depth-f.depth)<1.55;
      const zone=s.distance<52?'浅礁':s.distance<130?'礁谷':'归航';
      return {motion:s.mode==='finished'?'已出水':st.returning?'沿索上浮':st.refloat?'自动上浮':st.boost>0?'踢蹼推进':zone+' · 水深 '+st.depth.toFixed(1)+' m',
        next:s.mode==='finished'?'浮标归航':st.returning?'按住上浮，加快出水':!f?'向终点浮标索归航':aligned?'现在扫描！':side(s.x,f.x)+'声标 · 深 '+f.depth.toFixed(1)+' m · '+Math.max(0,Math.ceil(f.d-s.distance))+' m',
        label:'空气',value:Math.round(st.air*100)+'%',meter:st.air};
    }
    if(s.sport==='surf')return {motion:s.mode==='finished'?'抵达海湾':st.cut>0?'浪肩回切':st.boost>0?'泵板加速':s.distance<15?'起乘追浪':!f?'回湾滑行':st.edge>.6?'贴浪滑行':'追赶浪肩',
      next:f?side(s.x,f.x)+'浪门 · '+Math.ceil(f.d-s.distance)+' m':s.mode==='finished'?'已通过终点':'滑过终点浮标',
      label:'浪能',value:Math.round(st.energy*100)+'%',meter:st.energy};
    return {motion:s.mode==='finished'?'已登顶':st.reach?'伸手攀升':st.aim?'探身':s.distance<5?'登上岩肩':s.distance<13?'腰壁横移':'顶段攀升',
      next:!f?'登顶':st.reach?'正在移向抓点':st.grip<.14?'先休息或使用镁粉':Math.abs(s.x-f.x)<(st.aim?1.21:.77)?'已对准 · 现在伸手':(f.x<s.x?'向左':'向右')+'横移 · '+Math.abs(f.x-s.x).toFixed(1)+' m',
      label:'握力',value:Math.round(st.grip*100)+'%',meter:st.grip};
  }

  // One instanced draw for each repeated kind of reef, hold, buoy or coastal prop.
  function parts(T,root){
    const geo={
      orb:new T.SphereGeometry(1,12,9),stone:new T.IcosahedronGeometry(1,0),
      reef:new T.IcosahedronGeometry(1,1),tube:new T.CylinderGeometry(1,1,1,9),
      taper:new T.ConeGeometry(1,1,8),box:new T.BoxGeometry(1,1,1),ring:new T.TorusGeometry(1,.055,7,32)
    };
    const materials=new Map(), up=new T.Vector3(0,1,0), a=new T.Vector3(), b=new T.Vector3(), rod=new T.Vector3();
    const temp=new T.Object3D(),color=new T.Color(),bins=new Map(),slices=[];
    let sliceLength=0,thinStems=false;
    function enableSlices(size,useTwigs=false){sliceLength=size;thinStems=useTwigs}
    function bucket(type,glow,z){
      const sector=sliceLength?Math.floor(-z/sliceLength):0,key=type+(glow?'*':'')+'/'+sector;
      if(!bins.has(key))bins.set(key,{type,glow,sector,items:[]});return bins.get(key).items;
    }
    function showSlices(distance,behind,ahead){
      for(const slice of slices)slice.mesh.visible=slice.end>=distance-behind&&slice.start<=distance+ahead;
    }
    function mat(c,glow=false){const key=c+(glow?'*':'');if(!materials.has(key)){
      materials.set(key,glow?new T.MeshBasicMaterial({color:c}):new T.MeshLambertMaterial({color:c,flatShading:true}));}return materials.get(key)}
    function group(parent=root){const g=new T.Group();parent.add(g);return g}
    function shape(parent,type,c,p,scale,rot=[0,0,0],glow=false){
      const mesh=new T.Mesh(geo[type],mat(c,glow));mesh.position.set(...p);mesh.scale.set(...scale);mesh.rotation.set(...rot);parent.add(mesh);return mesh;
    }
    function rodPose(mesh,start,end,r){
      a.fromArray(start);b.fromArray(end);rod.subVectors(b,a);mesh.position.copy(a).addScaledVector(rod,.5);
      mesh.quaternion.setFromUnitVectors(up,rod.normalize());mesh.scale.set(r,a.distanceTo(b),r);return mesh;
    }
    function bar(parent,c,start,end,r,type='tube'){
      const mesh=new T.Mesh(geo[type],mat(c));parent.add(mesh);return rodPose(mesh,start,end,r);
    }
    function batch(type,c,p,scale,rot=[0,0,0],glow=false){
      temp.position.set(...p);temp.scale.set(...scale);temp.rotation.set(...rot);temp.updateMatrix();
      bucket(type,glow,p[2]).push([temp.matrix.clone(),c]);
    }
    function stem(c,start,end,r,type='tube',glow=false){
      rodPose(temp,start,end,r);temp.updateMatrix();
      const tiny=type==='tube'&&thinStems&&r<=.079;
      if(tiny&&!geo.twig)geo.twig=new T.CylinderGeometry(1,.9,1,5,1,true);
      bucket(tiny?'twig':type,glow,temp.position.z).push([temp.matrix.clone(),c]);
    }
    function flush(overrides={}){
      for(const {type,glow,sector,items} of bins.values()){
        const mesh=new T.InstancedMesh(type==='tidalRock'?geo.reef:geo[type],overrides[type]||mat('#ffffff',glow),items.length);
        items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,color.set(c))});mesh.computeBoundingSphere();root.add(mesh);
        if(sliceLength)slices.push({mesh,start:sector*sliceLength-5,end:(sector+1)*sliceLength+5});
      }bins.clear();
    }
    return {T,group,shape,bar,rodPose,batch,stem,flush,enableSlices,showSlices,mat,geo};
  }

  function climbingGlove(T){
    const base=new T.SphereGeometry(1,10,7).toNonIndexed(),pos=[],norm=[],source=base.attributes.position,unitNormal=base.attributes.normal;
    function piece(cx,cy,cz,sx,sy,sz){
      for(let i=0;i<source.count;i++){
        pos.push(cx+source.getX(i)*sx,cy+source.getY(i)*sy,cz+source.getZ(i)*sz);
        const x=unitNormal.getX(i)/sx,y=unitNormal.getY(i)/sy,z=unitNormal.getZ(i)/sz,k=1/Math.hypot(x,y,z);norm.push(x*k,y*k,z*k);
      }
    }
    piece(0,-.002,0,.068,.075,.041);piece(-.061,.005,-.010,.029,.052,.027);
    for(let j=0;j<4;j++)piece(-.043+j*.028,.060+.012*Math.sin(j),-.013,.018,.045-.006*Math.abs(j-1),.021);
    base.dispose();const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('normal',new T.Float32BufferAttribute(norm,3));return geo;
  }

  function body(P,kind){
    const g=P.group(), chest=P.group(g);
    const dive=kind==='dive',surf=kind==='surf',suit=dive?'#17686a':surf?'#126877':'#d86c43', ribs='#183a43',skin='#cb916e';
    const blob=(par,c,p,size,rot)=>P.shape(par,'orb',c,p,size,rot);
    blob(chest,ribs,[0,.97,0],[.238,.315,.152]);blob(chest,suit,[0,1.125,.012],[.241,.22,.159]);
    blob(chest,dive?'#ced75c':'#efb65f',[-.13,1.19,.109],[.042,.11,.043]);
    blob(chest,skin,[0,1.455,-.01],[.125,.161,.119]);blob(chest,dive?'#203a43':surf?'#3e302d':'#ffb854',[0,1.536,.006],[.136,.102,.13]);
    if(dive){
      P.shape(chest,'box','#15333e',[0,1.474,-.113],[.235,.092,.05]);
      P.shape(chest,'box','#a9ebde',[0,1.48,-.143],[.186,.056,.016]);
      for(const s of [-1,1]){
        P.shape(chest,'tube','#abbec1',[s*.094,1.04,.182],[.078,.48,.078]);blob(chest,'#dbe1cf',[s*.094,1.285,.182],[.077,.053,.077]);
      }
      P.bar(chest,'#1c323d',[.095,1.31,.18],[.158,1.43,.03],.025);
    }
    if(kind==='climb'){
      blob(chest,'#f5d787',[0,1.57,-.066],[.139,.050,.114]);
      P.shape(chest,'box','#5c866f',[0,.78,.12],[.18,.16,.10]);
      P.bar(chest,'#e4bd62',[-.18,.77,.038],[.18,.77,.038],.026);
    }
    const arms=[],legs=[],gloves=[],boots=[],chalkLevel={value:0};
    let glove,gloveGeometry;
    if(kind==='climb'){
      gloveGeometry=climbingGlove(P.T);
      glove=new P.T.MeshStandardMaterial({color:'#56534a',roughness:.96,metalness:0});
      glove.onBeforeCompile=sh=>{
        sh.uniforms.chalkLevel=chalkLevel;
        sh.vertexShader='varying vec3 leather;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nleather=position*vec3(13.,10.,16.);');
        sh.fragmentShader='varying vec3 leather;uniform float chalkLevel;\n'+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
          float ridges=.5+.5*cos(leather.x*24.);
          float pore=fract(sin(dot(floor(leather.xy*71.),vec2(14.4,68.1)))*20418.);
          float chalk=smoothstep(.14,.81,leather.y+.22*ridges+.14*pore)*(.32+.55*chalkLevel);
          diffuseColor.rgb*=.85+.13*ridges+.07*pore;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.73,.64),chalk);`);
      };
    }
    for(const side of [-1,1]){
      arms.push([P.bar(g,suit,[0,0,0],[0,1,0],.068),P.bar(g,dive?ribs:skin,[0,0,0],[0,1,0],.052)]);
      legs.push([P.bar(g,ribs,[0,0,0],[0,1,0],.095),P.bar(g,surf?skin:'#345460',[0,0,0],[0,1,0],.063)]);
      if(glove){
        const hand=new P.T.Mesh(gloveGeometry,glove);hand.scale.x=side;g.add(hand);gloves.push(hand);
      }else gloves.push(blob(g,dive?'#1d3f45':skin,[0,0,0],[.064,.062,.060]));
      boots.push(blob(g,dive?'#d6dc5c':surf?skin:'#354851',[0,0,0],[dive?.103:.078,.052,dive?.242:.112]));
    }
    function pose(s,preview){
      const t=s.time||0,st=s.coast,lean=s.lean||0,stroke=Math.sin(t*5), phase=st.reach?.t||0;
      chalkLevel.value=st.chalk>0?1:.32;
      chest.position.y=surf?-.16+(st.boost>0?.025*Math.sin(t*10):0):0;
      const crouch=surf?.17:0;
      for(let i=0;i<2;i++){
        const side=i?1:-1, sign=side*stroke;
        const shoulder=[side*.184,1.20-crouch,.015],hip=[side*.096,.77-crouch,0];
        let elbow,hand,knee,foot;
        if(dive){
          elbow=[side*.31,1.04,-.15+sign*.08];hand=[side*.26,1.19+sign*.085,-.31];
          knee=[side*.105,.42+sign*.036,.12+sign*.06];foot=[side*.12,.13,.09+sign*.18];
        }else if(surf){
          elbow=[side*.39,.95-crouch+lean*side*.10,.04];hand=[side*.64,.94-crouch+lean*side*.18,-.03];
          knee=[side*.245,.33,-.14];foot=[side*.18,.067,side*.21];
        }else{
          const lifting=i===(s.next%2),reach=lifting?(.15*st.aim+.34*Math.sin(phase*PI)):0;
          elbow=[side*.31,1.25+.052*side,-.14];hand=[side*(.27+reach*.34),1.52+side*.13+reach,-.25];
          knee=[side*.24,.43+side*.11,-.17];foot=[side*.23,.14+side*.12+Math.sin(phase*PI)*.10,-.11];
        }
        P.rodPose(arms[i][0],shoulder,elbow,.069);P.rodPose(arms[i][1],elbow,hand,.052);
        P.rodPose(legs[i][0],hip,knee,.093);P.rodPose(legs[i][1],knee,foot,.061);
        gloves[i].position.set(...hand);boots[i].position.set(foot[0],foot[1],foot[2]+(dive?.10:0));
        boots[i].rotation.x=dive?1.15+.29*sign:0;
      }
      g.rotation.z=lean*(dive?-.18:surf?-.31:-.072);
      if(dive)g.rotation.x=-1.27+.046*Math.cos(t*3.4)+st.diveVelocity*.037;
      if(surf)g.rotation.y=-.71+lean*.15+st.cut*.67*st.turn;
      if(kind==='climb')g.rotation.x=-.12;
    }
    function handsOnly(first){
      chest.visible=!first;
      for(let i=0;i<2;i++){arms[i][0].visible=!first;legs[i][0].visible=legs[i][1].visible=boots[i].visible=!first}
    }
    return {g,pose,handsOnly};
  }

  function surface(T,root,nx,nz,point,palette){
    const positions=[],colors=[],col=new T.Color(),tri=(a,b,c)=>{positions.push(...a.slice(0,3),...b.slice(0,3),...c.slice(0,3));
      for(const v of [a,b,c]){col.set(palette[clamp(Math.floor(v[3]*palette.length),0,palette.length-1)]);colors.push(col.r,col.g,col.b)}};
    const grid=[];
    for(let j=0;j<=nz;j++){const row=[];for(let i=0;i<=nx;i++)row.push(point(i/nx,j/nz,i,j));grid.push(row)}
    for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
      const a=grid[j][i],b=grid[j][i+1],c=grid[j+1][i],d=grid[j+1][i+1];tri(a,b,c);tri(b,d,c);
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
    const mesh=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));root.add(mesh);return mesh;
  }
  const floorAt=(x,d)=>-14.9+1.03*Math.sin(d*.113+x*.03)+.47*Math.cos(x*.32+d*.066)+Math.max(0,Math.abs(x)-8)*.14;
  const wallAt=(x,y)=>-1.38+.17*Math.sin(y*.96+x*.54)+.26*Math.sin(x*1.32-y*.29)+.11*Math.cos(y*2.12+x);
  function cameraPose(ctx,s,p,look,fov){
    const cam=ctx.camera;cam.position.set(...p);cam.up.set(0,1,0);cam.lookAt(...look);
    if(cam.fov!==fov){cam.fov=fov;cam.updateProjectionMatrix()}
  }

  let wavePixels;
  function waterTile(T){
    const n=128;
    if(!wavePixels){
      wavePixels=new Uint8Array(n*n*4);
      const rays=new Float32Array(n*n),wrap=i=>i&(n-1),angle=2*PI;
      // Deposit refracted rays on a periodic plane. Converging rays illuminate the caustic network.
      for(let j=0;j<n*2;j++)for(let i=0;i<n*2;i++){
        const u=(i+.5)/(n*2),v=(j+.5)/(n*2);
        const a=angle*(2*u+v)+.81*Math.sin(angle*(u-2*v));
        const b=angle*(-u+2*v)+.68*Math.cos(angle*(u+v));
        const c=angle*(3*u-2*v)+.67*Math.sin(angle*(u+v));
        const nx=.51*Math.cos(a)-.27*Math.cos(b)+.23*Math.cos(c);
        const nz=.27*Math.cos(a)+.52*Math.cos(b)-.21*Math.cos(c);
        const rx=(u+.095*nx)*n,rz=(v+.095*nz)*n,x=Math.floor(rx),z=Math.floor(rz),tx=rx-x,tz=rz-z;
        rays[wrap(z)*n+wrap(x)]+=(1-tx)*(1-tz);rays[wrap(z)*n+wrap(x+1)]+=tx*(1-tz);
        rays[wrap(z+1)*n+wrap(x)]+=(1-tx)*tz;rays[wrap(z+1)*n+wrap(x+1)]+=tx*tz;
        if(i%2===0&&j%2===0){const p=((j>>1)*n+(i>>1))*4;wavePixels[p]=127+Math.round(nx*98);wavePixels[p+1]=127+Math.round(nz*98)}
      }
      const cells=7,centers=[];
      for(let i=0;i<cells*cells;i++)centers.push([.16+.68*rng(101+i),.16+.68*rng(971+i)]);
      for(let j=0;j<n;j++)for(let i=0;i<n;i++){
        const p=j*n+i,u=(i+.5)/n*cells,v=(j+.5)/n*cells;let m=4,second=5;
        for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++){
          const col=Math.floor(u)+x,row=Math.floor(v)+y,k=((row+cells)%cells)*cells+(col+cells)%cells,center=centers[k];
          const dd=(col+center[0]-u)**2+(row+center[1]-v)**2;
          if(dd<m){second=m;m=dd}else if(dd<second)second=dd;
        }
        wavePixels[p*4+2]=Math.round(255*clamp((rays[p]/4-.47)*.46,0,1));
        wavePixels[p*4+3]=Math.round(255*(1-smooth(.018,.25,Math.sqrt(second)-Math.sqrt(m))));
      }
    }
    const tile=new T.DataTexture(wavePixels,n,n,T.RGBAFormat);
    tile.wrapS=tile.wrapT=T.RepeatWrapping;tile.generateMipmaps=true;
    tile.minFilter=T.LinearMipmapLinearFilter;tile.magFilter=T.LinearFilter;tile.needsUpdate=true;
    return tile;
  }
  function refractMaterial(material,tile,time,sun){
    material.onBeforeCompile=sh=>{
      Object.assign(sh.uniforms,{seaRipple:{value:tile},seaTime:time,seaSun:sun});
      const optical='varying vec2 causticUV;varying vec3 transmission;varying float causticGain;\n';
      sh.vertexShader=optical+'uniform float seaTime;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        vec4 wetVertex=vec4(transformed,1.);
        #ifdef USE_INSTANCING
        wetVertex=instanceMatrix*wetVertex;
        #endif
        vec3 waterAt=(modelMatrix*wetVertex).xyz;
        float depth=max(.0,-waterAt.y),reach=min(35.,distance(waterAt,cameraPosition));
        transmission=exp(-vec3(.079,.030,.014)*(depth+reach*.23));
        causticGain=exp(-depth*.060-reach*.022);
        vec2 q=waterAt.xz+waterAt.y*vec2(.26,-.18);
        causticUV=q*.145+vec2(seaTime*.009+.055*sin(q.y*.47-seaTime*.30),-seaTime*.006+.046*cos(q.x*.69+seaTime*.34));`);
      sh.fragmentShader=optical+'uniform sampler2D seaRipple;uniform float seaSun;\n'+
        sh.fragmentShader.replace('#include <opaque_fragment>',`
          float trace=texture2D(seaRipple,causticUV).b;
          float focus=smoothstep(.18,.94,trace)*seaSun;
          outgoingLight*=transmission*(.92+focus*1.05);
          outgoingLight+=vec3(.14,.25,.215)*focus*causticGain;
          #include <opaque_fragment>`);
    };
  }
  function reefShafts(T,root,tile,time,sun){
    const m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
      uniforms:{ripples:{value:tile},clock:time,light:sun},
      vertexShader:`varying vec2 st;varying vec3 wp;void main(){st=uv;vec4 p=instanceMatrix*vec4(position,1.);p.x+=(1.-uv.y)*2.8;p.z-=(1.-uv.y)*1.1;wp=(modelMatrix*p).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
      fragmentShader:`varying vec2 st;varying vec3 wp;uniform sampler2D ripples;uniform float clock,light;
      void main(){float edges=pow(max(0.,1.-pow(abs(st.x-.5)*2.,2.)),2.);
      float bands=texture2D(ripples,vec2(wp.x*.092+wp.z*.07-clock*.008,st.y*.16+clock*.004)).b;
      float far=distance(cameraPosition,wp);float a=edges*(.2+.8*bands)*smoothstep(.0,.25,st.y)*(1.-smoothstep(.78,1.,st.y))*(1.-smoothstep(27.,58.,far))*smoothstep(.9,3.5,far);
      gl_FragColor=vec4(.63,.88,.75,.26*a*light);}`});
    const mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1),m,34),o=new T.Object3D();
    for(let i=0;i<34;i++){o.position.set((rng(i+257)-.5)*24,-7.1,8-i*5.5);o.rotation.y=(rng(i+277)-.5)*1.65;
      o.scale.set(2.2+rng(i+84)*3.1,15.4,1);o.updateMatrix();mesh.setMatrixAt(i,o.matrix)}
    mesh.frustumCulled=false;mesh.renderOrder=2;root.add(mesh);
  }
  function faceSeal(T,root){
    // Only draw the perimeter. The center of the first-person view remains completely clear.
    const pos=[],quad=(x0,y0,x1,y1)=>pos.push(x0,y0,0,x1,y0,0,x0,y1,0,x0,y1,0,x1,y0,0,x1,y1,0);
    quad(-1,-1,1,-.76);quad(-1,.76,1,1);quad(-1,-.76,-.80,.76);quad(.80,-.76,1,.76);
    const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    const material=new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:false,
      vertexShader:'varying vec2 q;void main(){q=position.xy;gl_Position=vec4(q,0.,1.);}',
      fragmentShader:`varying vec2 q;void main(){vec2 p=abs(q);
        float rim=pow(pow(p.x*.968,5.)+pow(p.y*.963,5.),.20);
        float bridge=smoothstep(.88,1.,-q.y)*exp(-20.*p.x);
        float edge=smoothstep(.902,1.018,rim),glint=exp(-abs(rim-.948)*110.);
        float a=clamp(edge*.62+bridge*.44+glint*.19,0.,.78);
        gl_FragColor=vec4(mix(vec3(.027,.075,.084),vec3(.72,.84,.76),glint*.54),a);}`});
    const mesh=new T.Mesh(geometry,material);mesh.frustumCulled=false;mesh.renderOrder=30;root.add(mesh);return mesh;
  }

  function reefScene(ctx,P) {
    const {T,root}=ctx,rider=body(P,'dive');P.enableSlices(22,true);
    const floor=surface(T,root,26,62,(u,v,i,j)=>{
      const x=(u-.5)*75,d=v*235-18;return [x,floorAt(x,d),-d,.36+.21*Math.sin(x*.35+d*.09)+.25*rng(i+j*101)];
    },['#8f9479','#a4b093','#bbbd97','#a9b99a','#9ba88b','#79a49b']);
    const timeU={value:0},sunU={value:1};
    const tile=waterTile(T),mask=faceSeal(T,root),waterTone=new T.Color(),deepTone=new T.Color('#0d5269');
    reefShafts(T,root,tile,timeU,sunU);
    for(let i=0;i<190;i++){
      const side=i%2?1:-1,d=rng(i+91)*205-12,x=side*(4.5+rng(i+12)*21),y=floorAt(x,d),size=.55+rng(i+48)*2.1;
      P.batch('reef',['#587e79','#576f75','#777f71','#6a9791'][i%4],[x,y+.23,-d],[size,size*(.49+rng(i+33)*.6),size*1.21],[0,i*.81,0]);
      if(i%2)continue;
      const coral=['#dc7865','#e5ab56','#937ba5','#c1757a'][i%7%4];
      const base=[x,y+size*.60,-d],branch=1.0+1.3*rng(i+723);
      for(let j=-2;j<=2;j++){
        const mid=[x+j*.23,base[1]+branch*(.47-.025*Math.abs(j)),-d+Math.sin(i+j)*.12];
        const tip=[x+j*.39,base[1]+branch*(.80-.08*Math.abs(j)),-d+.18*Math.cos(i+j)];
        P.stem(coral,base,mid,.073);P.stem(coral,mid,tip,.048);
        P.stem(coral,[mid[0],mid[1]+.08,mid[2]],[mid[0]+.13,mid[1]+.25,mid[2]+.09],.035);
      }
      if(i%6===0)for(let j=0;j<6;j++){
        const q=j*1.05;P.batch('taper','#528f73',[x+Math.cos(q)*.65,y+.73,-d+Math.sin(q)*.65],[.13,1.7,.12],[Math.cos(q)*.26,0,Math.sin(q)*.31]);
      }
    }
    for(let i=0;i<22;i++){
      const x=(i%2?-1:1)*(8.4+4.1*rng(i+291)),d=i*8.9+1.4,y=floorAt(x,d);
      const h=4+3.4*rng(i+712),w=1.15+.76*rng(i+300);
      P.batch('reef','#578d85',[x,y+h*.48,-d],[w,h*.67,w*1.34],[0,i*.73,.08*Math.sin(i)]);
      P.batch('reef','#819f82',[x+.19,y+h*.90,-d+.06],[w*1.33,h*.26,w*.98],[0,i*.81,0]);
      for(let j=0;j<6;j++){
        const q=j*1.89,ox=x+Math.sin(q)*w*.74,od=-d+Math.cos(q)*w*.7;
        const c=['#cf876a','#e3ad62','#a58ca2'][i%3],top=[ox,y+h*1.18+.44*rng(i+j+13),od];
        P.stem(c,[ox,y+h*.92,od],top,.066);
        P.stem(c,[ox,y+h*1.05,od],[top[0]+.24,top[1]-.06,top[2]-.12],.038);
      }
    }
    const marks=[];
    routeDive.layout.forEach(([_,d,x],i)=>{
      const y=-depths[i],g=P.group();g.position.set(x,y,-d);
      P.stem('#747e66',[x,floorAt(x,d),-d],[x,y-1.21,-d],.072);
      P.shape(g,'box','#dc9e4e',[0,-1.21,0],[.57,.36,.44]);
      const ring=P.shape(g,'ring','#c5f4df',[0,0,0],[1.32,1.32,1.32],[0,0,0],true);
      P.shape(g,'orb','#f7b957',[0,1.32,0],[.17,.17,.17],[0,0,0],true);marks.push(ring);
    });
    const echo=P.shape(root,'ring','#c2ffe6',[0,0,0],[1,1,1],[0,0,0],true);echo.visible=false;
    const ceiling=new T.PlaneGeometry(660,660);ceiling.rotateX(-PI/2);
    const surfaceLight={value:new T.Color()},waterSky=new T.ShaderMaterial({side:T.DoubleSide,depthWrite:false,
      uniforms:{wave:{value:tile},seaTime:timeU,seaSun:sunU,haze:{value:waterTone},tint:surfaceLight},
      vertexShader:'varying vec3 surfacePoint;void main(){surfacePoint=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(surfacePoint,1.);}',
      fragmentShader:`varying vec3 surfacePoint;uniform sampler2D wave;uniform float seaTime,seaSun;uniform vec3 haze,tint;
        void main(){vec3 ray=surfacePoint-cameraPosition;float reach=length(ray),up=normalize(ray).y;
        vec4 a=texture2D(wave,surfacePoint.xz*vec2(.17,.12)+vec2(seaTime*.008,seaTime*.013));
        float cone=smoothstep(.57,.79,up+(a.r-.5)*.14);
        float shimmer=smoothstep(.54,.92,a.b)*(.13+.50*cone)*seaSun;
        vec3 light=mix(tint*.89,tint*1.55,cone)+vec3(.24,.32,.26)*shimmer;
        gl_FragColor=vec4(mix(haze,light,exp(-reach*.065)*(.38+.62*max(0.,up))),1.);
        #include <colorspace_fragment>
        }`});
    const glass=new T.Mesh(ceiling,waterSky);glass.position.set(0,.40,-80);glass.renderOrder=-1;root.add(glass);
    P.stem('#c9d3aa',[0,-14,-170],[0,.15,-170],.053);P.batch('orb','#f5b548',[0,-.18,-170],[.95,.52,.95]);
    const fishGeo=new T.BufferGeometry();
    const vp=[[.46,0,0],[-.23,0,0],[0,.13,0],[0,-.13,0],[0,0,.086],[0,0,-.086],[-.43,.17,0],[-.43,-.17,0]];
    const faces=[[0,2,4],[0,4,3],[0,3,5],[0,5,2],[1,4,2],[1,3,4],[1,5,3],[1,2,5],[1,6,7],[1,7,6]];
    fishGeo.setAttribute('position',new T.Float32BufferAttribute(faces.flatMap(f=>f.flatMap(i=>vp[i])),3));fishGeo.computeVertexNormals();
    const fish=new T.InstancedMesh(fishGeo,new T.MeshLambertMaterial({color:'#ffffff',side:T.DoubleSide}),90);fish.frustumCulled=false;root.add(fish);
    for(let i=0;i<90;i++)fish.setColorAt(i,new T.Color(['#e8be60','#a8d2bf','#83bad1'][Math.floor(i/15)%3]));
    const temp=new T.Object3D(),bubbles=new T.InstancedMesh(P.geo.orb,new T.MeshBasicMaterial({color:'#b8ece0',transparent:true,opacity:.49,depthWrite:false}),28);
    bubbles.frustumCulled=false;root.add(bubbles);
    P.flush();
    const surfaces=new Set();root.traverse(o=>{if(o.material?.isMeshLambertMaterial)surfaces.add(o.material)});
    for(const material of surfaces)refractMaterial(material,tile,timeU,sunU);
    return {dispose(){tile.dispose()},render(s){
      const st=s.coast,t=s.time||0,menu=s.mode==='preview'&&!s.inspectView,heroX=s.x||0,d=s.distance||0,y=-st.depth, z=-d;
      P.showSlices(d,34,65);
      const night=s.light==='night', dusk=s.light==='bluehour',storm=s.weather==='snowfall',murky=s.weather==='inversion';
      const hue=night?'#16464f':dusk?'#326779':s.light==='sunset'?'#468c87':'#449c9a';
      waterTone.set(hue).lerp(deepTone,(night?.18:.58)*smooth(1,12,st.depth));
      if(ctx.scene.fog){ctx.scene.fog.color.copy(waterTone);if(ctx.scene.fog.isFogExp2)ctx.scene.fog.density=storm?.059:murky?.050:night?.040:.034}
      if(ctx.scene.background?.isColor)ctx.scene.background.copy(waterTone);
      sunU.value=night?.13:dusk?.48:storm?.58:1;
      surfaceLight.value.set(night?'#357d83':s.light==='sunset'?'#9ac3a2':'#70c9c2');
      timeU.value=t;
      rider.g.position.set(heroX,y-.30,z+.48);rider.pose(s,menu);
      marks.forEach((m,i)=>{m.material=i<s.next?(s.features[i]?.outcome==='hit'?P.mat('#72c4a8',true):P.mat('#738f87')):P.mat(i===s.next?'#f1f7c5':'#89cab9',true)});
      echo.visible=st.echo>0;if(echo.visible){echo.position.set(heroX,y,z-.85-(.65-st.echo)*5);echo.scale.setScalar(.26+(.65-st.echo)*4.0)}
      for(let i=0;i<90;i++){
        const school=Math.floor(i/15), k=i%15, phase=t*.35+school*.91;
        temp.position.set((school%2?1:-1)*(4.8+2.6*Math.sin(phase))+(rng(k+school*.3)-.5)*4,
          -3-school%3*2.1+Math.sin(t*.8+k)*.18+(rng(i+72)-.5)*1.8,-(10+school*29+(rng(i+53)-.5)*7+Math.cos(phase)*2));
        temp.rotation.set(.07*Math.cos(t+i),phase+Math.sin(t*4+k)*.14,0);temp.scale.setScalar(.7+rng(i+6)*.9);temp.updateMatrix();fish.setMatrixAt(i,temp.matrix);
      }fish.instanceMatrix.needsUpdate=true;
      for(let i=0;i<28;i++){
        const p=(i/28+t*.22)%1;temp.position.set(heroX+.13+.46*p*Math.sin(i+p*7),y+.21+p*3.5,z-.79+p*1.61);
        temp.rotation.set(0,0,0);temp.scale.setScalar(.022+.057*p*(.45+rng(i)));temp.updateMatrix();bubbles.setMatrixAt(i,temp.matrix);
      }bubbles.instanceMatrix.needsUpdate=true;
      const camera=s.cameraMode,first=!menu&&camera==='helmet';rider.g.visible=!first;mask.visible=first;
      if(menu&&!s.inspectView)cameraPose(ctx,s,[heroX+3.0,y+1.4,z+3.7],[heroX-.9,y-.15,z-1.3],53);
      else if(camera==='helmet')cameraPose(ctx,s,[heroX,y+.05,z-.62],[heroX+s.lean*.6,y-.33,z-8],74);
      else if(camera==='side')cameraPose(ctx,s,[heroX+5.8,y+.75,z+2],[heroX,y,z-1.7],54);
      else if(camera==='wide')cameraPose(ctx,s,[heroX+2.8,y+2.1,z+7.3],[heroX,y-.42,z-3.6],60);
      else cameraPose(ctx,s,[heroX*.83,y+1.2,z+4.3],[heroX*.92,y-.33,z-3.4],57);
    }};
  }

  const seaHeight=(x,d,t)=>{
    const shoulder=(x-bank(d))*.31;
    return 2.10*Math.exp(-shoulder*shoulder)+.32*Math.sin(d*.14+t*1.21+x*.16)+.13*Math.sin(d*.34-x*.38+t*1.7);
  };
  function ocean(T,root,tile){
    const geometry=new T.PlaneGeometry(118,181,81,105);geometry.rotateX(-PI/2);geometry.translate(0,0,-54);
    // Concentrate the existing vertices around the board so its rails sit on the actual wave surface.
    const p=geometry.attributes.position;
    for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),reach=z<0?144.5:36.5;
      p.setX(i,Math.sign(x)*59*Math.pow(Math.abs(x)/59,1.32));p.setZ(i,Math.sign(z)*reach*Math.pow(Math.abs(z)/reach,1.22))}
    const mat=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{offset:{value:0},clock:{value:0},dark:{value:new T.Color()},bright:{value:new T.Color()},
      mist:{value:new T.Color()},skytop:{value:new T.Color()},storm:{value:0},wave:{value:tile},rider:{value:new T.Vector4()}},
      vertexShader:`uniform float offset,clock;varying vec3 wp;varying vec3 macroNormal;varying float crest;
        float row(float d){return 2.7*sin(d*.046-.8)+1.15*sin(d*.103+.51);}
        void main(){float d=offset-position.z;crest=position.x-row(d);float sh=crest*.31;
        float h=2.10*exp(-sh*sh)+.32*sin(d*.14+clock*1.21+position.x*.16)+.13*sin(d*.34-position.x*.38+clock*1.7);
        float ca=cos(d*.14+clock*1.21+position.x*.16),cb=cos(d*.34-position.x*.38+clock*1.7);
        float delta=1.302*sh*exp(-sh*sh),rowSlope=.1242*cos(d*.046-.8)+.11845*cos(d*.103+.51);
        macroNormal=vec3(delta-.0512*ca+.0494*cb,1.,delta*rowSlope+.0448*ca+.0442*cb);
        wp=vec3(position.x,h,-d);gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
      fragmentShader:`uniform float clock,storm;uniform vec3 dark,bright,mist,skytop;uniform sampler2D wave;uniform vec4 rider;
      varying vec3 wp;varying vec3 macroNormal;varying float crest;
      void main(){
        vec2 uv=wp.xz,scroll=vec2(clock*.014,-clock*.019);
        vec4 a=texture2D(wave,uv*vec2(.28,.19)+scroll),b=texture2D(wave,uv.yx*vec2(.78,.63)-scroll*1.41+a.rg*.07);
        vec3 n=normalize(macroNormal);
        n=normalize(n+vec3(a.r-.5,0.,a.g-.5)*.32+vec3(b.g-.5,0.,b.r-.5)*.15);
        vec3 eye=normalize(cameraPosition-wp),reflection=reflect(-eye,n);
        float facing=clamp(dot(n,eye),0.,1.),fresnel=.022+.978*pow(1.-facing,5.);
        float crestLight=smoothstep(-.15,2.25,wp.y);
        vec3 c=mix(dark,bright,.12+.57*crestLight+.10*a.b);
        vec3 sky=mix(mist,skytop,smoothstep(-.04,.74,reflection.y));
        c=mix(c,sky,mix(.10,.76,fresnel)*(1.-.09*storm));
        vec3 sun=normalize(vec3(-.51,.72,-.81));float glint=max(0.,dot(reflection,sun));
        c+=vec3(1.,.93,.72)*(pow(glint,145.)*.74+pow(glint,27.)*.11)*(1.-.7*storm);
        float foam=.0;
        if(abs(crest)<2.1||(abs(uv.x-rider.x)<3.2&&abs(uv.y-rider.y)<6.)){
        vec2 foamUV=uv*vec2(.89,.46)+scroll*1.2+a.rg*.27+b.rg*.062;
        float fleck=.62*texture2D(wave,foamUV).a+.38*b.a;
        float lip=abs(crest+.16*sin(wp.z*.67+clock)+.21*(a.r-.5));
        float width=.37+.34*a.b+.19*sin(wp.z*.73+clock*.84);
        float mainFoam=1.-smoothstep(width,width+.48,lip);
        float thread=1.-smoothstep(.04,.15,abs(lip-width-.45-(a.g-.5)*.35));
        foam=mainFoam*(.23+.7*fleck+.2*a.a)+thread*(.13+.45*fleck);
        // Rounded contact shadow, aerated rails and a widening turbulent wake follow board heading.
        vec2 delta=uv-rider.xy;vec2 axis=vec2(sin(rider.z),cos(rider.z));
        float along=dot(delta,axis),across=dot(delta,vec2(axis.y,-axis.x));
        float board=length(vec2(across/.32,along/1.17));
        c*=1.-.32*(1.-smoothstep(.78,1.55,board));
        float rail=exp(-abs(board-1.06)*8.)*(.3+.7*fleck);
        float wake=smoothstep(.52,1.2,along)*(1.-smoothstep(1.8,5.4,along))*rider.w;
        float wakeWidth=.14+max(along,0.)*.185,edge=exp(-abs(abs(across)-wakeWidth)*7.);
        float broken=(1.-smoothstep(wakeWidth*.23,wakeWidth,abs(across)))*b.a;
        foam=max(foam,clamp(rail+(.76*edge+.37*broken)*wake*(.25+.75*fleck),0.,1.));
        }
        c=mix(c,vec3(.81,.92,.85),clamp(foam,0.,.94));c=mix(c,mist,smoothstep(46.,151.,distance(cameraPosition,wp))*.90);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`});
    const mesh=new T.Mesh(geometry,mat);mesh.frustumCulled=false;root.add(mesh);return mat.uniforms;
  }
  function railSpray(T,root){
    const bits=28,geo=new T.BufferGeometry(),arr=new Float32Array(bits*3);
    for(let i=0;i<bits;i++)arr.set([rng(i+56),i%2?1:-1,rng(i+29)],i*3);
    geo.setAttribute('position',new T.Float32BufferAttribute(arr,3));
    const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{board:{value:new T.Vector3()},clock:{value:0},power:{value:.3},yaw:{value:0}},
      vertexShader:`uniform vec3 board;uniform float clock,power,yaw;varying float opacity;
      void main(){float t=fract(clock*(.98+position.z*.6)+position.x);float side=position.y;
        vec2 slide=vec2(side*(.22+t*(.22+.4*power)),.18+position.x*.5+t*(.55+.5*power));
        vec3 p=board+vec3(cos(yaw)*slide.x+sin(yaw)*slide.y,.04+sin(t*3.14159)*(.07+position.z*.22)*power,-sin(yaw)*slide.x+cos(yaw)*slide.y);
        vec4 eye=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*eye;gl_PointSize=clamp((8.+position.z*4.)/max(1.,-eye.z),1.,4.);
        opacity=sin(t*3.14159)*power*.64;}`,
      fragmentShader:`varying float opacity;void main(){float a=1.-smoothstep(.18,.50,length(gl_PointCoord-.5));gl_FragColor=vec4(.82,.95,.9,a*opacity);}`});
    const points=new T.Points(geo,mat);points.frustumCulled=false;root.add(points);return mat.uniforms;
  }

  function erodedRock(T,waterline){
    const material=new T.MeshLambertMaterial({color:'#ffffff',flatShading:true});
    material.onBeforeCompile=shader=>{
      shader.uniforms.shoreLevel={value:waterline};
      shader.vertexShader='varying vec3 strataPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nvec4 cliffVertex=vec4(position,1.);\n#ifdef USE_INSTANCING\ncliffVertex=instanceMatrix*cliffVertex;\n#endif\nstrataPoint=(modelMatrix*cliffVertex).xyz;');
      shader.fragmentShader='varying vec3 strataPoint; uniform float shoreLevel;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        vec3 p=strataPoint;
        float cut=p.y+.14*sin(p.x*1.51+p.z*.57)+.1*sin(p.z*1.03-p.y*.32)+p.z*.038;
        float stratum=.5+.5*sin(cut*11.8+.75*sin(cut*1.9));
        float joint=pow(stratum,8.);
        float shelf=smoothstep(.2,.85,.5+.5*sin(cut*3.6+p.x*.17));
        float grain=fract(sin(dot(floor(p*vec3(52.,77.,47.)),vec3(43.6,33.7,25.9)))*36243.);
        float tide=p.y-shoreLevel+.09*sin(p.z*1.07+p.x*1.55)+.04*sin(p.x*6.4+p.z*4.);
        float wet=1.-smoothstep(-.06,.11,tide);
        float salt=1.-smoothstep(.025,.09,abs(tide-.15));
        diffuseColor.rgb*=.86+.22*shelf-.26*joint+.055*grain;
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.50,.65,.66),.77*wet);
        diffuseColor.rgb+=vec3(.055,.058,.043)*salt;
      `);
    };
    return material;
  }

  function tideBeach(T,root){
    const beach=surface(T,root,10,113,(u,v)=>{
      const d=v*416-34,shore=-11.55-1.34*Math.sin(d*.075)-.72*Math.sin(d*.18);
      const x=shore+(u-.53)*10.1;
      const y=(.67-u)*2.29+.085*Math.sin(d*.29+u*12)+.10*Math.cos(d*.18);
      return [x,y,-d,.52+.25*Math.sin(d*.09+u*3)+.12*Math.cos(d*.31+u*6)];
    },['#c69c76','#d8b489','#d8b688','#ead1a2','#dfc393']);
    beach.material.onBeforeCompile=sh=>{
      sh.vertexShader='varying vec3 bankPoint;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbankPoint=position;');
      sh.fragmentShader='varying vec3 bankPoint;\n'+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        vec3 p=bankPoint;
        float ripple=sin(p.x*5.5+.86*sin(p.z*.54)+p.z*.73+.48*sin(p.z*1.44+p.x*.94));
        float broad=.5+.5*sin(p.y*14.+.16*p.z+.42*sin(p.z*.64));
        float berm=smoothstep(.64,.95,broad);
        float speck=fract(sin(dot(floor(p.xz*87.),vec2(19.7,65.3)))*27191.);
        float wet=1.-smoothstep(.16,.42,p.y+.055*sin(p.z*.8));
        diffuseColor.rgb*=.95+.082*ripple+.12*berm+.045*speck;
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.62,.72,.72),.76*wet);
      `);
    };
  }

  const bluffX=d=>-15.7-1.8*Math.sin(d*.057)-.75*Math.sin(d*.173);
  const bluffH=d=>4.1+1.36*Math.cos(d*.047)+.60*Math.sin(d*.21);
  function coastScenery(T,root,P){
    const crossX=[-5,-2.6,-1.85,-1.12,-.95,-.21,.57];
    const crossY=[.97,1,.93,.79,.45,.20,-.09];
    const cliff=surface(T,root,6,185,(u,v,i,j)=>{
      const d=v*418-32,h=bluffH(d),edge=bluffX(d);
      const x=edge+crossX[i]+.24*Math.sin(d*.51+u*3.0);
      const y=h*crossY[i]+.16*Math.sin(d*.71+u*.86);
      const tone=i<2?.03:i===2?.23:.32+.43*rng(j+i*188);
      return [x,y,-d,tone];
    },['#859361','#8f965f','#aa8c68','#bd9571','#bb9475','#a78166','#c09e80','#8e745e']);
    const strata=erodedRock(T,.66);strata.vertexColors=true;
    cliff.material.dispose();cliff.material=strata;
    for(let i=0;i<93;i++){
      const d=-22+i*4.4,x=bluffX(d),h=bluffH(d);
      if(i%3===0){
        const height=.63+1.44*rng(i+665);
        P.batch('tidalRock',['#94715c','#96765c','#ae9073','#b39371'][i%4],
          [x+.48,height*.50,-d],[1.1+rng(i+117),height,2.0+rng(i+119)*1.18],[0,i*.91,.14*Math.sin(i)]);
      }
      if(i%3===1)P.batch('reef','#83905f',[x-2.52,h+.055,-d],[1.12+rng(i+44)*.68,.24,1.14+rng(i+42)],[0,i*.72,0]);
      if(i%8===0){const xx=x-2.7;
        P.stem('#795c42',[xx,h-.14,-d],[xx+.48,h+3.4,-d+.15],.135);
        for(let j=0;j<7;j++){const q=j*.91;
          P.batch('orb','#577b59',[xx+.48+Math.cos(q)*.88,h+3.45,-d+Math.sin(q)*.88],[1.09,.094,.235],[0,-q,Math.sin(q)*.15]);
        }
      }
    }
    // A striped light tower gives distant swells a permanent point of reference.
    for(const d of [58,236]){
      const x=bluffX(d)-4.75,y=bluffH(d)-.13;
      P.batch('box','#f1d3a4',[x+.78,y+1.07,-d+1.06],[3.15,2.55,2.8]);
      P.batch('taper','#b56c54',[x+.78,y+2.72,-d+1.06],[2.61,1.39,2.28],[0,PI*.25,0]);
      for(let j=0;j<6;j++)P.batch('tube',j%2?'#d97757':'#edd7b8',[x,y+.33+j*.78,-d-1.37],[.95-j*.058,.80,.95-j*.058]);
      P.batch('tube','#324d57',[x,y+4.99,-d-1.37],[.88,.71,.88]);P.batch('orb','#ffee96',[x,y+5.12,-d-1.37],[.46,.31,.46],[0,0,0],true);
    }
    for(let i=0;i<23;i++){
      const d=i*16+4,x=35+15*rng(i+142);
      P.batch('tidalRock','#89979a',[x,-.37,-d],[3.7+4*rng(i+18),1.7+rng(i+15)*4,6.2],[0,i*.72,0]);
    }
  }
  function surfScene(ctx,P){
    const {T,root}=ctx,tile=waterTile(T),water=ocean(T,root,tile),spray=railSpray(T,root),rider=body(P,'surf'),board=P.group();
    P.shape(board,'orb','#e1a145',[0,.025,0],[.315,.076,1.24]);
    P.shape(board,'orb','#ffe4a3',[0,.067,-.013],[.3,.043,1.23]);P.shape(board,'box','#6e9c91',[0,.112,.01],[.033,.007,1.84]);
    P.shape(board,'taper','#39676a',[0,-.16,.76],[.055,.33,.20],[PI,0,0]);
    // All floating markers bob. Draw their bodies, poles, flags and reflector bands in four instance batches.
    const marks=routeSurf.layout.flatMap(([,d,x])=>[-1,1].map(side=>({d,x:x+side*2.25,side})));
    const markerObject=new T.Object3D(),markerFrame=new T.Object3D(),markerMatrix=new T.Matrix4();
    const markerMesh=(geo,material)=>{
      const mesh=new T.InstancedMesh(geo,material,marks.length);
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;root.add(mesh);return mesh;
    };
    const float=markerMesh(P.geo.orb,P.mat('#ffffff')),
      band=markerMesh(P.geo.orb,P.mat('#f4efce',true)),pole=markerMesh(P.geo.tube,P.mat('#e2dab2')),
      flag=markerMesh(P.geo.box,P.mat('#ffffff',true));
    marks.forEach((mark,i)=>{
      const sideColor=new T.Color(mark.side<0?'#f26034':'#f7ae36');
      float.setColorAt(i,sideColor);flag.setColorAt(i,sideColor);
    });
    function markerPart(mesh,index,x,y,z,sx,sy,sz){
      markerObject.position.set(x,y,z);markerObject.scale.set(sx,sy,sz);markerObject.updateMatrix();
      markerMatrix.multiplyMatrices(markerFrame.matrix,markerObject.matrix);mesh.setMatrixAt(index,markerMatrix);
    }
    P.enableSlices(42);coastScenery(T,root,P);tideBeach(T,root);P.flush({tidalRock:erodedRock(T,.62)});
    const gullGeo=new T.BufferGeometry();gullGeo.setAttribute('position',new T.Float32BufferAttribute(
      [-.55,0,0,-.15,.10,0,0,0,-.07,0,0,-.07,.15,.10,0,.55,0,0],3));gullGeo.computeVertexNormals();
    const gull=new T.InstancedMesh(gullGeo,new T.MeshBasicMaterial({color:'#f0eee0',side:T.DoubleSide}),16),o=new T.Object3D();
    gull.frustumCulled=false;root.add(gull);
    return {dispose(){tile.dispose()},render(s){
      const d=s.distance||0,t=s.time||0,st=s.coast,x=s.x||0,y=seaHeight(x,d,t),z=-d,menu=s.mode==='preview'&&!s.inspectView;
      P.showSlices(d,68,174);
      const blue=s.light==='bluehour'||s.light==='night',warm=s.light==='sunset';
      water.dark.value.set(blue?'#173d59':warm?'#256273':'#075165');water.skytop.value.set(blue?'#294863':warm?'#8c81a3':'#4e91b0');
      water.bright.value.set(blue?'#679d9f':warm?'#b1c4a0':'#76d6bf');water.mist.value.copy(ctx.scene.fog?.color||water.bright.value);
      water.clock.value=t;water.offset.value=Math.floor(d/3)*3;water.storm.value=s.weather==='snowfall'?1:0;
      const slopeX=(seaHeight(x+.13,d,t)-seaHeight(x-.13,d,t))/.26;
      const slopeZ=(seaHeight(x,d+.13,t)-seaHeight(x,d-.13,t))/.26;
      board.position.set(x,y,z);board.rotation.set(slopeZ*.51,st.cut*.68*st.turn+s.lean*.19,slopeX*.41-s.lean*.19);
      const power=clamp((s.speed||7.6)/11+.58*st.cut,.3,1.4);
      water.rider.value.set(x,z,board.rotation.y,power);
      spray.board.value.copy(board.position);spray.clock.value=t;spray.yaw.value=board.rotation.y;spray.power.value=power;
      rider.g.position.set(x,y+.10,z);rider.pose(s,menu);rider.g.rotation.x=board.rotation.x;
      const first=!menu&&s.cameraMode==='helmet';rider.g.visible=!first;
      for(let i=0;i<marks.length;i++){
        const m=marks[i];markerFrame.position.set(m.x,seaHeight(m.x,m.d,t),-m.d);
        markerFrame.rotation.z=.09*Math.sin(t*1.1+m.d*.21);markerFrame.updateMatrix();
        markerPart(float,i,0,.24,0,.39,.43,.39);markerPart(band,i,0,.37,0,.375,.12,.375);
        markerPart(pole,i,0,1.00,0,.047,1.48,.047);
        markerPart(flag,i,m.side*.32,1.59,0,.69,.38,.034);
      }
      float.instanceMatrix.needsUpdate=band.instanceMatrix.needsUpdate=pole.instanceMatrix.needsUpdate=flag.instanceMatrix.needsUpdate=true;
      for(let i=0;i<16;i++){
        const a=t*.16+i*.61;o.position.set(Math.sin(a)*4+12+(i%3)*3,5.4+i%4+Math.sin(a*2)*.5,-22-i*16+Math.cos(a)*3);o.rotation.set(0,a,Math.sin(t*3+i)*.22);o.scale.setScalar(.8+(i%4)*.18);o.updateMatrix();gull.setMatrixAt(i,o.matrix);
      }gull.instanceMatrix.needsUpdate=true;
      if(menu)cameraPose(ctx,s,[x+3.9,y+2.0,z+4.1],[x-1.35,y+.45,z-1.5],53);
      else if(s.cameraMode==='helmet')cameraPose(ctx,s,[x,y+1.36,z+.18],[x+s.lean*.72,y+.25,z-6.5],77);
      else if(s.cameraMode==='side')cameraPose(ctx,s,[x+6.6,y+1.82,z+2.6],[x,y+.53,z-1],55);
      else if(s.cameraMode==='wide')cameraPose(ctx,s,[x+3.4,y+3.8,z+8],[x,y+.36,z-4.4],59);
      else cameraPose(ctx,s,[x*.91,y+1.95,z+4.8],[x*.95,y+.42,z-4.1],58);
    }};
  }
  function chalkMap(T){
    const w=256,h=512,pixels=new Uint8Array(w*h*4);
    function dab(x,y,rx,ry,amount){
      const cx=(x+4)/8*w,cy=(y+2)/24*h,sx=rx*w/8,sy=ry*h/24;
      for(let j=Math.max(0,Math.floor(cy-sy));j<=Math.min(h-1,Math.ceil(cy+sy));j++)
        for(let i=Math.max(0,Math.floor(cx-sx));i<=Math.min(w-1,Math.ceil(cx+sx));i++){
          const rr=Math.hypot((i-cx)/sx,(j-cy)/sy);if(rr>=1)continue;
          const k=(j*w+i)*4,grit=.53+.47*rng(i*51+j);
          pixels[k]=Math.min(255,pixels[k]+Math.round(255*amount*(1-smooth(.35,1,rr))*grit));
        }
    }
    for(let i=0;i<routeClimb.layout.length;i++){
      const [,d,x]=routeClimb.layout[i],side=i%2?1:-1,y=d+1.47;
      dab(x+side*.15,y+.024,.36,.115,.58);
      dab(x+side*.27,y-.10,.09,.12,.51);
      for(let j=0;j<4;j++)dab(x+side*(.18+.044*j),y+.020+.043*Math.sin(j*.91),.025,.087,.89);
      for(let j=0;j<7;j++)dab(x+(rng(i*9+j+343)-.5)*.77,y-.09-rng(i+j+411)*.23,.08,.057,.21);
    }
    const tx=new T.DataTexture(pixels,w,h,T.RGBAFormat);tx.generateMipmaps=true;tx.minFilter=T.LinearMipmapLinearFilter;tx.magFilter=T.LinearFilter;tx.needsUpdate=true;return tx;
  }
  function sandstone(T,chalk,weather,vertexColors=true,color='#ffffff'){
    const diffuse=window.ParkScans?.texture(T,'rock-diff'),normalMap=window.ParkScans?.texture(T,'rock-nor');
    const mat=new T.MeshStandardMaterial({color,vertexColors,roughness:.93,metalness:0,side:T.DoubleSide});
    mat.onBeforeCompile=sh=>{
      Object.assign(sh.uniforms,{chalkField:{value:chalk},rockRain:weather});
      if(diffuse)Object.assign(sh.uniforms,{scanDiffuse:{value:diffuse},scanNormal:{value:normalMap}});
      sh.vertexShader='varying vec3 cliff;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        vec4 rockVertex=vec4(transformed,1.);
        #ifdef USE_INSTANCING
        rockVertex=instanceMatrix*rockVertex;
        #endif
        cliff=(modelMatrix*rockVertex).xyz;`);
      sh.fragmentShader='varying vec3 cliff;uniform sampler2D chalkField;uniform float rockRain;\n'+
        (diffuse?'uniform sampler2D scanDiffuse,scanNormal;\n':'')+sh.fragmentShader
        .replace('#include <color_fragment>',`#include <color_fragment>
          float bed=cliff.y+.21*sin(cliff.x*.47+cliff.y*.11)+cliff.x*.10;
          float joints=pow(.5+.5*cos(bed*16.8+sin(bed*1.76)*1.8),13.);
          float strata=.5+.5*sin(bed*3.5+sin(cliff.x*1.4));
          float flow=sin(cliff.x*2.44+.53*sin(cliff.y*.95)+.46*sin(cliff.x*5.2+cliff.y*.53));
          float grit=fract(sin(dot(floor(cliff.xy*vec2(113.,139.)),vec2(36.19,71.61)))*21391.);
          vec2 scanUV=(cliff.xy+cliff.z*vec2(.31,.23))*vec2(.69,.62)+vec2(.21,.07);
          float grain=${diffuse?'dot(texture2D(scanDiffuse,scanUV).rgb,vec3(.28,.49,.23))':'(.24+.23*grit)'};
          float wet=smoothstep(.55-rockRain*.26,.88-rockRain*.21,flow+grain*.26)*(.60+.33*rockRain);
          wet*=.35+.65*smoothstep(-.65,.62,sin(cliff.y*.67+cliff.x*.53)+.44*sin(cliff.x*2.25-cliff.y*1.46));
          wet=max(wet,(1.-smoothstep(-.8,2.0,cliff.y))*.65);
          vec2 cuv=vec2((cliff.x+4.)/8.,(cliff.y+2.)/24.);
          float powder=texture2D(chalkField,clamp(cuv,.0,1.)).r;
          wet*=1.-powder*.82;
          diffuseColor.rgb*=.78+.22*strata+.55*grain-.18*joints+.045*(grit-.5);
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.45,.55,.58),wet);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.73,.705,.63),powder*.85);`)
        .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
          roughnessFactor=mix(mix(.94,.24,wet),.99,powder);`)
        .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
          ${diffuse?`vec2 grainNormal=(texture2D(scanNormal,scanUV).rg*2.-1.);
            vec3 localBump=vec3(grainNormal*vec2(.52,.52),1.);
            vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
            vec2 ux=dFdx(scanUV),uy=dFdy(scanUV);
            vec3 tangent=normalize(dx*uy.y-dy*ux.y),bitangent=normalize(dy*ux.x-dx*uy.x);
            normal=normalize(normal+tangent*localBump.x*(1.-.40*wet)+bitangent*localBump.y*(1.-.40*wet));`:''}`)
        .replace('#include <opaque_fragment>',`
          float sheen=pow(1.-max(.0,dot(normal,normalize(vViewPosition))),3.);
          outgoingLight+=vec3(.088,.16,.19)*wet*(.19+.81*sheen);
          #include <opaque_fragment>`);
    };
    return mat;
  }

  function climbScene(ctx,P){
    const {T,root}=ctx,rider=body(P,'climb'),holds=[],sea=P.shape(root,'box','#548b91',[0,-4.8,-19],[111,.04,91]);
    sea.material=new T.MeshBasicMaterial({color:'#759da1'});
    const wall=surface(T,root,38,39,(u,v,i,j)=>{const x=-16+u*20.8,y=v*23-2.7,edge=5.8+1.2*Math.sin(y*.30);
      const xx=x+Math.max(0,u-.74)*(edge-4.8)*3.8,zz=wallAt(xx,y)-Math.pow(Math.max(0,u-.83)*7,2)*1.05;
      const strata=.5+.25*Math.sin(y*1.75+xx*.37)+.18*Math.cos(xx*.89-y*.26)+.11*rng(i+j*102);
      return [xx,y,zz,clamp(strata,0,.999)];
    },['#884d42','#ae6350','#be7252','#d28c61','#c87a57','#e0a679','#c6896e','#b16954']);
    const chalk=chalkMap(T),weather={value:0};wall.material.dispose();wall.material=sandstone(T,chalk,weather);
    const splits=[];
    for(let i=0;i<23;i++){
      let xx=-12+rng(i+531)*17,yy=rng(i+910)*21.2-1.6;
      for(let j=0;j<3+i%5;j++){
        const nx=xx+.24*(rng(i*17+j+41)-.46),ny=yy-.27-.27*rng(i+j*18+76);
        splits.push(xx,yy,wallAt(xx,yy)+.045,nx,ny,wallAt(nx,ny)+.045);xx=nx;yy=ny;
      }
    }
    const fissures=new T.BufferGeometry();fissures.setAttribute('position',new T.Float32BufferAttribute(splits,3));
    root.add(new T.LineSegments(fissures,new T.LineBasicMaterial({color:'#996a57',transparent:true,opacity:.58})));
    // Fractured edges and small bedding-plane ledges, with pale chalk close to the route.
    for(let i=0;i<185;i++){
      const xx=-10+rng(i+30)*15.7,y=-1.4+rng(i+87)*21.4,z=wallAt(xx,y);
      if(Math.abs(xx)<3.15&&i%3)continue;
      const r=.095+rng(i+92)*(Math.abs(xx)<3.45?.24:.71);
      P.batch('stone',['#a95f4d','#ba765a','#db9f76','#ae6954'][i%4],[xx,y,z+.018],[r*1.7,r*.44,r*.46],[0,i*.43,Math.sin(i)*.22]);
    }
    for(let k=0;k<7;k++){
      const x=-9+k*2.18;P.batch('reef','#c28a68',[x,19.7,-2.85],[2.1,1.2,1.85],[0,k*.58,0]);
      P.batch('reef','#7f955d',[x,20.48,-2.82],[1.85,.59,1.45],[0,k*.81,0]);
    }
    for(let i=0;i<28;i++){
      const x=9+rng(i+66)*30,y=-2.4,z=-13-i*.95;
      P.batch('tidalRock','#8d9491',[x,y,z],[2.1+rng(i+17)*2.8,.7+rng(i+34)*3,2.8],[0,i*.78,0]);
    }
    const gripRock=sandstone(T,chalk,weather,false,'#b78969');
    for(const [_,d,x] of routeClimb.layout){
      const z=wallAt(x,d+1.47),g=P.group();g.position.set(x,d+1.47,z+.095);
      P.shape(g,'reef','#bc8661',[0,0,0],[.34,.125,.16],[.09,.22,.07]).material=gripRock;
      const tab=P.shape(g,'ring','#47a9a2',[0,-.043,.133],[.247,.145,.25],[0,0,.11]);
      const sling=P.shape(g,'tube','#ddac57',[0,-.18,.16],[.023,.21,.02]);holds.push({g,tab,sling});
    }
    P.stem('#cd8558',[.46,19.1,-1.3],[.46,21.05,-1.3],.045);
    P.batch('box','#e8b359',[.77,20.86,-1.30],[.60,.36,.038]);
    P.flush({tidalRock:erodedRock(T,-4.36),stone:sandstone(T,chalk,weather,false)});
    const pointer=P.shape(root,'taper','#fff8af',[0,0,0],[.088,.15,.088],[PI,0,0],true);
    const rope=new Float32Array(42*3),geo=new T.BufferGeometry(),attr=new T.BufferAttribute(rope,3);
    geo.setAttribute('position',attr);const line=new T.Line(geo,new T.LineBasicMaterial({color:'#f3ca62'}));line.frustumCulled=false;root.add(line);
    return {dispose(){chalk.dispose()},render(s){
      const d=s.distance||0,x=s.x||0,z=wallAt(x,d+.95)+.43,t=s.time||0,menu=s.mode==='preview'&&!s.inspectView;
      const first=!menu&&s.cameraMode==='helmet';
      weather.value=s.weather==='snowfall'?1:s.weather==='inversion'?.48:0;
      rider.handsOnly(first);rider.g.position.set(x,d,z);rider.pose(s,menu);
      for(let i=0;i<holds.length;i++){const h=holds[i],selected=i===s.next;
        h.tab.material=selected?P.mat('#fff68e',true):i<s.next?P.mat('#a0d5bb'):P.mat('#41918c');
        h.tab.scale.set(selected?.30+.04*Math.sin(t*5):.235,selected?.18:.138,.25);
        if(selected){pointer.position.copy(h.g.position);pointer.position.y+=.32+.030*Math.sin(t*4);pointer.position.z+=.16}
        h.sling.visible=i<=s.next;
      }pointer.visible=s.next<holds.length;
      const anchors=[[-.36,-1.7,.15]];
      for(let i=0;i<s.next;i++){const f=s.features[i];anchors.push([f.x,f.d+1.27,wallAt(f.x,f.d+1.47)+.29])}
      anchors.push([x,d+.76,z+.13]);
      for(let i=0;i<42;i++){
        const f=i/41*(anchors.length-1),j=Math.min(anchors.length-2,Math.floor(f)),u=f-j;
        const a=anchors[j],b=anchors[j+1];
        rope[i*3]=mix(a[0],b[0],u)+Math.sin(PI*u)*.038;rope[i*3+1]=mix(a[1],b[1],u)-Math.sin(PI*u)*.105;
        rope[i*3+2]=mix(a[2],b[2],u)+Math.sin(PI*u)*.065;
      }attr.needsUpdate=true;
      if(menu)cameraPose(ctx,s,[x+3.5,d+1.03,z+4.95],[x-.95,d+1.6,z-.7],55);
      else if(s.cameraMode==='helmet'){
        const target=s.features[s.next],up=target?clamp(target.d-d,.24,1.65):1.05;
        const nearX=x+(target?clamp(target.x-x,-1.4,1.4)*.44:0)+(s.lean||0)*.14;
        cameraPose(ctx,s,[x,d+1.51,z+.56],[nearX,d+1.47+up*.72,wallAt(x,d+1.75)+.13],92);
      }
      else if(s.cameraMode==='side')cameraPose(ctx,s,[x+4.65,d+1.5,z+2.95],[x,d+1.20,z-.16],62);
      else if(s.cameraMode==='wide')cameraPose(ctx,s,[x+2.1,d+2.7,z+7.8],[x-.28,d+1.75,z-.55],62);
      else cameraPose(ctx,s,[x*.56+1.35,d+1.80,z+4.25],[x*.83,d+1.58,z-.45],60);
    }};
  }
  const scenes={dive:reefScene,surf:surfScene,climb:climbScene};
  const ticks={dive:diveTick,surf:surfTick,climb:climbTick},actions={dive:diveAction,surf:surfAction,climb:climbAction};
  for(const id of ['dive','surf','climb']){
    park[id]={route:routeById[id],init:newRun,step:ticks[id],action:actions[id],status,
      scene(ctx){return scenes[id](ctx,parts(ctx.T,ctx.root))}};
  }
})();
