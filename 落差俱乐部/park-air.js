/* Three airborne disciplines. Distances and world geometry share metres. */
(() => {
  'use strict';
  const sports=window.ParkSports ||= {};
  const TAU=Math.PI*2;
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  const mix=(a,b,t)=>a+(b-a)*t;
  const ease=(x)=>{x=clamp(x,0,1);return x*x*(3-2*x);};
  const noise=(a,b)=>{const x=Math.sin(a*127.13+b*307.17)*43758.5453;return x-Math.floor(x);};
  const damp=(a,b,rate,dt)=>mix(a,b,1-Math.exp(-rate*dt));
  const windFactor=s=>({clear:.60,flurry:1,snowfall:1.55,inversion:.75}[s.weather]||.6);
  const steer=input=>(input.right?1:0)-(input.left?1:0);
  const longitudinal=input=>(input.fast?1:0)-(input.brake?1:0);
  function award(s,label,base,goal,emit){
    s.chain=Math.min(5,(s.chain||0)+1);s.maxChain=Math.max(s.maxChain||0,s.chain);
    const score=Math.round(base*(1+.11*(s.chain-1)));s.score+=score;if(goal)s.goals++;
    emit('score',label,score);
  }
  function miss(s,label,emit){s.chain=0;s.hit=.55;emit('miss',label,0);}
  function finish(s,emit){if(s.mode==='finished')return;s.distance=s.length;s.mode='finished';emit('finish','',0);}
  function tick(s,dt){s.time+=dt;s.hit=Math.max(0,(s.hit||0)-dt*1.7);}
  const wingCenter=d=>12*Math.sin(d*.012)+5.6*Math.sin(d*.028+.7);
  const lineHeight=d=>174-d*.132+3.1*Math.sin(d*.018);
  function cliff(a,d){
    const side=Math.sign(a),dist=Math.abs(a),toe=14.5+3*Math.sin(d*.028+side*2)+2.9*Math.sin(d*.056-side);
    const wall=clamp((dist-toe)/22,0,1),terrace=clamp((dist-40)/31,0,1);
    const beds=wall*5.0,ledge=(Math.floor(beds)+ease((beds%1-.17)/.67))/5;
    const profile=.68*wall*wall+.32*ledge*ledge;
    return lineHeight(d)-29.2+1.7*ease((dist-4)/9)+profile*(48+10*Math.sin(d*.021+side))+
      terrace*(17+13*Math.sin(d*.026-side))+Math.max(0,dist-71)*.12+
      Math.min(1,dist/16)*(1.5*Math.sin(d*.093+a*.28)+1.3*Math.sin(a*.69-d*.076));
  }
  const wingGates=[[76,0,.2],[174,-6,2.5],[269,7,-2.6],[377,-7,3.1],[492,6,-2.2],[612,-4,1.8],[719,4,-1.5]];
  const routes={
    wingsuit:{id:'04',title:'赤脊风廊',english:'Redrock Passage',sportName:'翼装飞行',discipline:'峡谷穿环',length:795,color:'#f4b48a',keyColor:'#a04f35',intro:'从赤岩山脊俯身跃出，顺着峡谷气流穿过空中的风环。',detail:'左右压翼转向。俯冲会降低高度并加快前进，抬头能爬升。空格短暂稳翼，穿环前按 X 滚转可争取花式分。',action:'俯冲',goal:'穿环',feature:'ring',cruise:28,medals:[450,1050],layout:wingGates.map(([d,x])=>['ring',d,x]),controls:{fast:'俯冲',brake:'抬头',primary:'稳翼',secondary:'滚转'},startHint:'用左右键压翼，抬头或俯冲对齐风环。'},
    skydive:{id:'05',title:'白帆降落区',english:'Beacon Drop Zone',sportName:'高空跳伞',discipline:'海岛定点',length:250,color:'#bee8db',keyColor:'#267d79',intro:'从海湾上空离机，选择开伞高度，借风落进灯塔旁的同心圆。',detail:'左右、前后键在水平面修正漂移。高度 65–145 米时按空格开伞可得分，距地 8 米以内按 X 收刹。最后按落点离靶心的距离计分。',action:'前移',goal:'完成节点',goalCount:3,feature:'landing',cruise:24,medals:[320,720],layout:[['deploy',135,0],['landing',250,0]],controls:{fast:'前移',brake:'后移',primary:'开伞',secondary:'收刹'},startHint:'看高度表，在 65–145 米开伞。方向键把落点移向靶心。'},
    bungee:{id:'06',title:'青峡回声桥',english:'Echo Span',sportName:'高桥蹦极',discipline:'弹绳触标',length:210,color:'#b1dfd5',keyColor:'#34746f',intro:'站上峡桥的跳板，调整绳长，连续三跳擦过不同深度的触标。',detail:'按空格跃下，↑ 放绳，↓ 收绳，左右可摆向触标。在触标附近按 X 得精准分。每跳回弹后，绞盘会把你送回桥面。',action:'放绳',goal:'命中触标',feature:'tag',cruise:15,medals:[250,660],layout:[['tag',43,0],['tag',113,-1.7],['tag',183,2.2]],controls:{fast:'放绳',brake:'收绳',primary:'跃下',secondary:'触标'},startHint:'空格跃下。看目标深度，放绳会落得更深，接近触标时按 X。'}
  };
  // Base routes are also used by the gallery, navigator, and Canvas renderer.
  function wingInit(s){s.airGame={offset:0,bank:0,pitch:0,roll:0,rollLeft:0,rollReady:0,steady:0,steadyReady:0,scrape:0};s.speed=27;s.air=lineHeight(0);s.grounded=false;}
  function wingAction(s,kind,emit){
    if(s.mode!=='running')return;const a=s.airGame;
    if(kind==='primary'&&a.steadyReady<=0){a.steady=1.25;a.steadyReady=2.8;emit('land','双翼展开',0);}
    if(kind==='secondary'&&a.rollReady<=0){a.rollLeft=.88;a.rollReady=2.1;emit('spin','翼装滚转',0);}
  }
  function wingStep(s,input,dt,emit){
    if(s.mode!=='running')return;tick(s,dt);const a=s.airGame;
    for(const k of ['steady','steadyReady','rollLeft','rollReady','scrape'])a[k]=Math.max(0,a[k]-dt);
    a.roll=a.rollLeft>0?TAU*ease(1-a.rollLeft/.88):0;
    a.bank=damp(a.bank,steer(input),4,dt);a.pitch=damp(a.pitch,longitudinal(input),3.2,dt);
    const steady=a.steady>0;
    const airWind=Math.sin(s.distance*.037+.4)*windFactor(s)*(steady?.25:.85);
    s.vx=damp(s.vx,a.bank*(steady?6.7:11.1)+airWind,3.1,dt);
    s.x=clamp(s.x+s.vx*dt,-25,25);s.lean=a.bank;
    a.offset=clamp(a.offset+(-a.pitch*7.4-a.offset*(steady?.48:.16))*dt,-12,12);
    s.speed=damp(s.speed,(steady?22:27)+a.pitch*5.8,2.2,dt);
    s.distance=Math.min(s.length,s.distance+s.speed*dt);
    s.air=lineHeight(s.distance)+a.offset;
    if(s.air<cliff(s.x,s.distance)+1.8&&a.scrape<=0){
      s.x*=.77;a.offset=Math.min(12,a.offset+2.8);a.scrape=1.35;s.speed*=.82;miss(s,'擦过岩壁',emit);
    }
    while(s.next<wingGates.length&&wingGates[s.next][0]<=s.distance){
      const [,gx,gy]=wingGates[s.next++],err=Math.hypot(s.x-gx,a.offset-gy);
      if(err<4.8){const rolled=a.rollReady>.57;award(s,rolled?'滚转穿环':err<1.7?'正中风环':'穿过风环',(err<1.7?148:110)+(rolled?80:0),true,emit);}
      else miss(s,'错过风环',emit);
    }
    if(s.distance>=s.length)finish(s,emit);
  }
  function wingStatus(s){const a=s.airGame,g=wingGates[s.next],height=Math.max(0,s.air-cliff(s.x,s.distance));return {motion:a.rollLeft>0?'滚转':a.steady>0?'稳翼':a.pitch>.35?'俯冲':a.pitch<-.35?'抬头':'滑翔',next:g?'下一道风环 '+Math.ceil(Math.max(0,g[0]-s.distance))+' 米'+(g[2]-a.offset>1.6?' · 抬头':g[2]-a.offset< -1.6?' · 俯冲':''):'飞向峡口',label:'离地',value:Math.round(height)+' m',meter:clamp(height/55,0,1)};}
  function diveInit(s){s.airGame={alt:250,z:14,vz:0,vx:0,vertical:12,phase:'free',open:0,flare:0,flared:false,auto:false,deployAt:0};s.x=-12;s.speed=12;s.air=250;s.grounded=false;}
  function openChute(s,auto,emit){
    const a=s.airGame;if(a.phase!=='free')return;a.phase='opening';a.open=0;a.auto=auto;a.deployAt=a.alt;s.next=1;
    if(auto)miss(s,'备份伞自动展开',emit);
    else if(a.alt>=65&&a.alt<=145)award(s,'在高度窗开伞',155,true,emit);
    else emit('land',a.alt>145?'高空开伞':'低空开伞',0);
  }
  function diveAction(s,kind,emit){
    if(s.mode!=='running')return;const a=s.airGame;
    if(kind==='primary')openChute(s,false,emit);
    if(kind==='secondary'&&a.phase==='canopy'&&!a.flared&&a.alt<20){
      a.flared=true;a.flare=1.65;if(a.alt<=8)award(s,'着陆收刹',100,true,emit);else emit('land','提前收刹',0);
    }
  }
  function diveStep(s,input,dt,emit){
    if(s.mode!=='running')return;tick(s,dt);const a=s.airGame;
    if(a.phase==='free'&&a.alt<=45)openChute(s,true,emit);
    if(a.phase==='opening'){a.open=Math.min(1,a.open+dt/.94);if(a.open>=1)a.phase='canopy';}
    a.flare=Math.max(0,a.flare-dt);
    const control=mix(3.8,7.7,a.open),wind=windFactor(s),wx=(.85+.63*Math.sin(s.time*.46))*wind,wz=(-.53+.47*Math.cos(s.time*.34))*wind;
    a.vx=damp(a.vx,steer(input)*control+wx,a.open?2.1:1.35,dt);
    a.vz=damp(a.vz,-longitudinal(input)*control+wz,a.open?2.1:1.35,dt);
    s.x=clamp(s.x+a.vx*dt,-68,68);a.z=clamp(a.z+a.vz*dt,-65,65);
    a.vertical=damp(a.vertical,mix(25,a.flare>0?2.6:6.4,a.open),a.phase==='free'?.76:2.6,dt);
    a.alt=Math.max(0,a.alt-a.vertical*dt);s.distance=250-a.alt;s.speed=Math.hypot(a.vertical,a.vx,a.vz);s.air=a.alt;s.lean=damp(s.lean,steer(input),3,dt);s.vx=a.vx;
    if(a.alt===0){
      const radius=Math.hypot(s.x,a.z),base=radius<4?450:radius<10?315:radius<18?195:radius<30?92:34;
      award(s,radius<4?'落在靶心':radius<18?'落入标靶':'完成着陆',base+(a.flare>0?55:0),radius<18,emit);
      a.phase='landed';s.grounded=true;s.next=2;s.speed=0;finish(s,emit);
    }
  }
  function diveStatus(s){const a=s.airGame,err=Math.hypot(s.x,a.z);return {motion:a.phase==='free'?'自由落体':a.phase==='opening'?'伞衣充气':a.phase==='landed'?'已着陆':a.flare>0?'收刹':'伞下降落',next:a.phase==='free'?(a.alt>145?'开伞窗口 65–145 米':'已到开伞区 · 按空格'):'靶心 '+Math.round(err)+' 米'+(err>3?' · '+(Math.abs(s.x)>Math.abs(a.z)?(s.x<0?'向右':'向左'):(a.z>0?'向前':'向后')):' · 保持'),label:'高度',value:Math.round(a.alt)+' m',meter:clamp(a.alt/250,0,1)};}
  const tagDepth=[55,64,70],tagX=[0,-1.7,2.2],anchorY=92;
  routes.bungee.targets=tagDepth.map((depth,i)=>({depth,x:tagX[i]}));
  function bungeeInit(s){s.airGame={phase:'platform',round:0,timer:0,rest:33,drop:0,velocity:0,high:0,tagged:false,tagTry:0,reelFrom:0,pendulum:0,z:1.4};s.air=anchorY;s.speed=0;s.grounded=true;}
  function diveFromBridge(s,emit){const a=s.airGame;if(a.phase!=='platform')return;a.phase='fall';a.timer=0;a.velocity=2.8;a.drop=.1;a.high=0;a.tagged=false;a.tagTry=0;s.grounded=false;emit('jump','离开桥面',0);}
  function tag(s,emit){
    const a=s.airGame;if(a.phase!=='fall'||a.tagTry>0||a.tagged)return;a.tagTry=.35;
    if(Math.abs(a.drop-tagDepth[a.round])<4.8&&Math.abs(s.x-tagX[a.round])<3.5){a.tagged=true;award(s,'触中深度标',165,true,emit);}
    else emit('land','尚未到标记',0);
  }
  function bungeeAction(s,kind,emit){if(s.mode!=='running')return;if(kind==='primary')diveFromBridge(s,emit);if(kind==='secondary')tag(s,emit);}
  function bungeeStep(s,input,dt,emit){
    if(s.mode!=='running')return;tick(s,dt);const a=s.airGame;a.timer+=dt;a.tagTry=Math.max(0,a.tagTry-dt);
    a.rest=clamp(a.rest+longitudinal(input)*dt*(a.phase==='platform'?7.6:4.4),25,53);
    s.vx=damp(s.vx,steer(input)*(a.phase==='platform'?2.4:5.4),2.6,dt);
    s.x=clamp(s.x+s.vx*dt,-5,5);s.lean=damp(s.lean,steer(input),3.7,dt);
    if(a.phase==='platform'){s.x*=Math.exp(-.32*dt);if(a.timer>4.0)diveFromBridge(s,emit);}
    else if(a.phase==='fall'||a.phase==='rebound'){
      const extension=Math.max(0,a.drop-a.rest),acc=12.4-extension*2.36-(extension>0?.30:.025)*a.velocity;
      const prior=a.velocity;a.velocity+=acc*dt;a.drop=Math.max(0,a.drop+a.velocity*dt);a.high=Math.max(a.high,a.drop);
      a.z=1.4+Math.min(3.6,a.drop*.062)+Math.sin(s.time*.58)*Math.min(1.25,a.drop*.023);
      if(a.phase==='fall'&&prior>0&&a.velocity<=0){
        const error=Math.abs(a.high-tagDepth[a.round]);if(error<6.7){
          if(!a.tagged)award(s,'深度命中',117,true,emit);else award(s,'回弹到位',55,false,emit);
        }else if(!a.tagged)miss(s,error>0&&a.high<tagDepth[a.round]?'绳长偏短':'落点偏深',emit);
        a.phase='rebound';a.timer=0;s.next=a.round+1;
      }
      if(a.phase==='rebound'&&a.timer>1.18){a.phase='winch';a.timer=0;a.reelFrom=a.drop;}
    }else if(a.phase==='winch'){
      const t=clamp(a.timer/2.85,0,1);a.drop=a.reelFrom*(1-ease(t));a.z=mix(4.5,1.4,ease(t));a.velocity=-a.reelFrom*6*t*(1-t)/2.85;s.x*=Math.exp(-dt*1.8);
      if(t>=1){
        a.round++;a.phase='platform';a.timer=0;a.drop=0;a.velocity=0;a.tagged=false;s.grounded=true;s.x=0;
        if(a.round>=3){a.round=2;a.phase='complete';s.air=anchorY;s.speed=0;finish(s,emit);return;}
        emit('land','回到桥面 · 第 '+(a.round+1)+' 跳',0);
      }
    }
    const stage=a.phase==='platform'?0:a.phase==='fall'?Math.min(.66,a.high/(tagDepth[a.round]+4)*.66):a.phase==='rebound'?.66+.10*clamp(a.timer/1.18,0,1):.76+.24*clamp(a.timer/2.85,0,1);
    s.distance=Math.max(s.distance,(a.round+stage)*70);s.air=anchorY-a.drop;s.speed=Math.abs(a.velocity);
  }
  function bungeeStatus(s){const a=s.airGame;return {motion:({platform:'桥面准备',fall:a.drop>a.rest?'弹绳受力':'下落',rebound:'弹回',winch:'绞盘回收',complete:'完成三跳'})[a.phase],next:'第 '+(a.round+1)+' 跳 · 目标 '+tagDepth[a.round]+' 米 · 绳长 '+Math.round(a.rest)+' 米',label:'下落深度',value:Math.round(a.drop)+' m',meter:clamp(a.drop/78,0,1)};}
  // Rigid pieces are merged by surface type. A gate or a palm grove adds no draw calls.
  function studio(T){
    const primitives={
      box:new T.BoxGeometry(1,1,1),ball:new T.SphereGeometry(1,12,8),
      cyl:new T.CylinderGeometry(1,1,1,10),cone:new T.ConeGeometry(1,1,9),
      stone:new T.DodecahedronGeometry(1,0)
    };
    const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.85,metalness:.035,side:T.DoubleSide});
    const vt=new T.Vector3(),nm=new T.Vector3(),nmat=new T.Matrix3(),q=new T.Quaternion(),mt=new T.Matrix4(),up=new T.Vector3(0,1,0);
    const colors=new Map();
    const shade=c=>{if(c.isColor)return c;if(!colors.has(c))colors.set(c,new T.Color(c));return colors.get(c);};
    class Batch {
      constructor(){this.p=[];this.n=[];this.c=[];}
      vertex(p,n,color,k=1){this.p.push(...p);this.n.push(...n);const v=shade(color);this.c.push(v.r*k,v.g*k,v.b*k);}
      tri(a,b,c,col,k=1){const ab=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),ac=new T.Vector3(c[0]-a[0],c[1]-a[1],c[2]-a[2]),n=ab.cross(ac).normalize().toArray();this.vertex(a,n,col,k);this.vertex(b,n,col,k);this.vertex(c,n,col,k);}
      quad(a,b,c,d,col,k=1){this.tri(a,b,c,col,k);this.tri(a,c,d,col,k);}
      primitive(name,p,scale,col,rot=[0,0,0],quat=null){
        const shape=primitives[name],matrix=mt;
        if(quat)q.copy(quat);else q.setFromEuler(new T.Euler(...rot));
        matrix.compose(new T.Vector3(...p),q,new T.Vector3(...scale));nmat.getNormalMatrix(matrix);
        const pos=shape.attributes.position,norm=shape.attributes.normal,idx=shape.index,clr=shade(col);
        const count=idx?idx.count:pos.count;
        for(let j=0;j<count;j++){const i=idx?idx.getX(j):j;vt.fromBufferAttribute(pos,i).applyMatrix4(matrix);nm.fromBufferAttribute(norm,i).applyMatrix3(nmat).normalize();
          this.p.push(vt.x,vt.y,vt.z);this.n.push(nm.x,nm.y,nm.z);this.c.push(clr.r,clr.g,clr.b);}
      }
      box(p,d,col,rot){this.primitive('box',p,d,col,rot);}
      oval(p,d,col,rot){this.primitive('ball',p,d,col,rot);}
      rod(a,b,r,col){const u=new T.Vector3(...a),v=new T.Vector3(...b).sub(u),length=v.length();if(length<.0001)return;const or=new T.Quaternion().setFromUnitVectors(up,v.normalize());this.primitive('cyl',u.addScaledVector(v,length*.5).toArray(),[r,length,r],col,[],or);}
      mesh(){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3));g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));g.computeBoundingSphere();return new T.Mesh(g,material);}
    }
    return {Batch,end(){Object.values(primitives).forEach(g=>g.dispose());}};
  }
  function person(T,kit,id){
    const b=new kit.Batch(),body=new T.Group(),wing=id==='wingsuit',diver=id==='skydive';
    const jacket=wing?'#f17135':diver?'#e37c38':'#ea674a',contrast=wing?'#1e7477':diver?'#20798b':'#376778',ink='#253744',ivory='#f3e3c4';
    b.oval([0,.32,0],[.24,.36,.14],jacket,[-.08,0,0]);b.oval([0,-.035,.015],[.18,.15,.13],ink);
    b.oval([0,.84,-.045],[.157,.18,.161],wing?'#f8bb54':diver?'#e9e4c7':'#eb9148');
    b.oval([0,.85,-.148],[.145,.085,.092],'#183c4b');b.box([0,.80,.101],[.079,.071,.05],contrast);
    b.oval([0,.34,.146],[.160,.25,.113],diver?'#3e6172':contrast);
    for(const side of [-1,1]){
      const sx=n=>side*n;
      const wrist=[sx(wing?.83:diver?.53:.60),wing?.23:diver?.74:.54,-.045];
      const elbow=[sx(wing?.56:diver?.43:.42),wing?.34:diver?.39:.35,-.014],shoulder=[sx(.17),.51,-.01];
      const ankle=[sx(wing?.35:.14),-.79,.045],knee=[sx(wing?.25:.13),-.42,-.055];
      b.rod(shoulder,elbow,.087,jacket);b.oval(elbow,[.09,.087,.081],contrast);b.rod(elbow,wrist,.065,contrast);b.oval(wrist,[.064,.068,.065],ink);
      b.rod([sx(.107),-.045,.005],knee,.105,ink);b.rod(knee,ankle,.079,contrast);
      b.oval([ankle[0],-.82,-.028],[.092,.075,.142],ink);
      b.rod([sx(.125),.52,-.12],[sx(.12),.04,-.12],.025,ink);b.box([sx(.123),.22,-.137],[.057,.044,.023],ivory);
      if(wing){
        const a=[sx(.155),.435,-.015],c=[sx(.32),-.67,.022],d=[sx(.11),-.15,-.025],spine=[sx(.32),.08,-.095];
        b.tri(a,wrist,spine,jacket);b.tri(wrist,c,spine,contrast);b.tri(spine,c,d,contrast);b.tri(d,a,spine,'#ec9d45');
        b.rod(wrist,c,.016,ivory);b.rod(a,spine,.012,ivory);
        const dorsal=(px,py,zz)=>[sx(px),py,zz];
        b.tri(dorsal(.44,.26,.04),dorsal(.76,.2,.035),dorsal(.38,-.37,.05),'#ec8541');
        b.tri(dorsal(.43,.18,.052),dorsal(.53,.165,.045),dorsal(.37,-.235,.056),'#f5d091');
        for(let rib=0;rib<3;rib++)b.rod(dorsal(.26+rib*.12,.28-rib*.015,.068),dorsal(.23+rib*.045,-.27-rib*.08,.075),.008,'#669c94');
        b.tri([sx(.28),.22,-.10],[sx(.59),.185,-.055],[sx(.36),.041,-.095],ivory);
      }else if(!diver){b.rod([sx(.13),-.66,.055],[sx(.13),-.76,.055],.094,'#f4b85c');}
    }
    if(wing)b.tri([-.32,-.69,.02],[.32,-.69,.02],[0,-.04,.075],'#398783');
    const gear=b.mesh(),fabric=gear.material.clone();
    fabric.customProgramCacheKey=()=>'air-gear';
    fabric.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 suitPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsuitPosition=transformed;');
      shader.fragmentShader='varying vec3 suitPosition;\n'+shader.fragmentShader
        .replace('#include <color_fragment>',`#include <color_fragment>
          float shell=step(.69,suitPosition.y)*(1.-smoothstep(.15,.19,abs(suitPosition.x)));
          float visor=shell*smoothstep(.13,.169,-suitPosition.z);
          vec2 weave=vec2(suitPosition.x+suitPosition.z*.37,suitPosition.y)*94.;
          vec2 thread=abs(fract(weave)-.5),aa=max(fwidth(weave),vec2(.01));
          vec2 stitch=(1.-smoothstep(vec2(.06),vec2(.06)+aa,thread))*(1.-smoothstep(vec2(.25),vec2(.75),aa));
          diffuseColor.rgb*=1.+.10*(stitch.x+stitch.y)*(1.-shell);`)
        .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
          roughnessFactor=mix(mix(.86,.36,shell),.145,visor);`)
        .replace('#include <opaque_fragment>',`float grazing=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);
          vec3 reflected=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
          float skyline=smoothstep(-.13,.12,reflected.y);
          outgoingLight+=visor*(.24+.63*grazing)*mix(vec3(.024,.043,.05),vec3(.28,.54,.67),skyline);
          #include <opaque_fragment>`);
    };
    gear.material=fabric;body.add(gear);return body;
  }
  function hoop(b,x,y,z,r,scheme='air'){
    const n=32,c1=scheme==='air'?'#ed713b':'#f0ad4e',c2='#f8efc9',edge='#795c51',w=scheme==='air'?.34:.23;
    for(let i=0;i<n;i++){
      const a=TAU*i/n,e=TAU*(i+1)/n,front=z+.10,back=z-.10;
      const p=(t,rr,zz)=>[x+Math.cos(t)*rr,y+Math.sin(t)*rr,zz];
      const color=i%8<2?c2:c1;
      b.quad(p(a,r-w,front),p(a,r+w,front),p(e,r+w,front),p(e,r-w,front),color);
      b.quad(p(e,r+w,back),p(e,r+w,front),p(a,r+w,front),p(a,r+w,back),edge);
      b.quad(p(e,r-w,front),p(e,r-w,back),p(a,r-w,back),p(a,r-w,front),c2);
    }
    for(const side of [-1,1]){const xx=x+side*r*.72,yy=y-r*.73;b.tri([xx-.16,yy,z],[xx+.16,yy,z],[xx+side*.06,yy-.82,z+.10],c2);}
  }
  function ribbon(b,rows,col){
    for(let i=1;i<rows.length;i++){const p=rows[i-1],q=rows[i];b.quad(p[0],p[1],q[1],q[0],col);}
  }
  function scenicMesh(batch,family){
    const mesh=batch.mesh(),mat=mesh.material.clone();
    const T=window.THREE,surface=family==='sea'?'grass':'rock';
    const wet={value:0};mat.userData.airWet=wet;
    mat.customProgramCacheKey=()=>'air-scan-'+family;
    mat.onBeforeCompile=shader=>{
      shader.uniforms.airScan={value:ParkScans.texture(T,surface+'-diff')};
      shader.uniforms.airMicro={value:ParkScans.texture(T,surface+'-nor')};shader.uniforms.airWet=wet;
      shader.vertexShader='varying vec3 airLandPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nairLandPos=transformed;');
      shader.fragmentShader=`varying vec3 airLandPos;uniform sampler2D airScan,airMicro;uniform float airWet;
        float fieldHash(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1137,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
        float fieldNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(fieldHash(i),fieldHash(i+vec2(1.,0.)),f.x),mix(fieldHash(i+vec2(0.,1.)),fieldHash(i+1.),f.x),f.y);}
        `+shader.fragmentShader.replace('#include <color_fragment>',`
          #include <color_fragment>
          vec3 h=airLandPos;
          float base=fieldNoise(h.xz*.13);
          vec2 scanUV=${family==='sea'?'h.xz*.24':'vec2(h.z*.26+h.x*.16,h.y*.26)'};
          float scanned=0.;
          ${family==='sea'?`
            if(h.y<-.7 && diffuseColor.g>diffuseColor.r*1.12){
              float rip=sin(h.x*1.08+h.z*.56+base*7.8)*.5+.5;
              diffuseColor.rgb*=.91+.12*fieldNoise(h.xz*.047)+.095*pow(rip,6.);
            }else if(h.y<.07&&diffuseColor.g>diffuseColor.r*.91){
              scanned=1.;
              float grass=fieldNoise(h.xz*vec2(.48,.20)+base*1.3);
              float ripples=sin(h.x*2.5+h.z*.52+base*4.7)*.5+.5;
              diffuseColor.rgb*=.84+.18*grass+.10*base+.055*ripples;
            }`:`
            float mask=${family==='gorge'?'smoothstep(20.,34.,abs(h.x))*(1.-smoothstep(80.,91.,h.y))':'smoothstep(9.,22.,abs(h.x-(12.*sin(-h.z*.012)+5.6*sin(-h.z*.028+.7))))'};
            scanned=mask*smoothstep(-.03,.06,diffuseColor.r-diffuseColor.b);
            vec2 wall=vec2(h.x+h.z*.54,h.y);
            float warp=fieldNoise(wall*.095)*2.6+fieldNoise(wall*.31)*.8;
            float strata=sin(wall.y*2.05+wall.x*.17+warp*3.)*.5+.5;
            float seam=smoothstep(.82,.98,strata)*smoothstep(.24,.73,fieldNoise(wall*.27+warp*.7));
            float grit=fieldNoise(wall*1.28);
            float broken=fieldNoise(wall*vec2(.57,.86)+warp*.9);
            float outcrop=smoothstep(.36,.75,broken)*smoothstep(.43,.72,base);
            float talus=.82+.22*base+.15*grit-.27*seam-.17*outcrop;
            diffuseColor.rgb*=mix(1.,talus,mask);
            diffuseColor.rgb+=vec3(.075,.052,.027)*mask*smoothstep(.76,.94,1.-strata)*fieldNoise(wall*.21);
            if(diffuseColor.g>diffuseColor.r*1.32&&diffuseColor.b>diffuseColor.r*1.23){
              float arcs=sin(h.x*3.24+h.z*.79+3.9*fieldNoise(h.xz*vec2(.24,.18)))*.5+.5;
              float current=fieldNoise(h.xz*vec2(.52,.16));
              diffuseColor.rgb*=.82+.30*current+.15*pow(arcs,5.);
              diffuseColor.rgb+=vec3(.055,.092,.075)*smoothstep(.81,.96,arcs)*smoothstep(.46,.76,current);
            }
          `}
          float luma=dot(texture2D(airScan,scanUV).rgb,vec3(.213,.715,.072));
          float detail=clamp(luma/${family==='sea'?'0.145':'0.113'},.36,1.93);
          diffuseColor.rgb*=mix(1.,(.52+.48*detail)*(1.-.16*airWet),scanned);
        `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
          vec3 dp1=dFdx(-vViewPosition),dp2=dFdy(-vViewPosition);
          vec2 du1=dFdx(scanUV),du2=dFdy(scanUV);
          vec3 a=cross(dp2,normal),b=cross(normal,dp1),t=a*du1.x+b*du2.x,bi=a*du1.y+b*du2.y;
          float inv=inversesqrt(max(max(dot(t,t),dot(bi,bi)),.0000001));
          vec2 micro=texture2D(airMicro,scanUV).xy*2.-1.;
          normal=normalize(normal+scanned*inv*(t*micro.x+bi*micro.y)*.55);`)
        .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
          roughnessFactor=mix(roughnessFactor,.37,scanned*airWet*.77);`);
    };
    mesh.material=mat;return mesh;
  }
  function distantRidge(b,cx,cz,radius,base,height,col,seed){
    const count=110,rings=[[],[],[]];
    for(let i=0;i<count;i++){const t=i*TAU/count;
      const profile=.38+.27*Math.sin(3*t+seed)+.21*Math.cos(7*t+1.3)+.12*Math.sin(13*t+seed);
      for(let j=0;j<3;j++){
        const r=radius*(.80+j*.11+.03*Math.sin(t*4+seed));
        const y=j===0?base-30:j===1?base+height*(profile*.34+.02):base+height*(profile+.18*noise(i,seed));
        rings[j].push([cx+r*Math.cos(t),y,cz+r*Math.sin(t)]);
      }
    }
    for(let i=0;i<count;i++)for(let j=0;j<2;j++){const k=(i+1)%count;b.quad(rings[j][i],rings[j][k],rings[j+1][k],rings[j+1][i],col,.86+.13*noise(i+5*j,seed));}
  }
  function wingsWorld(T,kit,root) {
    const b=new kit.Batch(),cols=[-158,-110,-80,-60,-47,-40,-34,-29,-25,-21,-18,-14,-10,-5,0,5,10,14,18,21,25,29,34,40,47,60,80,110,158];
    const vertex=(a,d)=>[wingCenter(d)+a,cliff(a,d),-d];
    const stoneTone=new T.Color('#b57658'),sandTone=new T.Color('#dfa979'),mossTone=new T.Color('#89977a'),tone=new T.Color(),normal=new T.Vector3();
    const sample=(a,d)=>{
      const sx=(cliff(a+.48,d)-cliff(a-.48,d))/.96;
      const sd=(cliff(a,d+.6)-cliff(a,d-.6))/1.2-sx*(wingCenter(d+.6)-wingCenter(d-.6))/1.2;
      normal.set(-sx,1,sd).normalize();
      const outer=Math.abs(a),rock=ease((outer-13)/13)*(1-ease((outer-52)/35)),sun=.5+.5*Math.sin(d*.056+a*.14);
      tone.copy(sandTone).lerp(stoneTone,clamp(rock*(.56+.65*(1-normal.y)),0,1)).lerp(mossTone,1-ease((outer-3)/8)).multiplyScalar(.93+.085*sun);
      return {p:vertex(a,d),n:normal.toArray(),c:tone.clone()};
    };
    let row=cols.map(a=>sample(a,-76));
    for(let d=-76;d<956;d+=4){const next=cols.map(a=>sample(a,d+4));
      for(let i=0;i<cols.length-1;i++){
        for(const v of [row[i],row[i+1],next[i+1],row[i],next[i+1],next[i]])b.vertex(v.p,v.n,v.c);
      }row=next;
    }
    const river=[],white=[];
    for(let d=-72;d<968;d+=4){
      const x=wingCenter(d)+Math.sin(d*.049)*1.40,y=lineHeight(d)-27.4,w=3.3+.86*Math.sin(d*.027);
      river.push([[x-w,y,-d],[x+w,y,-d]]);
      const k=.60*Math.sin(d*.077);white.push([[x+k,y+.052,-d],[x+k+.05+.12*Math.pow(Math.sin(d*.037),2),y+.055,-d]]);
    }
    ribbon(b,river,'#31928d');ribbon(b,white,'#85c6b3');
    for(let d=-54;d<944;d+=5){
      const side=Math.sin(d*.19)>0?1:-1,x=wingCenter(d),wet=side*(4.7+noise(d,4)*3.6),p=vertex(wet,d);
      if(noise(d,43)>.38){
        const h=1.3+noise(d,17)*2.4;
        b.rod([p[0],p[1]-.18,p[2]],[p[0],p[1]+h*.65,p[2]],.083,'#756343');
        for(let j=0;j<3;j++)b.primitive('stone',[p[0]+Math.sin(j*2.2)*h*.19,p[1]+h*(.50+j*.16),p[2]+Math.cos(j*2.2)*h*.15],[h*.36,h*.27,h*.33],j===2?'#869b62':'#688361',[0,j,0]);
      }
      if(noise(d,21)>.52){
        const offset=side*(1.4+noise(d,5)*1.3),yy=lineHeight(d)-27.35;
        b.primitive('stone',[x+offset,yy+.12,-d],[.43,.28,.66],'#83877a',[0,d,.07]);
        for(let k=0;k<3;k++){
          const curl=[];for(let v=0;v<5;v++){const dd=d+v*.65+k*.45,xr=wingCenter(dd)+offset+side*(.18+v*.15)+Math.sin(v*.9+k)*.12,hh=lineHeight(dd)-27.31;
            curl.push([[xr,hh,-dd],[xr+.10+k*.045,hh+.011,-dd]]);}ribbon(b,curl,k%2?'#a4d3c4':'#d5e6ce');
        }
      }
    }
    for(let d=-55;d<945;d+=8)for(const side of [-1,1]){
      const a=side*(26+noise(d,side)*17),p=vertex(a,d),r=1.4+noise(d,8)*3.5,h=1.7+noise(d,6)*4.2;
      if(noise(d,side*7)>.47)b.primitive('stone',[p[0],p[1]-h*.40,p[2]],[r,h,r*1.45],'#ac785b',[.12,d*.03,.05]);
      const k=side*(13+noise(d,side+80)*10),kp=vertex(k,d+1.3),ht=2+noise(d,side+90)*3.5;
      if(noise(d,side*7)<.4&&Math.abs(cliff(k+.4,d+1.3)-cliff(k-.4,d+1.3))<.8){kp[1]-=.22;b.rod(kp,[kp[0]+.13,kp[1]+ht,kp[2]],.11,'#796c51');b.primitive('cone',[kp[0],kp[1]+ht*.7,kp[2]],[ht*.31,ht*.74,ht*.31],'#627c62');}
    }
    for(const [d,gx,gy] of wingGates)hoop(b,wingCenter(d)+gx,lineHeight(d)+gy,-d,4.8);
    // The two freestanding rock bridges cross above the gliding corridor.
    for(const d of [242,569]){
      const cx=wingCenter(d),y=lineHeight(d),col='#b67c59';
      const points=[];for(let i=0;i<=14;i++){const theta=i*Math.PI/14;points.push([cx+Math.cos(theta)*25,y-2+Math.sin(theta)*24,-d+Math.sin(theta*2)*1.8]);}
      for(let i=1;i<points.length;i++){
        b.rod(points[i-1],points[i],2.4+noise(i,d)*1.3,col);if(i%3===1)b.primitive('stone',points[i],[3.5,3.1,3.7],'#bf8e66');
      }
    }
    const dock=[wingCenter(0),lineHeight(0)-1.65,3.2];b.box(dock,[4.5,.32,6.8],'#7f6754');
    for(const side of [-1,1]){b.rod([dock[0]+side*2,dock[1],5],[dock[0]+side*2,dock[1]+1.12,5],.081,'#cc7048');}
    const d=795,cx=wingCenter(d),yy=lineHeight(d);
    for(const side of [-1,1]){b.rod([cx+side*7,yy-8,-d],[cx+side*7,yy+6,-d],.19,'#d88c56');}
    for(let i=0;i<20;i++)b.box([cx-6.65+i*.7,yy+5.7,-d],[.71,.65,.18],i%2?'#f3e4c2':'#495f63');
    distantRidge(b,0,-370,960,-20,215,'#aa9383',11);
    root.add(scenicMesh(b,'sand'));
  }
  function groundDisk(b,cx,y,cz,r,col,n=64){
    for(let j=0;j<n;j++){const t=j*TAU/n,u=(j+1)*TAU/n;b.tri([cx,y,cz],[cx+r*Math.cos(u),y,cz+r*Math.sin(u)],[cx+r*Math.cos(t),y,cz+r*Math.sin(t)],col);}
  }
  function atoll(b,cx,cz,rx,rz,seed,main=false){
    const n=45,rings=[[],[],[],[],[]];
    for(let i=0;i<n;i++){
      const t=i*TAU/n,edge=1+.095*Math.sin(t*3+seed)+.041*Math.sin(t*7+seed*.49)+.033*(noise(i,seed)-.5);
      for(let k=0;k<5;k++){
        const f=[1.08,1.02,.96,.88,.77][k],y=[-1.55,-1.25,-.9,-.14,main?.04:1.4+1.2*Math.sin(t*2+seed)][k];
        rings[k].push([cx+rx*Math.cos(t)*edge*f,y,cz+rz*Math.sin(t)*edge*f]);
      }
    }
    const colors=['#66b9b4','#a5d4bb','#e8d7af','#97a87a'];
    for(let i=0;i<n;i++){const j=(i+1)%n;for(let k=0;k<4;k++)b.quad(rings[k][i],rings[k][j],rings[k+1][j],rings[k+1][i],colors[k]);b.tri([cx,main?.04:3.2,cz],rings[4][j],rings[4][i],main?'#8fa375':'#77976d');}
  }
  function fieldPlot(b,cx,cz,width,depth,phase){
    const point=(x,z,y)=>[cx+x+z*.16,y,cz+z];
    const left=-width/2,right=width/2,front=-depth/2,back=depth/2;
    b.quad(point(left,back,.105),point(right,back,.105),point(right,front,.105),point(left,front,.105),'#bcaa7c');
    const count=Math.floor(width/.93);
    for(let i=0;i<count;i++){
      const r=left+.47+i*(width-.6)/count,col=i%5===0?'#b29d66':i%3===0?'#849153':'#81955e';
      const rowsL=[],rowsR=[];
      for(let j=0;j<7;j++){
        const z=front+.42+(depth-.84)*j/6,bend=.16*Math.sin(z*.41+phase)+.045*Math.sin(z+phase);
        rowsL.push([point(r+bend-.27,z,.13),point(r+bend,z,.24)]);rowsR.push([point(r+bend,z,.24),point(r+bend+.26,z,.12)]);
      }ribbon(b,rowsL,col);ribbon(b,rowsR,'#879459');
    }
    for(const z of [front,back])for(let i=0;i<4;i++){const [x,,zz]=point(left+width*i/3,z,0);b.rod([x,.08,zz],[x,.78,zz],.050,'#8f805c');}
    b.rod(point(left,front,.49),point(right,front,.49),.034,'#ae9269');
  }
  function shoreFoam(b,cx,cz,rx,rz,seed){
    const n=96;
    for(let band=0;band<2;band++)for(let i=0;i<n;i++){
      if(noise(Math.floor(i/3)+seed,band+24)<(band?.45:.20))continue;
      const at=(index,w)=>{const θ=index*TAU/n;
        const radial=1+.095*Math.sin(θ*3+seed)+.041*Math.sin(θ*7+seed*.49);
        const wave=(1.074+.039*band+.013*Math.sin(θ*11+band*3))*radial;
        return [cx+(wave+w)*rx*Math.cos(θ),-1.46-band*.16,cz+(wave+w)*rz*Math.sin(θ)];};
      b.quad(at(i,0),at(i+1,0),at(i+1,.006),at(i,.006),band?'#abd3c7':'#d5e7ce');
    }
  }
  function palm(b,x,z,h,phase){
    const base=[x,.16,z],mid=[x+h*.12,h*.56,z+.12],top=[x+h*.04,h,z-.12];
    b.rod(base,mid,h*.039,'#9a8366');b.rod(mid,top,h*.031,'#9b876a');
    for(let k=0;k<8;k++){const a=phase+k*TAU/8,dx=Math.cos(a),dz=Math.sin(a),l=h*(.37+noise(k,phase)*.19);
      const bend=[top[0]+dx*l*.53,top[1]+h*.13,top[2]+dz*l*.53],tip=[top[0]+dx*l,top[1]-h*.16,top[2]+dz*l];
      const lft=[bend[0]-dz*h*.061,bend[1]-.08,bend[2]+dx*h*.061],rgt=[bend[0]+dz*h*.061,bend[1]-.08,bend[2]-dx*h*.061];
      b.tri(top,lft,bend,'#4e8165');b.tri(top,bend,rgt,'#759864');b.tri(lft,tip,bend,'#50896b');b.tri(bend,tip,rgt,'#699368');
    }
  }
  function sailboat(b,x,z,angle,col){
    const dx=Math.cos(angle),dz=Math.sin(angle),at=(w,h,l)=>[x+w*dx+l*dz,-.95+h,z-w*dz+l*dx];
    b.oval(at(0,.12,0),[.84,.30,2.1],col,[0,angle,0]);b.rod(at(0,0,0),at(0,4.3,0),.055,'#5b716f');
    b.tri(at(0,.65,-.12),at(0,4.15,-.08),at(0,.77,-1.6),'#f4e6c9');b.tri(at(.03,.7,.15),at(.03,3.54,.10),at(.03,.62,1.45),col);
  }
  function islandWorld(T,kit,root){
    const b=new kit.Batch();
    b.box([0,-2.0,0],[1850,.52,1850],'#4c959e');
    // Long broken swells and several distinct islands make the drop readable from altitude.
    for(let j=0;j<430;j++){
      const x=(noise(j+7,32)*2-1)*640,z=(noise(j+81,43)*2-1)*640,len=2+noise(j,53)*11,y=-1.69;
      b.tri([x-len,y,z],[x+len,y,z+.22],[x+len*.36,y+.026,z+.29+noise(j,9)*.48],j%4?'#72b1b1':'#b1d1ca');
    }
    atoll(b,0,0,87,69,5,true);shoreFoam(b,0,0,87,69,5);
    fieldPlot(b,-32,-11,13.7,17.4,1);fieldPlot(b,-47,-14,11.2,15.3,2);
    fieldPlot(b,-32,6.6,12.4,12.8,3);fieldPlot(b,26,10,9,15,5);fieldPlot(b,26,-30,13.8,10.9,7);
    const path=[];for(let j=0;j<=25;j++){const t=j/25,z=-22+66*t,x=34*Math.cos(t*Math.PI)-1.8*Math.sin(t*TAU*2);
      // A perimeter service lane skirts the actual landing target.
      const xx=Math.hypot(x,z)<19?(x<0?-1:1)*Math.sqrt(Math.max(0,19*19-z*z)):x;
      path.push([[xx-.76,.101,z],[xx+.76,.101,z]]);}
    ribbon(b,path,'#d2c197');
    for(const [x,z,rx,rz,k] of [[-126,-96,37,16,3],[120,-110,37,53,14],[94,111,28,15,27],[-176,100,67,25,8],[-66,-238,71,29,16],[254,-46,48,28,63]]){atoll(b,x,z,rx,rz,k);shoreFoam(b,x,z,rx,rz,k);}
    for(let j=0;j<65;j++){
      const t=TAU*noise(j,1),rad=.52+.29*noise(j,68),x=Math.cos(t)*76*rad,z=Math.sin(t)*58*rad;
      if(Math.hypot(x,z)>34&&!(x<-19&&x>-55&&z>-24&&z<15)&&!(x>18&&x<33&&z<18&&z>-36))palm(b,x,z,3.1+noise(j,41)*4.0,j+.5);
    }
    for(let j=0;j<18;j++){
      const x=-127+Math.sin(j*3.5)*18,z=-96+Math.cos(j*3.6)*11;palm(b,x,z,3.1+noise(j,52)*5,j);
    }
    const circle=['#e8ca8c','#e68553','#f1d7ae','#e78553','#f2d6a3','#298c90'];
    [18,16.4,13.7,10.1,6.4,3.6].forEach((r,j)=>groundDisk(b,0,.077+j*.015,0,r,circle[j]));
    b.box([0,.19,0],[2.8,.04,.28],'#fff0cf');b.box([0,.19,0],[.28,.04,2.8],'#fff0cf');
    const lx=38,lz=-22;
    b.primitive('cyl',[lx,1.3,lz],[3.8,2.5,3.8],'#e5d5b6');
    for(let j=0;j<5;j++)b.primitive('cyl',[lx,3+j*2.5,lz],[2.05-j*.16,2.5,2.05-j*.16],j%2?'#ce694b':'#efe6c9');
    b.primitive('cyl',[lx,14.5,lz],[2.2,.30,2.2],'#52696a');b.primitive('cyl',[lx,15.25,lz],[1.18,1.4,1.18],'#d5c789');b.primitive('cone',[lx,16.69,lz],[1.65,1.74,1.65],'#bb684e');
    for(let level=0;level<4;level++)b.box([lx-.58,level*2.57+3.72,lz+1.72-level*.14],[.43,.64,.14],'#4c6769');
    b.box([lx,1.18,lz+3.71],[1.05,2.1,.17],'#597276');
    for(let j=0;j<6;j++)b.box([lx,.12+j*.16,lz+5.61-j*.31],[1.54,.22,.48],'#bfba9e');
    b.box([lx+5.4,1.2,lz+2.3],[4.8,2.4,3.5],'#d8c6a4');b.box([lx+5.4,2.48,lz+2.3],[5.2,.31,3.9],'#9e6450',[-.08,0,0]);b.box([lx+5.3,1.2,lz+4.08],[1.56,.82,.10],'#739393');
    const awningX=-22,awningZ=17;
    for(const x of [-2.4,2.4])for(const z of [-1.6,1.6])b.rod([awningX+x,.06,awningZ+z],[awningX+x,2.81,awningZ+z],.046,'#736f60');
    b.quad([awningX-2.6,2.78,awningZ+1.8],[awningX+2.6,2.78,awningZ+1.8],[awningX+2.6,3.49,awningZ],[awningX-2.6,3.49,awningZ],'#e19b62');
    b.quad([awningX-2.6,3.49,awningZ],[awningX+2.6,3.49,awningZ],[awningX+2.6,2.78,awningZ-1.8],[awningX-2.6,2.78,awningZ-1.8],'#e8c98b');
    b.box([awningX,.72,awningZ],[3.7,.24,1.1],'#9d8866');
    for(let j=0;j<9;j++){const t=j*TAU/9;b.rod([lx+1.85*Math.cos(t),14.5,lz+1.85*Math.sin(t)],[lx+1.85*Math.cos(t),15.2,lz+1.85*Math.sin(t)],.036,'#627777');}
    for(const side of [-1,1]){const x=-33+side*3.25;b.box([x,1.14,21],[5.9,2.18,4.9],side>0?'#b4cbae':'#e3c999');b.box([x,2.51,21],[6.3,.42,5.4],'#72938c',[-.07,0,0]);}
    for(let i=0;i<28;i++)b.box([-32,-.2,44+i*.63],[3.1,.32,.57],'#b68967');
    for(let i=0;i<6;i++){b.rod([-33.2,-1.6,43+i*3.6],[-33.2,.55,43+i*3.6],.12,'#876e56');b.rod([-30.8,-1.6,43+i*3.6],[-30.8,.55,43+i*3.6],.12,'#876e56');}
    sailboat(b,-38,66,.4,'#d7784e');sailboat(b,-22,69,-.9,'#239291');sailboat(b,67,-60,.7,'#ca9358');
    for(let j=0;j<8;j++){const z=32+j*6;b.oval([45+Math.sin(j*.8)*2,-.94,z],[.53,.56,.53],'#d77b50');}
    b.rod([18,.1,7],[18,5.8,7],.10,'#758784');
    const sock=new kit.Batch();for(let i=0;i<5;i++)sock.rod([i*.39,-i*.09,0],[(i+1)*.39,-(i+1)*.09,0],.32-i*.044,i%2?'#eee7cc':'#ef7753');
    const windsock=sock.mesh();windsock.position.set(18,5.75,7);root.add(scenicMesh(b,'sea'),windsock);
    const airplane=new kit.Batch();airplane.oval([0,0,0],[1.05,.95,3.5],'#d5c396');airplane.oval([0,.55,-.8],[.82,.53,1.29],'#456872');airplane.box([0,.73,-.37],[10,.17,1.37],'#e2b763');airplane.box([0,.39,2.47],[3.6,.13,.75],'#d28b59');airplane.box([0,1.0,2.55],[.18,1.4,.83],'#c57853');
    const plane=airplane.mesh();plane.position.set(-19,252,12);root.add(plane);
    return {windsock,plane};
  }
  function parachute(T,kit){
    const b=new kit.Batch(),susp=new kit.Batch(),group=new T.Group(),lines=new T.Group();
    const ctrl=(x,z,lower=false)=>{
      const u=x/4.35,t=(z+1.42)/2.8,cell=(x+4.35)/.87;
      const rib=Math.sin(Math.PI*(cell-Math.floor(cell)));
      return [x,4.5-.84*u*u+.44*Math.sin(Math.PI*t)+.105*rib-(lower?.28:0),z+.24*u*u];
    };
    const shell=['#e47645','#e9954d','#f4c26b','#f0e2ab','#3e9eaa','#3296a2','#ecdd9b','#edba66','#e7934b','#dd7045'];
    for(let i=0;i<10;i++)for(let half=0;half<4;half++){
      const x=-4.35+i*.87+half*.2175,x1=x+.2175;
      for(let j=0;j<7;j++){
        const z=-1.42+j*.40,z1=z+.40;b.quad(ctrl(x,z),ctrl(x,z1),ctrl(x1,z1),ctrl(x1,z),shell[i]);
        b.quad(ctrl(x,z,true),ctrl(x1,z,true),ctrl(x1,z1,true),ctrl(x,z1,true),i%3?'#edce84':'#448e91',.91);
      }
      const z0=-1.42;b.quad(ctrl(x,z0,true),ctrl(x,z0),ctrl(x1,z0),ctrl(x1,z0,true),i%2?'#647578':'#8c795c');
    }
    for(const x of [-4.35,4.35])for(let j=0;j<7;j++){const z=-1.42+j*.4;b.quad(ctrl(x,z),ctrl(x,z,true),ctrl(x,z+.4,true),ctrl(x,z+.4),'#c08754');}
    for(let i=0;i<=10;i++){
      const x=-4.35+i*.87;
      b.rod(ctrl(x,-1.42,true),ctrl(x,-1.42),.031,'#f7e4ac');
      if(i%2===0)for(const z of [-1.0,.95])susp.rod([Math.sign(x||1)*.30,.48,-.02],ctrl(x,z,true),.012,'#e6dfc7');
    }
    group.add(b.mesh());lines.add(susp.mesh());return {canopy:group,lines};
  }
  function bridgeWorld(T,kit,root){
    const b=new kit.Batch(),bank=(x,z)=>{
      const toe=14+4*Math.sin(z*.028+Math.sign(x))+3*Math.cos(z*.047),u=clamp((Math.abs(x)-toe)/46,0,1);
      return -1.5+u*(75+17*Math.sin(z*.018+Math.sign(x)*.8))+Math.max(0,Math.abs(x)-67)*.33+u*(4.3*Math.sin(x*.17+z*.036)+2*Math.sin(z*.15));
    };
    const xs=[-195,-137,-99,-75,-67,-60,-55,-49,-45,-40,-37,-34,-31,-27,-22,-17,-11,0,11,17,22,27,31,34,37,40,45,49,55,60,67,75,99,137,195];
    for(let z=-235;z<240;z+=6)for(let i=0;i<xs.length-1;i++){
      const a=xs[i],c=xs[i+1],p=(x,zz)=>[x,bank(x,zz),zz],loc=Math.abs((a+c)*.5);
      const col=loc<20?'#949887':loc<49?['#717f7b','#81918a','#858e81','#777f77'][Math.floor(noise(i,z)*4)]:['#719477','#77916e','#64846c'][Math.floor(noise(i,z)*3)];
      b.quad(p(a,z+6),p(c,z+6),p(c,z),p(a,z),col,.93+noise(i,z+15)*.08);
    }
    const water=[],foam=[[],[],[]];for(let z=-235;z<241;z+=3){
      const x=2.8*Math.sin(z*.029),y=-.78+.075*Math.sin(z*.08),w=10.3+2*Math.sin(z*.048);
      water.push([[x-w,y,z],[x+w,y,z]]);
      for(let j=0;j<3;j++){const lane=x+(j-1)*4+Math.sin(z*.102+j)*.85;foam[j].push([[lane,y+.035,z],[lane+.05+.35*Math.pow(Math.sin(z*.07+j),4),y+.035,z]]);}
    }
    ribbon(b,water,'#438f8c');for(const f of foam)ribbon(b,f,'#afd1bf');
    for(let j=0;j<190;j++){
      const z=(noise(j,72)-.5)*460,x=(j%2?1:-1)*(34+noise(j,13)*70),y=bank(x,z),h=2.9+noise(j,34)*6.4;
      if(j%4===0)b.primitive('stone',[x,y-h*.34,z],[h*.48,h*.60,h*.53],'#899085',[.06,j,.12]);
      else if(Math.abs(bank(x+.4,z)-bank(x-.4,z))<.78){b.rod([x,y-.55,z],[x,y+h*.78,z],h*.033,'#716858');b.primitive('cone',[x,y+h*.52,z],[h*.23,h*.78,h*.23],j%2?'#3d7163':'#527b62');b.primitive('cone',[x,y+h*.79,z],[h*.16,h*.48,h*.16],'#63856a');}
    }
    // The cantilevered launch platform projects past the main deck. Its anchor
    // is the same world point as the elastic simulation and the rendered rope.
    b.box([0,91.40,-4.7],[154,.70,4.6],'#65827e');
    for(let x=-74;x<=74;x+=2)b.box([x,91.83,-4.7],[1.91,.15,4.5],x%4?'#ac9780':'#b7a085');
    for(const zz of [-7.05,-2.34]){
      b.box([0,92.99,zz],[152,.11,.11],'#747e77');
      for(let x=-74;x<76;x+=3)b.rod([x,91.8,zz],[x,93.05,zz],.055,'#598078');
      const span=52,points=[];for(let x=-72;x<=72;x+=2){
        const xx=Math.abs(x),y=xx<=span?95.0+21*Math.pow(xx/span,2):116-(xx-span)*.83;points.push([x,y,zz]);
        if(x%6===0){b.rod([x,91.92,zz],[x,y,zz],.053,'#81918a');}
      }
      for(let i=1;i<points.length;i++)b.rod(points[i-1],points[i],.155,'#42666a');
    }
    for(let x=-69;x<69;x+=4)for(const zz of [-6.98,-2.43]){
      b.rod([x,91.45,zz],[x+2,90.32,zz],.09,'#52716f');b.rod([x+2,90.32,zz],[x+4,91.45,zz],.09,'#52716f');
    }
    b.box([0,90.3,-6.98],[144,.15,.15],'#587976');b.box([0,90.3,-2.43],[144,.15,.15],'#587976');
    for(const xx of [-52,52]){
      for(const zz of [-7.4,-2.0]){b.box([xx,95,zz],[1.0,43,.97],'#b8785a');b.box([xx,114.7,zz],[1.21,1.25,1.22],'#d89d72');}
      b.box([xx,113.4,-4.72],[1.08,.93,6.3],'#ce8e66');
      b.rod([xx,96,-7.4],[xx,111,-2.0],.19,'#a6755c');b.rod([xx,96,-2.0],[xx,111,-7.4],.19,'#a6755c');
    }
    b.box([0,91.62,-.31],[4.15,.53,4.1],'#bba78c');b.box([0,91.91,1.48],[4.05,.10,.38],'#f29a58');
    for(const side of [-1,1]){b.box([side*2,92.37,-.45],[.095,1.34,3.8],'#63857d');b.rod([side*1.7,91.4,1.2],[side*1.7,88.4,-2.4],.14,'#52746f');}
    b.rod([-2,93.15,1.1],[0,93.15,-.25],.11,'#db985b');b.oval([0,93.15,-.25],[.24,.21,.20],'#e8b169');
    for(let j=0;j<3;j++){
      const p=[tagX[j],anchorY-tagDepth[j],4.8],col=['#f5a455','#e98451','#f4cf75'][j];
      b.rod([p[0]-4.6,p[1]-.1,p[2]],[p[0]-2.4,p[1]-.1,p[2]],.048,'#8ca49b');
      b.tri([p[0]-3.55,p[1]+.48,p[2]],[p[0]-2.15,p[1]+.12,p[2]],[p[0]-3.55,p[1]-.31,p[2]],col);
    }
    distantRidge(b,0,0,290,-14,115,'#71877d',18);distantRidge(b,0,0,370,-21,145,'#82918a',6);
    root.add(scenicMesh(b,'gorge'));
    const ringMesh=new kit.Batch();hoop(ringMesh,0,0,0,2.55,'tag');const target=ringMesh.mesh();root.add(target);return target;
  }
  function liveRope(T,root){
    const spans=32,sides=7,n=(spans+1)*sides,points=new Float32Array(n*3),normals=new Float32Array(n*3),colors=new Float32Array(n*3),idx=[];
    const gold=new T.Color('#efad5a'),ink=new T.Color('#64594b');
    for(let j=0;j<=spans;j++)for(let k=0;k<sides;k++){
      const at=(j*sides+k)*3,c=(j+k)%7===0?ink:gold;colors[at]=c.r;colors[at+1]=c.g;colors[at+2]=c.b;
      if(j<spans){const a=j*sides+k,b=j*sides+(k+1)%sides,c1=b+sides,d=a+sides;idx.push(a,b,c1,a,c1,d);}
    }
    const geo=new T.BufferGeometry(),pos=new T.BufferAttribute(points,3).setUsage(T.DynamicDrawUsage),normal=new T.BufferAttribute(normals,3).setUsage(T.DynamicDrawUsage);
    geo.setAttribute('position',pos);geo.setAttribute('normal',normal);geo.setAttribute('color',new T.BufferAttribute(colors,3));geo.setIndex(idx);
    const cord=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.9,side:T.DoubleSide}));cord.frustumCulled=false;root.add(cord);
    const pin=new T.Vector3(0,93.15,-.25),center=new T.Vector3(),tangent=new T.Vector3(),across=new T.Vector3(),other=new T.Vector3(),blue=new T.Vector3(0,0,1);
    function update(to,rest,time){
      const sag=clamp((rest-pin.distanceTo(to))*.31,0,12);
      for(let j=0;j<=spans;j++){
        const t=j/spans,w=Math.sin(Math.PI*t);center.copy(pin).lerp(to,t);
        center.x+=w*(.22+sag*.055)*Math.sin(1.6*t+time*.55);center.y-=w*sag;center.z+=w*(.25+sag*.16);
        tangent.copy(to).sub(pin);tangent.y-=Math.cos(Math.PI*t)*Math.PI*sag;tangent.z+=Math.cos(Math.PI*t)*Math.PI*(.25+sag*.16);tangent.normalize();
        across.crossVectors(tangent,blue).normalize();other.crossVectors(tangent,across).normalize();
        for(let k=0;k<sides;k++){const angle=k*TAU/sides+.10*j,co=Math.cos(angle),si=Math.sin(angle),x=co*across.x+si*other.x,y=co*across.y+si*other.y,z=co*across.z+si*other.z,at=(j*sides+k)*3;
          points[at]=center.x+x*.087;points[at+1]=center.y+y*.087;points[at+2]=center.z+z*.087;normals[at]=x;normals[at+1]=y;normals[at+2]=z;}
      }
      pos.needsUpdate=normal.needsUpdate=true;
    }
    return update;
  }
  function previewLens(camera,preview){
    const aspect=camera.aspect||1;
    if(preview){const w=1000,h=w/aspect;camera.setViewOffset(w,h,-w*(aspect<1.1?.06:.16),h*(aspect<1.1?.10:.02),w,h);}
    else camera.clearViewOffset();
  }
  function createScene(id,ctx){
    const {T,root,camera}=ctx,kit=studio(T),athlete=person(T,kit,id),rig=new T.Group();
    rig.add(athlete);root.add(rig);
    let canopy=null,island=null,target=null,rope=null;
    if(id==='wingsuit')wingsWorld(T,kit,root);
    else if(id==='skydive'){island=islandWorld(T,kit,root);canopy=parachute(T,kit);rig.add(canopy.canopy,canopy.lines);}
    else {target=bridgeWorld(T,kit,root);rope=liveRope(T,root);}
    kit.end();
    const weatherUniforms=[];
    root.traverse(o=>{if(o.material?.userData.airWet)weatherUniforms.push(o.material.userData.airWet)});
    const pos=new T.Vector3(),look=new T.Vector3(),end=new T.Vector3();
    function drawWing(s,preview,t){
      const a=s.airGame,d=preview?53:s.distance,x=wingCenter(d)+(preview?-1.45:s.x),y=lineHeight(d)+(preview?1.3:a.offset),z=-d;
      const yaw=-Math.atan((wingCenter(d+1)-wingCenter(d-1))*.5),lean=preview?-.34:s.lean;
      rig.position.set(x,y,z);rig.rotation.order='YXZ';rig.rotation.set(0,yaw,-lean*.58+a.roll);
      athlete.rotation.set(-1.41-(preview?.08:a.pitch*.21),0,0);
      return {x,y,z,lookX:wingCenter(d+11),yaw};
    }
    function drawDive(s,preview,t){
      const a=s.airGame,x=preview?-8:s.x,y=preview?15.5:a.alt+.86,z=preview?12:a.z;
      const gust=s.weather==='flurry'||s.weather==='snowfall'?1:.35;
      const opened=preview?1:a.open,swing=(.034*Math.sin(t*1.45)+gust*.021*Math.sin(t*2.12+.6))*opened;
      rig.position.set(x,y,z);rig.rotation.set(swing,0,-s.lean*.22*opened,'YXZ');
      athlete.rotation.set(-1.36*(1-opened)-.06*opened,0,-s.lean*.28*(1-opened));
      canopy.canopy.visible=canopy.lines.visible=opened>.008;
      const k=Math.max(.008,ease(opened));canopy.canopy.scale.set(k,k,k);canopy.lines.scale.set(k,k,k);
      canopy.canopy.scale.y*=1.+gust*.013*Math.sin(t*3.7)*opened;
      island.windsock.rotation.y=.62+.32*Math.sin(t*.56)+.16*Math.sin(t*1.27);
      island.plane.position.set(-14-t*.48,252+Math.sin(t*.6)*.22,14+t*.24);
      return {x,y,z,open:opened};
    }
    function drawBungee(s,preview,t){
      const a=s.airGame,drop=preview?7.5+.32*Math.sin(t*.23):a.drop,x=preview?.5:s.x,y=anchorY-drop,z=preview?4.25:a.z;
      rig.position.set(x,y,z);
      const inversion=preview?.96:ease((drop-1)/14);
      rig.rotation.set(-inversion*2.84+s.lean*.09,.17*Math.sin(t*.71)*inversion,s.lean*.34,'YXZ');
      athlete.rotation.set(0,0,0);rig.updateMatrixWorld(true);
      end.set(0,-.74,.038).applyMatrix4(rig.matrixWorld);rope(end,a.rest,t);
      target.position.set(tagX[a.round],anchorY-tagDepth[a.round],4.8);target.visible=a.phase!=='complete';
      return {x,y,z,drop};
    }
    function render(s){
      if(!s.airGame)return;
      for(const uniform of weatherUniforms)uniform.value=s.weather==='snowfall'?1:s.weather==='inversion'?.23:0;
      const preview=s.mode==='preview'&&!s.inspectView,t=s.time||0;
      const p=id==='wingsuit'?drawWing(s,preview,t):id==='skydive'?drawDive(s,preview,t):drawBungee(s,preview,t);
      const {x,y,z}=p,view=preview?'preview':s.cameraMode||'chase',portrait=(camera.aspect||1)<1;
      athlete.visible=view!=='helmet';let fov=58;
      if(id==='wingsuit'){
        if(view==='preview'){pos.set(x-1.02,y+1.41,z+3.62);look.set(x+.07,y+.04,z-.39);fov=53;}
        else if(view==='helmet'){pos.set(x,y+.23,z-.63);look.set(p.lookX+s.x*.22,y-1.8,z-13);fov=79;}
        else if(view==='side'){pos.set(x+5.4,y+1.35,z+1.1);look.set(x,y-.21,z-.46);fov=56;}
        else if(view==='wide'){pos.set(x-4.2,y+3.55,z+8.4);look.set(x+1,y-1.7,z-6.7);fov=57;}
        else{pos.set(x+.63,y+1.50,z+3.45);look.set(x+(p.lookX-wingCenter(s.distance))*.33,y-1.04,z-4.7);fov=65;}
      }else if(id==='skydive'){
        if(view==='preview'){pos.set(x-4.6,y+7.15,z+10);look.set(x+1.45,y+1.55,z-1.3);fov=51;}
        else if(view==='helmet'){pos.set(x,y+(p.open>.6?.78:.12),z-.30);look.set(x,y-(p.open>.6?7:14),z-9);fov=82;}
        else if(view==='side'){pos.set(x+8.1,y+4.8,z+1.8);look.set(x,y+1.5*p.open,z-.4);fov=57;}
        else if(view==='wide'){pos.set(x-8,y+8.1,z+12.5);look.set(x*.83,y-.48,z-3.5);fov=61;}
        else{pos.set(x+1.25+p.open*1.9,y+5.9+p.open*1.2,z+3.7+p.open*3.1);look.set(x*.96,y-4.9+p.open*.45,z-3.1);fov=68;}
      }else{
        if(view==='preview'){pos.set(x+2.5,y+1.45,z+8.8);look.set(x,y+1.55,z-.65);fov=54;}
        else if(view==='helmet'){pos.set(x,y+.40,z+.31);look.set(x+.55,y-(p.drop<6?13:8),z+7);fov=83;}
        else if(view==='side'){pos.set(x+7.5,y+1.45,z+1.85);look.set(x,y-.2,z);fov=58;}
        else if(view==='wide'){pos.set(20,79-p.drop*.28,26+p.drop*.27);look.set(x*.25,92-p.drop*.70,0);fov=64;}
        else{const deck=p.drop<3;pos.set(x+4.6,y+(deck?2.2:2.7),z+5.6);look.set(x,y-(deck?.40:.72),z-.70);fov=61;}
      }
      if(portrait&&view==='preview'){pos.sub(new T.Vector3(x,y,z)).multiplyScalar(1.23).add(new T.Vector3(x,y,z));fov+=7;}
      if(view==='helmet'){
        rig.updateMatrixWorld(true);pos.set(0,.845,-.135).applyMatrix4(athlete.matrixWorld);
      }
      camera.position.copy(pos);camera.fov=fov;camera.up.set(0,1,0);previewLens(camera,preview);camera.updateProjectionMatrix();camera.lookAt(look);
    }
    return {render};
  }
  for(const id of Object.keys(routes)){
    const rules=id==='wingsuit'?[wingInit,wingStep,wingAction,wingStatus]:id==='skydive'?[diveInit,diveStep,diveAction,diveStatus]:[bungeeInit,bungeeStep,bungeeAction,bungeeStatus];
    sports[id]={route:routes[id],init:rules[0],step:rules[1],action:rules[2],status:rules[3],scene:ctx=>createScene(id,ctx)};
  }
})();
