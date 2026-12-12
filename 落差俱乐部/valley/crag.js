// Cloudbreak buttress. The same hold coordinates drive the mesh and all four extremities.
(() => {
  'use strict';
  const X=430,Z=180,base=265,steps=30,rise=.72,top=steps*rise;
  const spawn={x:X,z:Z-.35,heading:Math.PI,gear:'climb'};
  const contains=(x,z)=>Math.abs(x-X)<32&&Math.abs(z-Z)<36;
  const sat=v=>Math.max(0,Math.min(1,v)),ease=v=>v*v*(3-2*v);
  function shape(x,z,h){
    const u=sat(Math.max((Math.abs(x-X)-7)/25,(Math.abs(z-Z)-9)/27));
    return h+(base+Math.max(0,Math.min(23,(z-Z-1)*3.25))-h)*(1-ease(u));
  }
  const center=i=>.68*Math.sin(i*.265)+.16*Math.sin(i*.68);
  const names=['leftHand','rightHand','leftFoot','rightFoot'];
  // After two moves the handhold becomes a foothold. A hold has a single
  // physical position regardless of the limb using it.
  function holds(row,lane){
    const x=center(row)+lane*1.22,y=row*rise;
    const high=row%2===0;
    return [[x-.31+.055*Math.cos(row*3),y+(high?.19:.025)],
            [x+.31+.07*Math.sin(row),y+(high?.025:.19)]];
  }
  function station(row,lane){
    const x=.5*(center(row)+center(row+2))+lane*1.22;
    return {x,y:row*rise,lane,row,holds:[...holds(row+2,lane),...holds(row,lane)]};
  }
  const rows=Array.from({length:steps+1},(_,i)=>[-1,0,1].map(lane=>station(i,lane)));
  function pose(s,a,b,t,fall=false){
    const p=s.position,w=ease(t),arc=4*w*(1-w);
    const x=a.x+(b.x-a.x)*w,y=a.y+(b.y-a.y)*w;
    p.x=X-x;p.y=base+y;p.z=Z-.35-arc*(fall?.52:.085);
    // The leading hand sets first, then the matching foot. Both hands stay within reach.
    for(let i=0;i<4;i++){
      const from=a.holds[i],to=b.holds[i],v=s.climb[names[i]];
      const delay=fall?0:((i%2===b.row%2?.025:.12)+(i>=2?.12:0));
      const u=fall?w:ease(sat((t-delay)/.76));
      v.x=from[0]+(to[0]-from[0])*u-x;
      v.y=from[1]+(to[1]-from[1])*u-y;
      v.z=p.z-Z+.05+.11*4*u*(1-u);
    }
    s.lean=(b.x-a.x)*arc*.23+.08*Math.sin(b.row*2);
  }
  function init(s){
    s.climb={leftHand:{},rightHand:{},leftFoot:{},rightFoot:{}};
    s.ascent={station:rows[0][1],elapsed:0,grip:100,falls:0,earned:new Set(),bonus:0,wait:0,anchor:0};
    s.activity={title:'云隙岩壁 · 体力 100%',hint:'按 W 攀升，松手休息',points:0,progress:0,done:false};
    s.gear='climb';s.heading=Math.PI;s.speed=s.pitch=0;s.slope=90;s.surface='rock';s.grounded=false;
    Object.assign(s.normal,{x:0,y:0,z:-1});Object.assign(s.velocity,{x:0,y:0,z:0});
    pose(s,s.ascent.station,s.ascent.station,1);
  }
  function step(s,input,dt){
    const run=s.ascent,a=s.activity,p=s.position,c=run.station;
    const px=p.x,py=p.y,pz=p.z;
    const launch=input.charge&&!run.pressed;
    run.pressed=!!input.charge;
    if(!a.done){
      run.wait-=dt;
      if(run.started)run.elapsed+=dt;
      const dir=Math.abs(input.steer)>.35?Math.sign(input.steer):0;
      if(!run.move&&run.wait<=0&&!input.brake&&(input.fore>.3||input.fore<-.3||launch||dir)){
        const row=Math.min(steps,Math.max(0,c.row+(launch?2:input.fore>.3?1:input.fore<-.3?-1:0)));
        const lane=Math.min(1,Math.max(-1,c.lane+dir));
        if(row!==c.row||lane!==c.lane){
          run.started=true;
          const cost=launch?24:row<c.row?3:lane===0?8:12;
          const fall=run.grip<cost;
          run.grip=Math.max(0,run.grip-cost);
          const target=fall?rows[Math.min(run.anchor,c.row)][1]:rows[row][lane+1];
          run.move={target,fall,duration:fall?.75:launch?.68:.58,t:0,launch};
          if(fall)run.falls++;
        }
      }
      if(run.move){
        const m=run.move;
        m.t=Math.min(1,m.t+dt/m.duration);pose(s,c,m.target,m.t,m.fall);
        if(m.t>=1){
          const b=run.station=m.target;run.move=null;
          if(m.fall){run.wait=1.15;run.grip=74}
          else{
            run.anchor=Math.max(run.anchor,Math.floor(b.row/6)*6);
            if(b.row>c.row&&!run.earned.has(b.row)){
              run.bonus+=(b.lane?55:0)+(m.launch?50:0);run.earned.add(b.row);
            }
            if(b.row===steps)a.done=true;
          }
        }
      }else run.grip=Math.min(100,run.grip+dt*(input.brake?36:24));
      const n=run.station;
      a.progress=sat((p.y-base)/top);
      a.points=Math.max(0,n.row*65+run.bonus-100*run.falls+(a.done?Math.max(0,1000-Math.round(run.elapsed*20)):0));
      const low=run.grip<24,rest=run.wait>0||run.move?.fall;
      a.title=a.done?'登顶 · '+run.elapsed.toFixed(1)+' 秒 · 脱手 '+run.falls+' 次':
        '云隙岩壁　'+(a.progress*top).toFixed(1)+' / 21.6 m　体力 '+Math.ceil(run.grip)+'%';
      a.hint=a.done?'登顶完成':rest?'保护绳接住了你 · 回到固定点':low?'体力不足 · 松开方向键或按 Shift 休息':
        'W 上攀 · A / D 换线 · 橙线加分 · 空格飞跃';
    }
    s.velocity.x=(p.x-px)/dt;s.velocity.y=(p.y-py)/dt;s.velocity.z=(p.z-pz)/dt;
    s.speed=Math.hypot(s.velocity.x,s.velocity.y,s.velocity.z);
  }
  function create(T,terrain,scene,atmosphere){
    const root=new T.Group();scene.add(root);root.position.set(X,base,Z);root.rotation.y=Math.PI;
    let seed=8343;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const material=options=>{const m=new T.MeshStandardMaterial(options);atmosphere.applyMaterial(m);return m};
    const rock=material({color:0x938577,roughness:.94});
    const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#c8c2bc';ctx.fillRect(0,0,512,512);
    for(let i=0;i<34000;i++){
      const d=i<800?24:i<6000?6:1.8;
      ctx.fillStyle=random()<.56?'rgba(45,40,42,.16)':'rgba(255,254,232,.31)';
      const x=random()*512,y=random()*512;
      ctx.fillRect(x,y,random()*d+.8,random()*d+.9);
    }
    // Mineral veins, dark fault seams and fine quartz flecks.
    for(let i=0;i<490;i++){
      let x=random()*512,y=random()*512;
      const angle=i%5===0?1.4:-.28;
      ctx.lineWidth=.3+random()**4*3;
      ctx.strokeStyle=i%4===0?'#fff5d83f':'#392e2524';
      ctx.beginPath();ctx.moveTo(x,y);
      for(let j=0;j<16;j++){
        const a=angle+(random()-.5)*1.8,t=random()*13;
        x+=t*Math.cos(a);y+=t*Math.sin(a);ctx.lineTo(x,y);
      }
      ctx.stroke();
    }
    const granite=new T.CanvasTexture(canvas);granite.wrapS=granite.wrapT=T.RepeatWrapping;
    granite.anisotropy=4;rock.map=rock.bumpMap=granite;rock.bumpScale=.12;
    function add(mesh){
      root.add(mesh);mesh.castShadow=mesh.receiveShadow=true;return mesh;
    }
    // Continual jointed granite plates with a shallow central face and recessed seams.
    const positions=[],uv=[],colors=[],idx=[];
    function vertex(x,y,z,c){
      positions.push(x,y,z);uv.push(x*.45+.06*y+.04*Math.sin(y*3),y*.44+.16*z+.02*Math.sin(x*6));colors.push(c,c*.99,c*.98);
    }
    rock.vertexColors=true;
    for(let i=-2;i<27;){
      const h=.34+random()*1.14;
      for(let j=-11;j<11;){
        const w=.95+random()*3.1,k=positions.length/3;
        const hue=.66+random()*.49;
        for(let v=0;v<=5;v++)for(let u=0;u<=7;u++){
          const a=j+u*w/7,b=i+v*h/5;
          const x=a+.28*Math.sin(.7*b+a*.4)+.12*Math.sin(b*2.3-a);
          const y=b+.43*Math.sin(a*.5+b*.27)+a*.20+.065*Math.sin(a*2.4+b)+.04*Math.sin(b*4+a*5);
          const edge=u*v*(7-u)*(5-v)===0;
          vertex(x,y,-.036-.10*random()-(edge?.075:0)-sat((Math.abs(x)-3)/4)*(.18+.22*Math.sin(y*1.07+x*.48)+.13*random()),hue*(edge?.62:1));
          const q=k+u+8*v;if(u*v)idx.push(q-9,q-8,q,q-9,q,q-1);
        }
        j+=w;
      }
      i+=h;
    }
    const face=new T.BufferGeometry();
    face.setAttribute('position',new T.Float32BufferAttribute(positions,3));face.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    face.setAttribute('color',new T.Float32BufferAttribute(colors,3));face.setIndex(idx);face.computeVertexNormals();
    add(new T.Mesh(face,rock));
    rock.normalMap=ParkScans.texture(T,'rock-nor');rock.normalScale.set(.87,.87);
    rock.map=ParkScans.texture(T,'rock-diff');rock.color.setRGB(1.39,1.30,1.19);
    const core=add(new T.Mesh(new T.BoxGeometry(21.6,28,6),material({color:0x544f48})));core.position.set(0,12.88,-4.01);
    const placements=[],dummy=new T.Object3D();
    const put=(x,y,z,w,h,d,color,rot)=>placements.push({x,y,z,w,h,d,color,rot});
    for(let row=0;row<=steps+2;row++)for(const lane of [-1,0,1])for(const [x,y] of holds(row,lane)){
      const tone=lane?0xc97740:0x4dafad,angle=random()*.7-.35;
      const wide=.125+random()*.04,height=.057+random()*.027;
      put(x,y,-.105,wide,height,.204,tone,angle);
      put(x,y,.099,.015,.015,.008,0x353734,0);
    }
    const outer=material({color:0xffefdc,roughness:.96,map:rock.map,normalMap:rock.normalMap,bumpMap:granite,bumpScale:.094});
    const facing=add(new T.InstancedMesh(new T.DodecahedronGeometry(1,1),outer,360));
    for(const side of [-1,1])for(let i=0;i<180;i++){
      const y=random()*24,x=side*(4.8+random()*9);
      dummy.position.set(x,y,-2.78);
      dummy.scale.set(.77+random()*2,1.37+random()*2,1.7+random()*1.69);
      dummy.rotation.set(random()*.37,random()*.64,random()*.63);
      dummy.updateMatrix();const id=i+(side===1?180:0);
      facing.setMatrixAt(id,dummy.matrix);facing.setColorAt(id,new T.Color().setScalar(.57+random()*.51));
    }
    for(let j=0;j<=steps;j+=6){
      put(center(j)+.12,j*rise+1,.018,.054,.113,.065,0xddbf79,.18);
    }
    const anchors=add(new T.InstancedMesh(new T.IcosahedronGeometry(1,1),material({roughness:.68}),placements.length));
    for(const [i,p] of placements.entries()){
      dummy.position.set(p.x,p.y,p.z);dummy.scale.set(p.w,p.h,p.d);dummy.rotation.set(.09,.12,p.rot);
      dummy.updateMatrix();anchors.setMatrixAt(i,dummy.matrix);anchors.setColorAt(i,new T.Color(p.color));
    }
    const belay=add(new T.Mesh(new T.CylinderGeometry(.012,.012,1,8),material({color:0xffb644})));
    const flag=add(new T.Mesh(new T.PlaneGeometry(1.24,.47),material({color:0xef7028,side:T.DoubleSide})));
    flag.position.set(center(steps)+.62,top+2.37,.18);
    const pole=add(new T.Mesh(new T.CylinderGeometry(.03,.03,1.5,10),material({color:0x43545e})));
    pole.position.set(center(steps),top+1.88,.18);
    const up=new T.Vector3(0,1,0),vec=new T.Vector3();
    function update(s){
      const p=s.position;
      root.visible=Math.abs(p.x-X)<480&&Math.abs(p.z-Z)<520;
      if(!root.visible)return;
      belay.visible=s.gear==='climb';
      if(!belay.visible)return;
      const x=X-p.x+.15,y=p.y-base+.82,z=Z-p.z+.07;
      vec.set(center(steps)-x,top+1.52-y,.18-z);
      belay.scale.y=vec.length();belay.position.set(x,y,z).addScaledVector(vec,.5);
      belay.quaternion.setFromUnitVectors(up,vec.normalize());
    }
    return {update};
  }
  globalThis.ValleyCrag={shape,spawn,contains,init,step,create};
})();
