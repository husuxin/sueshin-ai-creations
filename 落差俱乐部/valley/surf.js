// The eastern glacial lake. Coordinates, metres and seconds are shared by the
// height field, the board contact solver and the GPU swell profile.
(() => {
  'use strict';
  const cx=672,cz=-580,level=168,spawn={x:646,z:-390,heading:0,gear:'surf'};
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function ease(lo,hi,x){const v=clamp((x-lo)/(hi-lo),0,1);return v*v*(3-2*v)}
  function radius(x,z){
    const u=x-cx,v=z-cz;
    return Math.hypot((u+8*Math.sin(v*.023))/192,(v+7*Math.sin(u*.026))/239)
      +.021*Math.sin(.039*u+.046*v)+.012*Math.cos(.077*v-.032*u);
  }
  const within=(x,z)=>x>405&&x<940&&z> -910&&z< -250;
  const zone=(x,z)=>within(x,z)&&radius(x,z)<1.04;
  const water=(x,z)=>within(x,z)&&radius(x,z)<1.012;
  const basin=(x,z)=>within(x,z)&&radius(x,z)<.945;
  function shape(x,z,h){
    if(!within(x,z))return h;
    const r=radius(x,z);
    if(r>=1.29)return h;
    const s=r-1;
    const bar=level+26*s+1.83*Math.sin(x*.077+z*.04)*Math.min(.7,Math.abs(s)*6);
    const shore=bar+(.54*Math.cos(x*.083-z*.078)+1.65*Math.sin(z*.079))*ease(.01,.13,s);
    const relief=ease(1.03,1.105,r)*(1-ease(1.18,1.29,r));
    const ledge=7+5*Math.sin(x*.084+z*.055)+3*Math.cos(z*.15);
    return shore+(h-shore)*ease(1.07,1.29,r)+relief*ledge;
  }
  // A steep, forward-breaking groundswell and two crossing wind seas. The
  // same profile is displaced on the GPU below. Positive z is upstream.
  function height(x,z,t=0){
    const d=x-646,a=(z+379+t*7.4+3*Math.sin(d*.031)+.04*d)*.128
      +.45*Math.sin(x*.053+z*.036+.2*t)+.18*Math.sin(z*.097+.031*x+.3*t);
    const crest=1.44*Math.cos(a)+.44*Math.cos(2*a)-.21*Math.sin(2*a)+.18*Math.cos(3*a);
    const chop=.32*Math.sin(z*.074-x*.096+t*.91)+.105*Math.sin(z*.24+x*.13+t*1.6);
    return level+ease(1,.79,radius(x,z))*(crest*(1+.22*Math.sin(x*.031+z*.024+t*.49))+chop);
  }
  function normalAt(p,n,t){
    const x=p.x,z=p.z;
    const dx=height(x-.36,z,t)-height(x+.36,z,t),dz=height(x,z-.36,t)-height(x,z+.36,t);
    const inv=1/Math.hypot(dx,.72,dz);
    n.x=dx*inv;n.y=.72*inv;n.z=dz*inv;
  }
  const goal=260;
  const marks=[[646,-416],[657,-473],[638,-526],[652,-589],[641,-636],[646,-685]];
  const paddleHint='按住 W 划水迎浪，借浪起身';
  const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
  const damp=(a,b,k,dt)=>a+(b-a)*(-Math.expm1(-k*dt));
  function init(s){
    const p=s.position;
    s.activity={title:'划水候浪',hint:paddleHint,points:0,progress:0,done:false};
    Object.assign(s,{gear:'surf',surfTime:0,surfMarks:0,surfFlash:0,surfDistance:0,surfPoints:0,paddling:true,paddle:1,grounded:true,
      cadence:0,drive:0,surface:'water',surfCut:0,surfGrab:0,surfWall:0,held:false,charge:0});
    p.y=height(p.x,p.z)+.042;normalAt(p,s.normal,0);
    return s;
  }
  function enter(s,previous){
    init(s);
    const h=Math.hypot(previous.velocity.x,previous.velocity.z);
    const ratio=Math.min(1,10/Math.max(1,h));
    s.velocity.x=previous.velocity.x*ratio;s.velocity.z=previous.velocity.z*ratio;s.velocity.y=0;
    s.speed=h*ratio;
    if(h>1)s.heading=Math.atan2(s.velocity.x,-s.velocity.z);
    if(h>4){s.paddling=false;s.paddle=0}
    return s;
  }
  function award(s,points,name){
    if(!s.activity.done)s.surfPoints+=points;
    s.surfFlash=1.25;s.trickSerial=(s.trickSerial||0)+1;s.trickPoints=points;s.trickName=name;s.trickKind='surf';
  }
  function step(s,input,dt){
    if(dt<=0)return s;
    const p=s.position,v=s.velocity,n=s.normal,board=s.activity;
    const t=s.surfTime+=dt,drive=clamp(input.fore||0,0,1),steer=clamp(input.steer||0,-1,1);
    const brake=Math.max(input.brake||0,-(input.fore||0),0),speed=Math.hypot(v.x,v.z);
    const up=s.held&&!input.charge;
    s.surfFlash=Math.max(0,s.surfFlash-dt);
    s.held=!!input.charge;s.drive=damp(s.drive,drive,5,dt);
    s.cadence+=dt*(2.1+4.8*s.drive);s.impact*=Math.exp(-6*dt);
    s.paddle=damp(s.paddle,s.paddling?1:0,6,dt);
    s.edge=damp(s.edge,steer,6,dt);
    s.grab=damp(s.grab,!s.paddling&&input.grab?1:0,8,dt);
    s.lean=damp(s.lean,s.edge*(.15+.40*(1-s.paddle)+.24*s.grab),6,dt);
    s.compression=damp(s.compression,clamp(.17+s.charge*.57+Math.abs(s.lean)*.28+s.impact*.38,0,1),11,dt);
    const r=radius(p.x,p.z),bank=ease(.805,.917,r),towards=Math.atan2(cx-p.x,p.z-cz);
    // Shoaling waves and a return current ease the rider away from shallow
    // gravel. Turn before the beach, without warping position or velocity.
    if(s.grounded){
      const assisted=clamp(wrap(towards-s.heading)*2.7,-2.45,2.45);
      const turn=s.edge*(1.07+.52*s.grab+.26*ease(1,7,speed));
      s.turnRate=damp(s.turnRate,turn*(1-bank)+assisted*bank,8,dt);
      s.heading=wrap(s.heading+s.turnRate*dt);
      const x=Math.sin(s.heading),z=-Math.cos(s.heading);
      const drop=n.x*x+n.z*z,wall=ease(.05,.29,-n.z);
      if(s.paddling&&drive>0&&speed>2.45&&(wall>.28||speed>4.08))s.paddling=false;
      if(!s.paddling&&speed<1.25&&s.contactTime>.55)s.paddling=true;
      // The face drives a planing board with slope gravity. Fin lift rotates
      // horizontal momentum, with increasing drag while cutting across it.
      const pull=s.paddling?drive*(3.4+.5*Math.cos(2*s.cadence)):drive*(1.18+.64*(1-wall));
      const flow=(s.paddling?.14:1)*9.81*n.y*drop;
      const drag=(s.paddling?.132:.034)*speed*speed+.105*speed;
      const force=pull+flow+bank*2.2-drag-6.5*brake;
      const next=Math.max(0,speed+dt*force);
      const drift=speed>.1?wrap(Math.atan2(v.x,-v.z)-s.heading):0;
      const course=s.heading+drift*Math.exp(-(8-3*s.grab)*dt);
      v.x=next*Math.sin(course);v.z=-next*Math.cos(course);
      s.pitch=Math.atan2(drop,n.y);
      s.slope=Math.acos(clamp(n.y,0,1))*180/Math.PI;
      s.speedCheck=damp(s.speedCheck,brake,7,dt);s.contactTime+=dt;
      if(!s.paddling){
        if(input.charge)s.charge=Math.min(1,s.charge+dt*1.8);
        if(up&&speed>3.1){
          s.grounded=false;s.airtime=0;s.apex=0;s.airOriginY=p.y;s.surfGrab=0;
          v.y+=1.65+2.3*s.charge+wall*.79;
        }
        if(speed>3.6){
          s.surfDistance+=dt*speed;
          for(let i=0;i<marks.length;i++){
            const [mx,mz]=marks[i];
            if(!(s.surfMarks&(1<<i))&&Math.abs(p.z-mz)<.55&&Math.abs(p.x-mx)<7){
              s.surfMarks|=1<<i;award(s,105,'穿越浮标');
            }
          }
          if(!board.done)s.surfPoints+=dt*speed*(1+wall*1.75);
          s.surfWall+=dt*speed*wall;
          if(s.surfWall>=32){s.surfWall-=32;award(s,70,'沿浪疾驰')}
          if(s.grab>.42&&Math.abs(s.edge)>.34){
            s.surfCut+=Math.abs(s.turnRate)*dt;
            if(s.surfCut>.62){s.surfCut=0;award(s,100+Math.round(65*wall),'浪壁回切')}
          }else s.surfCut=0;
        }
      }
      if(!input.charge||s.paddling)s.charge=0;
    }else{
      s.airtime+=dt;s.contactTime=0;
      s.surfGrab=Math.max(s.surfGrab,s.grab);s.pitch=damp(s.pitch,.08*v.y,4,dt);
      v.y-=9.81*dt;p.y+=v.y*dt;s.apex=Math.max(s.apex,p.y-s.airOriginY);
    }
    p.x+=dt*v.x;p.z+=dt*v.z;
    const deck=height(p.x,p.z,t)+.042;
    normalAt(p,n,t);
    if(!s.grounded&&p.y<=deck&&s.airtime>.07){
      s.grounded=true;s.lastLanding='clean';s.landingCount++;s.lastAirtime=s.airtime;
      s.lastNormalImpact=Math.max(0,-v.y);s.lastApex=s.apex;s.impact=clamp(-v.y*.17,.12,1);
      s.airtime=0;
      award(s,Math.round(110*s.lastAirtime+100*s.surfGrab),s.surfGrab>.5?'抓板飞浪':'腾浪');
    }
    if(s.grounded){
      // Include the vertical velocity of the moving surface in takeoff.
      v.y=(deck-height(p.x-v.x*dt,p.z-v.z*dt,t-dt)-.042)/dt;p.y=deck;
    }
    s.speed=Math.hypot(v.x,v.y,v.z);
    board.progress=Math.min(1,s.surfDistance/goal);
    board.points=Math.round(s.surfPoints);board.done=board.progress===1;
    board.title=board.done?'逐浪完成':s.paddling?'划水候浪':!s.grounded?'飞浪':'逐浪 '+Math.floor(s.surfDistance)+' / '+goal+' m';
    board.hint=board.done?'自由冲浪 · X 配合 A / D 切浪':s.paddling?paddleHint:
      !s.grounded?'按 X 抓板':bank>.42?'浅滩回流 · 转向湖心':s.surfFlash>0?s.trickName+' +'+s.trickPoints:
      s.surfDistance<24?'穿过同排的浮标奖励 105 分':'X + A / D 回切 · 长按空格松手腾跃';
    return s;
  }
  // Trace the real skyline once, in azimuth columns. This records the
  // relative height and snow coverage of the enclosing cirque without a
  // second scene render. Correct parallax to the shore in the pixel shader.
  function skyline(T,terrain){
    const width=512,data=new Uint8Array(width*4);
    for(let i=0;i<width;i++){
      const a=((i+.5)/width-.5)*2*Math.PI,dx=Math.sin(a),dz=Math.cos(a);
      let top=0,ice=0;
      for(let d=185;d<1300;d+=6){
        const x=cx+dx*d,z=cz+dz*d;
        if(x>terrain.max||x<terrain.min||z<terrain.minZ)break;
        const y=terrain.getHeight(x,z)-level;
        const angle=y/Math.hypot(y,d);
        if(angle<=top)continue;
        top=angle;ice=terrain.getSurfaceType(x,z)==='powder'?1:.32;
      }
      data[4*i]=Math.round(top*255);data[4*i+1]=Math.round(ice*255);data[4*i+3]=255;
    }
    const map=new T.DataTexture(data,width,1);
    map.wrapS=T.RepeatWrapping;map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true;
    return map;
  }
  function surface(T,info,terrain){
    let seed=985;
    const noise=new Uint8Array(128*128*4);
    for(let i=0;i<noise.length;i++)noise[i]=(seed=Math.imul(seed,1664525)+1013904223)>>>24;
    const tex=new T.DataTexture(noise,128,128);
    tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;
    tex.minFilter=T.LinearMipMapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;
    const uniforms={skyline:{value:skyline(T,terrain)},clock:{value:0},foamMap:{value:tex},sun:{value:info.sunDirection},
      daylight:{value:1},warm:{value:0},sky:{value:info.skyColor},fog:{value:info.fogColor},
      wake:{value:new T.Vector4()},rider:{value:new T.Vector2()}};
    const shared=`
      uniform float clock;
      varying vec3 wPos, normalSea;
      varying vec4 wave;`;
    // Precompute distance to the irregular shore. Only wave displacement
    // and analytic normal derivatives remain in the per-frame vertex pass.
    const geometry=(nx,nz)=>{
      const g=new T.PlaneGeometry(428,524,nx,nz).rotateX(-Math.PI/2).translate(cx,level,cz);
      const p=g.attributes.position,d=new Float32Array(p.count);
      for(let i=0;i<d.length;i++)d[i]=radius(p.getX(i),p.getZ(i));
      g.setAttribute('bank',new T.BufferAttribute(d,1));
      return g;
    };
    const mat=new T.ShaderMaterial({uniforms,
      vertexShader:shared+`
        attribute float bank;
        void main(){
          wPos=position;
          float x=wPos.x, z=wPos.z, d=x-646.,t=clock;
          float u=x*.053+z*.036+.2*t,v=z*.097+.031*x+.3*t;
          float a=(z+379.+t*7.4+3.*sin(d*.031)+.04*d)*.128+.45*sin(u)+.18*sin(v);
          float b=z*.074-x*.096+t*.91,c=z*.24+x*.13+t*1.6;
          float edge=1.-smoothstep(.79,1.,bank),m=x*.031+z*.024+t*.49;
          float gain=1.+.22*sin(m);
          float crest=1.44*cos(a)+.44*cos(2.*a)-.21*sin(2.*a)+.18*cos(3.*a);
          float steep=-1.44*sin(a)-.88*sin(2.*a)-.42*cos(2.*a)-.54*sin(3.*a);
          wPos.y+=edge*(gain*crest+.32*sin(b)+.105*sin(c));
          vec2 slope=steep*gain*(.128*vec2(.093*cos(d*.031)+.04,1.)
            +.45*cos(u)*vec2(.053,.036)+.18*cos(v)*vec2(.031,.097))
            +.22*crest*cos(m)*vec2(.031,.024)
            +.32*cos(b)*vec2(-.096,.074)+.105*cos(c)*vec2(.13,.24);
          normalSea=vec3(-edge*slope.x,1.,-edge*slope.y);
          wave=vec4(bank,crest,gain,steep);
          gl_Position=projectionMatrix*viewMatrix*vec4(wPos,1.);
        }`,
      fragmentShader:shared+`
        uniform sampler2D foamMap,skyline;
        uniform vec3 sun,sky,fog;
        uniform vec4 wake;
        uniform vec2 rider;
        uniform float daylight,warm;
        void main(){
          if(wave.x>1.018)discard;
          vec3 eye=cameraPosition-wPos;
          float dist=length(eye);
          eye/=dist;
          vec2 p=wPos.xz;
          vec2 uv=p*vec2(.0085,.019)+vec2(-.017,.036)*clock;
          vec3 broad=texture2D(foamMap,uv*.19).rgb;
          vec3 ripples=texture2D(foamMap,uv+(.5-broad.rg)*.038).rgb;
          vec3 capillary=texture2D(foamMap,vec2(uv.x*4.+uv.y*.48,uv.y*3.12)-.072*clock).rgb;
          vec2 streaks=vec2(.075*p.x-.09*p.y,.29*p.y+.05*p.x)+clock*vec2(-.068,.19);
          vec3 fine=texture2D(foamMap,streaks+.025*capillary.xy).rgb;
          vec3 grains=texture2D(foamMap,p*.63+fine.rg*.031+clock*vec2(.021,.46)).rgb;
          vec2 slope=(ripples.xy-.5)*.129+(capillary.yz-.5)*.138+(fine.xy-.5)*.086+(grains.xy-.5)*.044;
          vec3 n=normalize(normalSea+vec3(slope.x,0.,slope.y));
          vec3 r=reflect(-eye,n);
          float fresnel=.024+.93*pow(1.-max(0.,dot(n,eye)),4.);
          float shallows=smoothstep(.71,1.,wave.x+.034*(broad.r-.5));
          float wall=smoothstep(-.6,2.4,wPos.y-168.);
          vec3 deep=vec3(.007,.066,.094);
          vec3 water=mix(deep,vec3(.018,.36,.335),wall*.57+shallows*.37);
          water=mix(water,vec3(.24,.42,.31),pow(shallows,3.));
          water*=.79+.32*max(dot(n,sun),0.)+.15*broad.b;
          water+=vec3(.006,.12,.093)*wall*max(0.,wave.w)*.43;
          // Low angles catch the dark tree line, then the brighter horizon.
          vec2 radial=p-vec2(672.,-580.),dir=r.xz/max(.001,length(r.xz));
          float projection=dot(radial,dir);
          float range=sqrt(max(1.,115600.-dot(radial,radial)+projection*projection))-projection;
          vec2 horizon=dir*range+radial;
          vec2 heights=texture2D(skyline,vec2(.5+.15915494*atan(horizon.x,horizon.y),.5)).rg;
          float ridge=max(.12,heights.r*mix(1.21,.82,smoothstep(120.,518.,range)));
          vec3 rim=mix(fog,vec3(1.,.54,.23),warm*.58);
          float snow=heights.g*smoothstep(.05,.32,r.y)*.6;
          vec3 stone=mix(vec3(.069,.134,.158)*daylight,rim,snow+.09);
          vec3 mirror=mix(stone,mix(rim,sky,smoothstep(.12,.81,r.y)),
                          smoothstep(ridge-.17,ridge+.22,r.y));
          float sunlit=max(0.,dot(sun,r));
          vec3 col=mix(water*daylight,mirror,clamp(fresnel*.91+.065,0.,1.));
          float shimmer=smoothstep(.31,.85,fine.r*.28+grains.r*.33+capillary.g*.39);
          col+=daylight*vec3(.04,.15,.16)*(shimmer-.36);
          col+=rim*1.5*smoothstep(.73,.9,.32*fine.b+.35*grains.g+.33*capillary.g);
          col+=mix(vec3(1.,.96,.88),vec3(1.,.49,.17),warm)*daylight*
               (.52*pow(sunlit,19.)+4.*pow(sunlit,210.)+11.*pow(sunlit,1300.));
          // Whitewater hangs behind each broken crest. Fine lace is advected
          // more slowly than the peaks and disturbed by a divergent tail wash.
          vec2 q=p-rider;
          float aft=-dot(q,wake.xy),side=dot(q,vec2(wake.y,-wake.x))+.013*aft*aft*wake.w;
          float fan=abs(abs(side)-(.145+.18*aft+.13*(capillary.g-.5)+.18*(ripples.g-.5)));
          float wash=wake.z*smoothstep(.0,.62,aft)*(1.-smoothstep(1.,12.,aft))*
            (1.-smoothstep(.03,.38+.084*max(aft,0.),fan));
          vec2 advect=p*vec2(.003,.005)+vec2(.004,.026)*clock;
          vec3 drift=texture2D(foamMap,advect+.014*(broad.rg-.5)).rgb;
          float broken=.27*(drift.r+drift.g)+.21*ripples.b+.18*capillary.r+.18*broad.r;
          float peak=(wave.y-.17*wave.w)*.31+.22*(wave.z-1.)+.22*drift.b;
          float breaking=.18+.82*smoothstep(.90,1.17,wave.z+.22*(broad.g-.5));
          float breaker=breaking*smoothstep(.32,.86,peak)*(1.-smoothstep(.83,.97,wave.x));
          float swash=smoothstep(.96,1.01,wave.x+.011*sin(clock*1.9+p.x*.4));
          float foam=max(wash,max(breaker,swash));
          float fizz=.38*fine.r+.36*grains.b+.26*capillary.b;
          float lace=smoothstep(.51,.79,.51*broken+.49*fizz+.27*foam);
          float swirl=1.-smoothstep(.014,.088,abs(fizz-.55));
          float spray=clamp(foam*(.095+.78*lace+.24*swirl+.47*(grains.g-.5)),0.,1.);
          spray+=.15*smoothstep(.72,.99,fizz)*wall;
          float shade=exp(-dot(q,q)*1.2);
          col*=1.-wake.z*.42*shade;
          col=mix(col,vec3(.82,.95,1.)*daylight*(.78+.3*broken),spray);
          col=mix(col,fog,1.-exp(-.00068*dist));
          gl_FragColor=vec4(col,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    return {fine:geometry(144,368),coarse:geometry(52,93),mat,uniforms};
  }
  function coast(angle){
    const dx=192*Math.cos(angle),dz=239*Math.sin(angle);
    let a=.84,b=1.16;
    for(let i=0;i<9;i++){
      const f=(a+b)*.5;
      if(radius(cx+dx*f,cz+dz*f)<1)a=f;else b=f;
    }
    return {x:cx+dx*a,z:cz+dz*a};
  }
  function groves(grove){
    for(let i=0;i<62;i++){
      if(Math.sin(i*.67)<-.78)continue;
      const {x,z}=coast(i*2*Math.PI/62);
      grove(x+.039*(x-cx),z+.039*(z-cz),22,46);
    }
  }
  function shore(T,terrain,group,atmosphere){
    let seed=721;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
    const matrix=new T.Object3D(),color=new T.Color();
    function batch(geo,count){
      const mat=new T.MeshStandardMaterial({roughness:.8});
      atmosphere.applyMaterial(mat);
      const mesh=new T.InstancedMesh(geo,mat,count);
      mesh.receiveShadow=true;group.add(mesh);return mesh;
    }
    // Glacial erratics. Distort a shared shell without splitting its UV seams,
    // then re-use the same granite scans as the nearby crag.
    const shell=new T.IcosahedronGeometry(1,1),points=shell.attributes.position;
    for(let i=0;i<points.count;i++){
      const x=points.getX(i),y=points.getY(i),z=points.getZ(i);
      const face=.96+.15*Math.sin(5.1*x-2*z+.64)*Math.cos(4.7*y+z)+.05*Math.sin(9*z+y);
      const h=Math.min(.79+.17*x,y*face);
      points.setXYZ(i,x*face+h*.12,h,z*face);
      const n=shell.attributes.normal;
      n.setXYZ(i,x-.075*y,y+.24*Math.max(0,y),z+.12*x);
    }
    const stacks=batch(shell,1000);
    stacks.material.map=ParkScans.texture(T,'rock-diff');
    stacks.material.normalMap=ParkScans.texture(T,'rock-nor');
    stacks.material.normalScale.set(.84,.84);
    stacks.material.roughness=.73;
    let index=0;
    for(let i=0;i<100;i++){
      const theta=i*.0628+random()*.049,site=coast(theta);
      const promontory=.4+Math.pow(random(),2.1)*6.3;
      for(let j=0;j<10;j++){
        const x=site.x+random()*23-11.5,z=site.z+random()*23-11.5;
        const r=radius(x,z);
        if(r<.958||r>1.066)continue;
        const w=.38+random()*promontory,h=w*(.4+.57*random());
        matrix.position.set(x,terrain.getHeight(x,z)-h*.15,z);
        matrix.scale.set(w*1.24,h,.76*w);matrix.rotation.set(random()*.41,random()*6.28,random()*.35);
        matrix.updateMatrix();stacks.setMatrixAt(index,matrix.matrix);
        stacks.setColorAt(index++,color.setHSL(.075+.06*random(),.062+.11*random(),.28+.43*random()).multiplyScalar(1.65));
      }
    }
    stacks.count=index;
    const buoy=batch(new T.CylinderGeometry(.8,1,1,28),marks.length*10);
    const sections=[[.27,.92,.47,0xed5824],[.74,.12,.385,0xfff1bd],[1.16,.78,.116,0xffac23],
      [1.62,.22,.166,0xf9efbb],[1.86,.28,.187,0xff6818]];
    buoy.boundingSphere=new T.Sphere(new T.Vector3(cx,level,cz),205);
    buoy.instanceMatrix.setUsage(T.DynamicDrawUsage);
    for(let i=0;i<buoy.count;i++)buoy.setColorAt(i,color.setHex(sections[i%5][3]));
    return (t,range)=>{
      buoy.visible=range<640;stacks.visible=range<1200;
      if(!buoy.visible)return;
      let j=0;
      for(const [mx,z] of marks)for(const side of [-1,1]){
        const x=mx+side*7,y=height(x,z,t),angle=(height(x,z+1,t)-height(x,z-1,t))*.32;
        for(const [up,h,w] of sections){
          matrix.position.set(x,y+up*Math.cos(angle),z-up*Math.sin(angle));
          matrix.rotation.set(-angle,0,0);matrix.scale.set(w,h,w);
          matrix.updateMatrix();buoy.setMatrixAt(j++,matrix.matrix);
        }
      }
      buoy.instanceMatrix.needsUpdate=true;
    };
  }
  // The board sheds two sheets of spray. Using absolute simulation time
  // makes pause, replay seeks and high-resolution stills reproduce a splash.
  function droplets(T,u){
    const g=new T.BufferGeometry(),seeds=new Float32Array(860*3);
    let seed=1169;
    for(let i=0;i<seeds.length;i++)seeds[i]=((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
    g.setAttribute('position',new T.BufferAttribute(seeds,3));
    u.deck={value:level};
    const mat=new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,
      vertexShader:`
        uniform float clock,deck;
        uniform vec2 rider;
        uniform vec4 wake;
        varying float alpha;
        void main(){
          float age=fract(position.x+clock*(1.57+.63*position.y));
          float side=sign(position.z-.5);
          float outside=max(0.,-side*wake.w);
          float kick=wake.z*(.52+.62*outside);
          vec2 rail=vec2(-wake.y,wake.x);
          float aft=.41+age*(2.65+position.y*1.88);
          float width=side*(.21+age*(.83+position.y*.33+kick));
          vec2 q=rider-aft*wake.xy+width*rail;
          float rise=(.1+kick*position.y)*age*(1.-age)*3.2;
          vec4 mv=viewMatrix*vec4(q.x,deck+rise-.055,q.y,1.);
          gl_Position=projectionMatrix*mv;
          gl_PointSize=clamp((6.+position.z*23.)/max(1.,-mv.z),1.,19.);
          alpha=.93*wake.z*(1.-age)*smoothstep(0.,.11,age);
        }`,
      fragmentShader:`
        varying float alpha;
        uniform float daylight;
        void main(){
          float k=1.-smoothstep(.09,.5,length(gl_PointCoord-.5));
          gl_FragColor=vec4(vec3(.81,.96,1.)*daylight,k*alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    const points=new T.Points(g,mat);points.frustumCulled=false;return points;
  }
  function create(T,terrain,scene,atmosphere){
    const info=atmosphere.info,group=new T.Group();group.name='冰川湖 · 逐浪';scene.add(group);
    const {fine,coarse,mat,uniforms:u}=surface(T,info,terrain);
    const water=new T.Mesh(coarse,mat);group.add(water);
    const shoreline=shore(T,terrain,group,atmosphere),spray=droplets(T,u);
    group.add(spray);
    function update(s,dt){
      const p=s.position,ride=s.gear==='surf';
      const range=Math.hypot(p.x-cx,p.z-cz);
      u.clock.value=ride?s.surfTime||0:u.clock.value+dt;
      u.daylight.value=info.daylight;u.warm.value=info.warmth;
      u.rider.value.set(p.x,p.z);
      u.wake.value.set(Math.sin(s.heading),-Math.cos(s.heading),ride&&s.grounded?ease(.4,6,s.speed):0,s.turnRate||0);
      u.deck.value=p.y;spray.visible=ride&&s.grounded&&s.speed>1;
      water.geometry=range<440?fine:coarse;
      shoreline(u.clock.value,range);
    }
    return {update};
  }
  globalThis.ValleySurf={shape,spawn,level,water,zone,groves,basin,height,init,enter,step,create};
})();
