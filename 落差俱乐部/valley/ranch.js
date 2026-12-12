// Western riding meadows. The hoof track, jump standards and time gates
// share one centreline; a rider can leave it in any direction at any time.
(() => {
  'use strict';
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const damp=(a,b,k,dt)=>a+(b-a)*-Math.expm1(-k*dt);
  function ease(a,b,x){const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
  const spawn={x:-510,z:-271,heading:0,gear:'horse'};
  // x, z, half width, height of the top rail.
  const points=[[-510,-292,8,0],[-510,-349,8,.73],[-536,-426,8,.87],[-522,-505,8,.93],
    [-471,-576,8,.81],[-461,-662,8,1.02],[-408,-728,8,.96],[-356,-775,10,0]];
  const gates=points.map(([x,z,width,height],i)=>{
    const [ax,az]=points[i-1]||points[0],[bx,bz]=points[i+1]||points[i];
    const d=Math.hypot(bx-ax,bz-az);
    return {x,z,width,height,rx:(az-bz)/d,rz:(bx-ax)/d,slope:(bx-ax)/(az-bz)};
  });
  // Hermite coefficient tuples in metres. One polynomial for the terrain,
  // player-independent scenery and the GLSL dirt mask to avoid drifting verges.
  const spans=gates.slice(1).map((b,i)=>{
    const a=gates[i],length=a.z-b.z,delta=b.x-a.x,lo=a.slope*length,hi=b.slope*length;
    return {x:a.x,start:-a.z,end:-b.z,length,a:lo,b:3*delta-2*lo-hi,c:lo+hi-2*delta};
  });
  function track(z){
    for(const span of spans)if(-z<span.end){
      const u=clamp((-z-span.start)/span.length,0,1);
      return span.x+u*(span.a+u*(span.b+u*span.c));
    }
    return gates.at(-1).x;
  }
  function trackGLSL(){
    const sections=spans.map(({x,start,end,length,a,b,c})=>
      'if(-z<'+end+'.){float u=max(0.,(-z-'+start+'.)/'+length+'.);return '+x+'.+u*('+a.toFixed(4)+'+u*('+b.toFixed(4)+'+u*'+c.toFixed(4)+'));}');
    return 'float bridleway(float z){'+sections.join('')+'return '+gates.at(-1).x+'.;}\n';
  }
  function weight(x,z){
    if(x< -770||x> -290||z< -890||z> -180)return 0;
    const fold=8*Math.sin(x*.042-z*.058)+5*Math.cos(x*.095+z*.019);
    return ease(-752,-607,x+fold)*ease(-303,-330,x+fold)*ease(-195,-250,z+fold)*ease(-877,-792,z+fold);
  }
  const barns=[[-531,-294,15,23],[-485,-322,11,17],[-377,-730,12,16]];
  // The forest renderer can instance these trees with the rest of the valley.
  // Append our windbreaks last to preserve the other stands' seed sequence.
  let sowing=false;
  function clearTrees(x,z){
    if(weight(x,z)<=.30)return false;
    if(!sowing||Math.abs(x-track(z))<16)return true;
    return barns.some(([bx,bz,w,d])=>Math.abs(x-bx)<w*.5+7&&Math.abs(z-bz)<d*.5+6);
  }
  function groves(grove){
    sowing=true;
    try{
      for(let z=-271;z> -806;z-=43){
        const x=track(z);
        grove(x-27-9*Math.sin(z*.035),z,34,30);
        grove(x+36+14*Math.sin(z*.05),z+20,46,51);
      }
      for(const [x,z] of [[-590,-317],[-441,-364],[-578,-490],[-527,-575],[-565,-711],[-469,-778]])grove(x,z,64,95);
    }finally{sowing=false}
  }
  function meadow(x,z){
    return 68+.112*(z+745)-.118*(x+322)+2.7*Math.sin(.026*x-.015*z)+
      2.3*Math.sin(.039*z+.017*x)+.47*Math.cos(.061*x+.070*z);
  }
  function shape(x,z,h){
    const w=weight(x,z);if(w===0)return h;
    // Level each barn's foundation and crown the track on a shallow cut.
    const offset=Math.abs(x-track(z));
    let y=meadow(x,z)-.20*ease(10,4,offset)+.05*ease(4,0,offset);
    for(const g of gates){
      if(Math.abs(z-g.z)>30)continue;
      const dx=x-g.x,dz=z-g.z;
      const across=dx*g.rx+dz*g.rz,along=dx*g.rz-dz*g.rx;
      const level=ease(22,4,Math.abs(along))*ease(15,g.width,Math.abs(across));
      // Cut a shallow terrace at each standard. Leave the downhill grade
      // intact, but take out crossfall so the jumping poles stay straight.
      if(level)y+=.92*level*(meadow(x-across*g.rx,z-across*g.rz)-meadow(x,z));
    }
    for(const [bx,bz,width,length] of barns){
      const dist=Math.max(Math.abs(x-bx)-width/2,Math.abs(z-bz)-length/2);
      if(dist<9)y+=(meadow(bx,bz)-y)*ease(9,1,dist);
    }
    return h+(y-h)*w;
  }
  function init(s,terrain){
    s.horseGait=0;s.cadence=0;s.drive=0;s.jumpsCleared=s.jumpsHit=0;s.fenceAhead=-1;
    s.ranch={gate:0,time:0,miss:0,stamina:1,winded:false,notice:'',hold:0,down:0};
    s.activity={title:'林间越障 · 穿过起点开表',hint:'按住 W 起步，A / D 控制方向',points:0,progress:0,done:false};
    s.surface=terrain.getSurfaceType(s.position.x,s.position.z);
  }
  function crossed(p,g){return (p.x-g.x)*g.rz-(p.z-g.z)*g.rx}
  function checkpoint(s,terrain,x,z,y,dt){
    const a=s.activity,r=s.ranch,p=s.position,n=r.gate,g=gates[n];
    if(!g)return;
    if(n>0)r.time+=dt;
    r.hold=Math.max(0,r.hold-dt);
    const distance=-crossed(p,g),side=(p.x-g.x)*g.rx+(p.z-g.z)*g.rz;
    const prior=gates[n-1]||spawn;
    const span=Math.max(1,-crossed(prior,g));
    a.progress=(n+clamp(1-distance/span,0,1))/gates.length;
    s.fenceAhead=g.height&&Math.abs(side)<g.width+8?distance:-1;
    const back=(z-g.z)*g.rx-(x-g.x)*g.rz;
    if(back>0&&distance<=0){
      const f=back/(back-distance),hx=x+(p.x-x)*f,hz=z+(p.z-z)*f;
      const across=Math.abs((hx-g.x)*g.rx+(hz-g.z)*g.rz);
      if(across>g.width){
        if(!n||n===gates.length-1){a.hint='绕回旗门正面，穿过两根立柱';return}
        r.miss++;r.notice='漏栏 · 加罚 6 秒';
      }else if(g.height){
        const clearance=y+(p.y-y)*f-terrain.getHeight(hx,hz);
        if(clearance+.08>=g.height){
          s.jumpsCleared++;r.notice='漂亮跃过！';
        }else{
          s.jumpsHit++;r.down|=1<<n;r.notice='碰杆 · 加罚 3 秒';
          s.impact=.61;s.velocity.x*=.73;s.velocity.z*=.73;s.velocity.y*=.73;
        }
      }else if(!n)r.notice='计时开始';
      r.gate++;r.hold=1.3;
      const elapsed=r.time+3*s.jumpsHit+6*r.miss;
      a.points=500*s.jumpsCleared;
      if(r.gate===gates.length){
        a.done=true;a.progress=1;a.points+=Math.max(0,Math.round((90-elapsed)*50));
        a.title='林间越障 · '+elapsed.toFixed(2)+' 秒';
        a.hint='净越 '+s.jumpsCleared+' / 6 栏 · 罚时 '+(3*s.jumpsHit+6*r.miss)+' 秒 · R 再来一趟';
        return;
      }
    }
    const lateral=p.x-track(p.z);
    if(Math.abs(lateral)>18||distance< -1){
      a.hint='回到浅色马道，穿过'+(!n?'起点':n===gates.length-1?'终点':'下一道栏');
    }else if(r.hold>0)a.hint=r.notice;
    else if(!s.grounded)a.hint='保持方向，等马蹄落地';
    else if(s.fenceAhead>0&&s.fenceAhead<32){
      const takeoff=clamp(s.speed*.54,1.6,10);
      const cue=s.fenceAhead<=takeoff+.75?'现在松开空格！':'按住空格，距栏 '+Math.round(takeoff)+' 米时松开';
      a.hint='距栏 '+Math.ceil(s.fenceAhead)+' m · '+cue;
    }else a.hint=n===gates.length-1?'穿过终点横梁':'W 加速 · X 冲刺 · 空格蓄力，松开跃障';
    if(r.gate)a.title='越障 '+s.jumpsCleared+' / 6 · '+r.time.toFixed(1)+' s · 体力 '+Math.round(r.stamina*100)+'%';
  }
  function step(s,input,dt,terrain){
    const p=s.position,v=s.velocity,r=s.ranch,n=s.normal;
    const x=p.x,z=p.z,y=p.y;
    const steer=clamp(input.steer||0,-1,1),drive=clamp(input.fore||0,-1,1);
    const release=s.held&&!input.charge;s.held=!!input.charge;
    s.fore=damp(s.fore,drive,8,dt);
    s.impact*=Math.exp(-5*dt);s.stumble=Math.max(0,s.stumble-dt);
    const speed=Math.hypot(v.x,v.z);
    // Collected steps can pivot; a gallop needs room to bend. In the air the
    // rider can turn the head but cannot redirect the centre of mass at will.
    const yaw=steer*(s.grounded?1.84/(1+speed*.075):.27);
    s.turnRate=damp(s.turnRate,yaw,10,dt);
    s.heading+=s.turnRate*dt;
    s.lean=damp(s.lean,clamp(s.turnRate*speed*.032,-.36,.36),6.5,dt);
    s.edge=steer;s.speedCheck=damp(s.speedCheck,input.brake?1:0,10,dt);
    const fx=Math.sin(s.heading),fz=-Math.cos(s.heading);
    if(s.grounded){
      const grade=-(fx*n.x+fz*n.z)/Math.max(.05,n.y);
      const sprint=input.grab&&!r.winded&&drive>0&&!input.brake&&speed>3;
      r.stamina=clamp(r.stamina+dt*(sprint?-.18:speed<4?.21:.078),0,1);
      if(r.stamina<=0)r.winded=true;if(r.stamina>.28)r.winded=false;
      s.drive=damp(s.drive,sprint?1:0,4,dt);
      let forward=fx*v.x+fz*v.z;
      // Propulsive impulses work against drag, grade and lateral grip.
      const pull=drive>0?drive*(4.25+2.9*s.drive):drive<0?drive*(forward>0?6.5:1.9):0;
      const load=grade/Math.hypot(1,grade)*6.5;
      const drag=.019*forward*Math.abs(forward)+.043*forward;
      const stop=(input.brake?10:drive===0?1.93:.27)+.12*speed*Math.abs(s.turnRate);
      forward+=((input.brake?0:pull)-drag-load)*dt;
      forward=Math.sign(forward)*Math.max(0,Math.abs(forward)-stop*dt);
      forward=clamp(forward,-2.3,20);
      const drift=(v.z*fx-v.x*fz)*Math.exp(-dt*12);
      v.x=fx*forward-fz*drift;v.z=fz*forward+fx*drift;
      v.y=-(v.x*n.x+v.z*n.z)/Math.max(.1,n.y);
      s.contactTime+=dt;
      if(input.charge)s.charge=Math.min(1,s.charge+dt*1.9);
      if(release&&s.contactTime>.19){
        s.airOriginY=y;s.apex=0;s.grounded=false;s.airtime=0;
        v.y+=3.25+2.6*s.charge;
      }
      if(release)s.charge=0;
      s.horseGait=speed<.15?0:speed<3?1:speed<7?2:3;
      const hz=speed<3?.78+.23*speed:speed<7?1.30+.083*speed:1.14+.067*speed;
      if(s.horseGait)s.cadence=(s.cadence+2*Math.PI*dt*hz)%(2*Math.PI);
    }
    p.x=clamp(x+dt*v.x,terrain.min,terrain.max);p.z=clamp(z+dt*v.z,terrain.minZ,terrain.maxZ);
    // Stop at the actual stable walls. Backing and tangential movement
    // remain available even when the rider noses into a long side.
    for(const [bx,bz,w,d] of barns){
      const px=w*.5+.42-Math.abs(p.x-bx),pz=d*.5+.42-Math.abs(p.z-bz);
      if(px<=0||pz<=0)continue;
      if(px<pz){p.x+=Math.sign(p.x-bx)*px;v.x=0}
      else{p.z+=Math.sign(p.z-bz)*pz;v.z=0}
      s.impact=Math.max(s.impact,Math.min(.5,speed*.044));
    }
    const floor=terrain.getHeight(p.x,p.z);
    terrain.getContactNormal(p.x,p.z,n);
    if(!s.grounded){
      s.airtime+=dt;
      p.y+=dt*(v.y-.5*9.81*dt);v.y-=9.81*dt;s.apex=Math.max(s.apex,p.y-s.airOriginY);
      if(p.y<=floor){
        const impact=Math.max(0,-v.y*n.y-v.x*n.x-v.z*n.z);
        s.grounded=true;s.contactTime=0;s.landingCount++;s.lastAirtime=s.airtime;
        s.lastNormalImpact=impact;s.lastApex=s.apex;s.airtime=0;
        s.impact=clamp(impact/10,0,1);s.lastLanding=impact>11?'skid':'clean';
        if(impact>11){v.x*=.5;v.z*=.5;s.stumble=.28}
      }
    }
    if(s.grounded){p.y=floor;v.y=-(v.x*n.x+v.z*n.z)/Math.max(.1,n.y)}
    s.pitch=damp(s.pitch,Math.atan2(v.y,Math.max(3,speed)),8,dt);
    s.compression=s.impact*.51+s.charge*.28;
    s.slope=Math.acos(clamp(n.y,0,1))*180/Math.PI;
    s.surface=terrain.getSurfaceType(p.x,p.z);
    checkpoint(s,terrain,x,z,y,dt);
    s.speed=Math.hypot(v.x,v.y,v.z);
  }
  // Canvas lettering is shared by both arches. Everything else on the course,
  // from roof seams to the breakaway poles, is instanced from two geometries.
  function banners(T,root,terrain,air){
    if(typeof document==='undefined')return;
    const canvas=document.createElement('canvas');
    canvas.width=2048;canvas.height=320;
    const c=canvas.getContext('2d'),vertices=[],uv=[],indices=[];
    [gates[0],gates.at(-1)].forEach((g,i)=>{
      c.save();c.translate(0,i*160);
      c.fillStyle=i?'#124645':'#8c3025';c.fillRect(0,0,2048,160);
      c.fillStyle='#eed5a2';c.fillRect(0,5,2048,4);c.fillRect(0,151,2048,4);
      c.textAlign='center';c.fillStyle='#fff8dc';c.font='italic bold 87px Georgia';
      c.fillText(i?'F I N I S H':'S T A R T',1024,109);
      c.font='bold 41px sans-serif';c.fillText('SUESHIN',298,94);c.fillText('PINE  /  CROSS',1768,94);
      for(const side of [-1,1])for(let j=0;j<3;j++){
        c.beginPath();
        const x=1024+side*(355+j*51);
        c.moveTo(x,48);c.lineTo(x+side*16,48);c.lineTo(x+side*33,80);c.lineTo(x+side*16,112);
        c.lineTo(x,112);c.lineTo(x+side*17,80);c.fill();
      }
      c.restore();
      const y=archHeight(g,terrain),w=g.width-.12;
      for(const v of [0,1])for(const u of [0,1]){
        const a=(2*u-1)*w;
        vertices.push(g.x+g.rx*a-g.rz*.139,y+1.16*v,g.z+g.rz*a+g.rx*.139);
        uv.push(u,1-(1+i-v)*.5);
      }
      const b=i*4;indices.push(b,b+1,b+3,b,b+3,b+2);
    });
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geometry.setIndex(indices);geometry.computeVertexNormals();
    const mat=new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.23});
    air.applyMaterial(mat);
    const mesh=new T.Mesh(geometry,mat);mesh.name='Pine Cross / banners';root.add(mesh);
  }
  function archHeight(g,t){
    const dx=g.width*g.rx,dz=g.width*g.rz;
    return Math.max(t.getHeight(g.x-dx,g.z-dz),t.getHeight(g.x+dx,g.z+dz))+4.4;
  }
  // Four cutouts share one atlas and one instanced mesh. Draw the stems and
  // petals at load time, including their coloured rims for distant mip levels.
  function hedgerow(T,rand){
    if(typeof document==='undefined')return null;
    const canvas=document.createElement('canvas');canvas.width=1536;canvas.height=288;
    const c=canvas.getContext('2d');
    function oval(x,y,a,b,rot,ink){
      c.fillStyle=ink;c.beginPath();c.ellipse(x,y,a,b,rot,0,Math.PI*2);c.fill();
    }
    for(let kind=0;kind<4;kind++){
      c.save();c.translate(384*kind,0);c.beginPath();c.rect(2,0,380,288);c.clip();
      const shrub=kind===3;
      for(let i=0;i<(shrub?88:169);i++){
        const u=rand()-.5,baseX=192+u*(shrub?263:213);
        const h=(shrub?116+140*rand():37+207*rand())*(1-2.19*u*u),y=284-h;
        const blade=shrub?2.44:1.16+rand()*1.13;
        const tip=baseX+rand()*57-27+u*(shrub?54:101);
        const ink=['#798640','#505c29','#a49147','#9d9f50','#818a3d','#626d31'][Math.floor(rand()*6)];
        c.fillStyle=ink;
        c.beginPath();c.moveTo(baseX-blade,288);c.quadraticCurveTo(baseX-blade,y+h*.22,tip,y);
        c.quadraticCurveTo(baseX+blade,y+h*.22,baseX+blade,288);c.fill();
        if(shrub){
          for(let j=0;j<14;j++){
            const x=tip+rand()*54-27,py=y+rand()*98;
            oval(x,py,4+rand()*6,6+rand()*9,rand()*3.14,rand()>.63?'#849644':rand()>.5?'#5c772e':'#354b29');
          }
        }else if(i%8===0){
          oval(tip,y,2.5,12,(tip-baseX)*.009,'#dbbc6f');
        }
      }
      if(kind===1||kind===2){
        for(let i=0;i<14;i++){
          const x=69+rand()*246,b=192+(x-192)*.47+rand()*28-14,y=60+rand()*103+(x-192)**2*.002;
          c.beginPath();c.moveTo(b,278);c.quadraticCurveTo(b+10,y+65,x,y);c.lineWidth=3;c.strokeStyle='#738637';c.stroke();
          if(kind===1){
            const ink=i%3?'#ffe6a0':'#f4f2e0';
            for(let j=0;j<6;j++)oval(x+6*Math.sin(j*1.047),y+5*Math.cos(j*1.047),5,3,j*1.047,ink);
            oval(x,y,4.4,3.4,0,'#df8c20');
          }else{
            for(let j=0;j<13;j++)oval(x+(j%2?1:-1)*(6-.32*j),y-3.6*j,8-.33*j,4.8,.48,j%3?'#7f65ad':'#bf9ee3');
          }
        }
      }
      const shade=c.createLinearGradient(0,135,0,267);
      shade.addColorStop(0,'rgba(20,23,7,0)');shade.addColorStop(1,'rgba(21,29,10,.66)');
      c.globalCompositeOperation='source-atop';c.fillStyle=shade;c.fillRect(0,133,383,155);
      c.restore();
    }
    const map=new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;
  }
  function verge(T,terrain,root,air,rand){
    const geometry=new T.BufferGeometry(),p=[],norm=[],uv=[],index=[];
    // Each fan grows from a different root. Narrow bases and bent tips
    // avoid straight card edges where the grass intersects a sloping verge.
    for(let k=0;k<5;k++){
      const angle=2.4*k,dx=Math.cos(angle),dz=Math.sin(angle),start=p.length/3;
      const gap=k*.058,high=[1,.68,.86,.59,.73][k];
      for(const [v,width,bend] of [[0,.37,0],[.42,.52,.036],[1,.67,.17]])for(const u of [0,1]){
        const offset=(u-.5)*width;
        p.push(offset*dx+(gap+bend)*dz,(v*.76-.088)*high,offset*dz-(gap+bend)*dx);
        norm.push(.68*dz,.87,-.68*dx);uv.push(k%2?1-u:u,v);
      }
      for(const b of [start,start+2])index.push(b,b+1,b+3,b,b+3,b+2);
    }
    const tile=new T.InstancedBufferAttribute(new Float32Array(4900),1);
    geometry.setAttribute('position',new T.Float32BufferAttribute(p,3));
    geometry.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geometry.setIndex(index);
    geometry.setAttribute('plantKind',tile);
    const mat=new T.MeshStandardMaterial({map:hedgerow(T,rand),side:T.DoubleSide,alphaTest:.23,alphaToCoverage:true,roughness:1});
    const motion={value:0};
    mat.onBeforeCompile=shader=>{
      shader.uniforms.vergeTime=motion;
      shader.vertexShader='uniform float vergeTime;attribute float plantKind;\n'+shader.vertexShader.replace('#include <uv_vertex>',
        '#include <uv_vertex>\nvMapUv.x=(vMapUv.x+plantKind)*.25;')
        .replace('#include <begin_vertex>',`#include <begin_vertex>
          float sway=sin(dot(instanceMatrix[3].xz,vec2(.84,.37))+vergeTime);
          transformed.xz+=vec2(.083,.038)*sway*uv.y*uv.y;`);
      shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\nnormal*=faceDirection;');
    };
    mat.customProgramCacheKey=()=>'ranch-verge-2';air.applyMaterial(mat);
    const mesh=new T.InstancedMesh(geometry,mat,tile.count);mesh.name='Pine Cross / wildflowers';
    mesh.receiveShadow=true;mesh.frustumCulled=false;mesh.count=0;root.add(mesh);
    const stone=new T.IcosahedronGeometry(1,1),positions=stone.getAttribute('position');
    for(let i=0;i<positions.count;i++){
      const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i);
      const radius=.87+.19*Math.sin(6*x-4*z+3*y)+.11*Math.cos(3*x+2*y+5*z);
      positions.setXYZ(i,x*radius,y*radius,z*radius);
    }
    stone.computeVertexNormals();
    const granite=new T.MeshStandardMaterial({roughness:.99});air.applyMaterial(granite);
    const rocks=new T.InstancedMesh(stone,granite,1350);
    rocks.name='Pine Cross / moraine';rocks.receiveShadow=true;rocks.frustumCulled=false;rocks.count=0;root.add(rocks);
    const patches=[],piece=new T.Object3D(),up=new T.Vector3(0,1,0),normal=up.clone(),turn=new T.Quaternion();
    function patch(x,z,w,h,kind,ink,depth=w){
      piece.position.set(x,terrain.getHeight(x,z),z);
      terrain.getContactNormal(x,z,normal);
      piece.quaternion.setFromUnitVectors(up,normal).multiply(turn.setFromAxisAngle(up,rand()*6.28));
      piece.scale.set(w,h,depth);piece.updateMatrix();
      patches.push({x,z,matrix:piece.matrix.clone(),kind,ink,reach:kind===3?211**2:kind<0?92**2:108**2});
    }
    for(let i=0;i<12300;i++){
      const z=-263-rand()*537,side=rand()<.5?1:-1;
      const d=4.74+36*rand()**1.76+.59*Math.sin(.33*z)+.68*Math.sin(.17*z+side),x=track(z)+side*d;
      const density=Math.sin(.17*z+.06*x)+Math.cos(.21*x+.1*z)+.86*rand()-.37;
      if(gates.some(g=>Math.abs(g.z-z)<2&&Math.abs(g.x-x)<10))continue;
      if(density<-.57||weight(x,z)<.88||barns.some(([a,b,w,h])=>Math.abs(a-x)<w/2+.3&&Math.abs(b-z)<h/2+.3))continue;
      const shrub=d>12&&density>.15&&rand()<.49;
      const flower=density>.61&&rand()<.55;
      const kind=shrub?3:flower?(Math.sin(.08*x+.23*z)>0?2:1):0;
      const s=(.51+1.18*rand())*(shrub?1.95:1);
      const tint=[0xe7dbb6,0xc3c691,0xdfe3d4,0xb2b988][Math.floor(rand()*4)];
      patch(x,z,s*(.97+rand()*.52),s*(.66+.46*rand())*(flower?1.12:1),kind,tint);
      if(!shrub&&rand()<.38)patch(x+.58*side,z+rand()-.5,s*.64,s*.44,0,tint);
    }
    for(let i=0;i<600;i++){
      const z=-263-rand()*523,side=rand()<.5?1:-1;
      const verge=i%4,x=track(z)+side*(verge?4.7+rand()*4.6:15+rand()*31);
      if(weight(x,z)<.95||barns.some(([a,b,w,h])=>Math.abs(a-x)<w/2+2&&Math.abs(b-z)<h/2+2))continue;
      const size=(verge?.19:1.14)*(.27+rand());
      for(let j=0;j<6;j++){
        const s=size/(1+.68*j);
        const dx=(rand()-.5)*j,dz=(rand()-.5)*j;
        patch(x+dx,z+dz,s,s*(.42+rand()*.45),-1,[0x6e6552,0x544c3a,0x938977,0x7e7466][j%4],s*.8);
      }
    }
    const tint=new T.Color();
    for(const group of [mesh,rocks]){
      group.setColorAt(0,tint);group.instanceColor.setUsage(T.DynamicDrawUsage);
      group.instanceMatrix.setUsage(T.DynamicDrawUsage);
    }
    let lastX=Infinity,lastZ=Infinity;
    return (eye,dt)=>{
      motion.value+=dt*(1.4+(air.info.windStrength||0)*.24);
      if((eye.x-lastX)**2+(eye.z-lastZ)**2<36)return;
      lastX=eye.x;lastZ=eye.z;mesh.count=rocks.count=0;
      for(const {x,z,matrix,kind,ink,reach} of patches){
        if((x-eye.x)**2+(z-eye.z)**2>reach)continue;
        const group=kind<0?rocks:mesh;
        if(group.count===group.instanceMatrix.count)continue;
        if(kind>=0)tile.setX(group.count,kind);
        group.setMatrixAt(group.count,matrix);group.setColorAt(group.count++,tint.setHex(ink));
      }
      tile.needsUpdate=true;
      for(const group of [rocks,mesh]){
        group.visible=group.count>0;group.instanceMatrix.needsUpdate=true;
        if(group.instanceColor)group.instanceColor.needsUpdate=true;
      }
    };
  }
  // Stable timber grain, lightly mottled paint and wound straw. The local
  // dimensions come from each transform so scaling a plank never stretches UVs.
  function surfaces(T,air,rand){
    const size=128,field=new Uint8Array(size*size*4);
    for(let i=0;i<field.length;i+=4){
      field[i]=rand()*255;field[i+1]=rand()*255;field[i+2]=rand()*255;field[i+3]=255;
    }
    const map=new T.DataTexture(field,size,size);
    map.wrapS=map.wrapT=T.RepeatWrapping;map.generateMipmaps=true;map.needsUpdate=true;
    map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
    const mat=new T.MeshStandardMaterial({roughness:.78});
    mat.ranchGrain=map;
    mat.onBeforeCompile=shader=>{
      shader.uniforms.ranchGrain={value:map};
      const declaration='varying vec3 grainPos,grainAxis;varying float isHay;\n';
      shader.vertexShader=declaration+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        vec3 dim=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        grainPos=position*dim;grainAxis=abs(normal);
        isHay=step(.96,dim.x)*step(dim.x,1.03)*step(.96,dim.z)*step(dim.z,1.03);`);
      shader.fragmentShader='uniform sampler2D ranchGrain;'+declaration+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        vec2 plane=grainAxis.y>.5?grainPos.xz:grainAxis.x>.5?grainPos.zy:grainPos.xy;
        float fine=texture2D(ranchGrain,plane*.95).x;
        float broad=texture2D(ranchGrain,plane*.055).y;
        float grain=texture2D(ranchGrain,plane*vec2(.60,.038)+broad*.017).z;
        float patina=.48+.38*fine+.27*broad+.36*grain;
        if(isHay>.5){
          float course=grainAxis.y>.8?length(grainPos.xz):grainPos.y;
          float windrow=fract(course*14.+fine*.17+broad*.41);
          float straw=texture2D(ranchGrain,vec2(.09*plane.x,course+broad*.075)).y;
          patina=.32+.67*fine+.40*straw+.23*windrow-.12*step(.85,windrow);
        }
        diffuseColor.rgb*=patina;`);
    };
    mat.customProgramCacheKey=()=>'ranch-finish-1';air.applyMaterial(mat);return mat;
  }
  // Each hind-leg beat sends a shallow fan of grit backwards. The larger
  // particles linger as airborne dust. Only simulation time ages the pool.
  function hoofDust(T,root,air,rand){
    const count=84,geometry=new T.BufferGeometry();
    const position=new T.BufferAttribute(new Float32Array(count*3),3);
    const mote=new T.BufferAttribute(new Float32Array(count*2),2);
    geometry.setAttribute('position',position);geometry.setAttribute('mote',mote);
    const material=new T.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms:{pixels:{value:900},day:{value:1}},
      vertexShader:`attribute vec2 mote;varying float weight;uniform float pixels;
        void main(){
          vec4 view=modelViewMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*view;
          gl_PointSize=clamp(mote.x*pixels*.5*projectionMatrix[1][1]/max(.1,-view.z),1.,160.);
          weight=mote.y*smoothstep(.5,2.,-view.z);
        }`,
      fragmentShader:`varying float weight;uniform float day;
        void main(){
          vec2 d=gl_PointCoord*2.-1.;
          float mask=max(0.,1.-dot(d,d));
          gl_FragColor=vec4(vec3(.56,.34,.15)*(.09+day),weight*mask*mask);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    const points=new T.Points(geometry,material),size=new T.Vector2();
    points.frustumCulled=false;points.visible=false;points.name='Pine Cross / hoof spray';
    points.onBeforeRender=renderer=>{material.uniforms.pixels.value=renderer.getDrawingBufferSize(size).y};
    root.add(points);
    const pool=Array.from({length:count},()=>({life:0}));
    let next=0,phase=0,airborne=false;
    return (s,dt)=>{
      if(s.gear!=='horse'||!s.ranch?.gate&&s.speed<.01){
        if(points.visible)for(const p of pool)p.life=0;
        points.visible=false;phase=0;airborne=false;return;
      }
      if(dt<=0)return;
      const beat=Math.floor(s.cadence/Math.PI);
      if(s.grounded&&s.speed>3&&(beat!==phase||airborne)){
        const fx=Math.sin(s.heading),fz=-Math.cos(s.heading);
        for(let j=0;j<(airborne?29:14);j++){
          const p=pool[next++%count],side=(beat?1:-1)*(.13+rand()*.16);
          p.grit=j%3===0;p.ttl=p.life=p.grit?.32+rand()*.19:.43+rand()*.41;
          p.x=s.position.x-.69*fx-side*fz;p.y=s.position.y+.12;p.z=s.position.z-.69*fz+side*fx;
          p.dx=-fx*2+rand()*2.7-1.35;p.dz=-fz*2+rand()*2.7-1.35;
          p.dy=p.grit?1.2+rand()*1.4:.44+rand()*.89;
          p.alpha=p.grit?.84:.28*clamp(s.speed/14,.2,1);
        }
      }
      phase=beat;airborne=!s.grounded;
      let n=0;
      for(const p of pool){
        if(p.life<=0)continue;
        p.life=Math.max(0,p.life-dt);
        p.x+=p.dx*dt;p.z+=p.dz*dt;p.y+=p.dy*dt;p.dy-=dt*(p.grit?9.8:.87);
        const f=p.life/p.ttl;
        position.setXYZ(n,p.x,p.y,p.z);mote.setXY(n++,p.grit?.062:.37+(1-f)*1.14,p.alpha*f);
      }
      geometry.setDrawRange(0,n);points.visible=n>0;position.needsUpdate=mote.needsUpdate=true;
      material.uniforms.day.value=air.info.daylight;
    };
  }
  function create(T,terrain,scene,atmosphere){
    let seed=61579;
    const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
    const root=new T.Group();root.name='Pine Cross / riding meadows';root.visible=false;scene.add(root);
    const wood=0x7d5436,dark=0x48382c,cream=0xe8dfc6,iron=0x303d43,amber=0xf5a52e;
    const boxes=[],logs=[],windows=[],falling=[];
    const up=new T.Vector3(0,1,0),axis=up.clone(),temp=new T.Object3D();
    function store(list,col){
      temp.updateMatrix();
      list.push({m:temp.matrix.clone(),col});
    }
    function block(x,y,z,w,h,d,col,yaw=0,roll=0,list=boxes){
      temp.position.set(x,y,z);temp.scale.set(w,h,d);temp.rotation.set(0,yaw,roll,'YXZ');
      store(list,col);
    }
    function beam(a,b,w,d,col,list=boxes){
      axis.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
      temp.position.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);
      temp.scale.set(w,axis.length(),d);temp.quaternion.setFromUnitVectors(up,axis.normalize());
      store(list,col);
    }
    const post=(x,y,z,h,col,w=.145)=>block(x,y+h*.5,z,w,h,w,col);
    function stable(bx,bz,w,d,i){
      const y=terrain.getHeight(bx,bz),h=i?4.3:5.1,peak=h+w*.28;
      const wall=[0x9f3f2e,0x805738,0x30504f][i],roof=i===1?0x6f4b36:iron;
      block(bx,y+h*.5-.18,bz,w,h+.36,d,wall);
      block(bx,y+.09,bz,w+.26,.45,d+.26,0x786f61);
      for(const side of [-1,1]){
        // Clapboard walls, gable planks, crossbuck doors and glazed loft.
        const end=bz+side*d*.5;
        for(let j=0;j<23;j++){
          const u=(j-11)/23,top=peak-.14-Math.abs(u)*w*.56;
          block(bx+w*u,y+top*.5,end,w/23-.022,top,.12,j%4?wall:0x75402c);
        }
        block(bx,y+h,end,.96*w,.18,.21,cream);
        block(bx,y+2,end,4.84,4,.2,dark);
        for(const sign of [-1,1]){
          const x=bx+1.12*sign;
          block(x,y+1.98,end,2.18,3.8,.26,wall);
          for(const f of [-1,1])beam([x+f,y+.26,end+.16*side],[x-f,y+3.68,end+.16*side],.13,.12,cream);
          post(x+sign*1.11,y,end+.15*side,4.03,cream,.2);
          post(bx+sign*(w/2-.07),y,end,h,cream,.28);
          block(bx+sign*w*.315,y+h*.56,end,w*.12,1.24,.24,dark);
          block(bx+sign*w*.315,y+h*.56,end,w*.112,1.13,.25,0xffd890,0,0,windows);
          block(bx+sign*w*.315,y+h*.56,end,.085,1.19,.27,dark);
          block(bx+sign*w*.315,y+h*.56,end,w*.12,.085,.27,dark);
        }
        block(bx,y+3.98,end,5.4,.27,.44,cream);
        post(bx,y,end+.15*side,4,cream);
        block(bx,y+h+1.14,end,1.82,1.6,.21,cream);
        block(bx,y+h+1.14,end,1.61,1.4,.24,iron);
        for(let j=0;j<5;j++)block(bx,y+h+.64+j*.23,end,1.62,.06,.28,wood);
        const sx=bx+side*w/2;
        for(let j=0;j<=d;j+=.54)post(sx,y,bz-d/2+j,h,j%3<1?wood:wall,.115);
        for(let j=1;j<=4;j++){
          const z=bz+(j/5-.5)*d;
          block(sx,y+h*.56,z,.19,1.7,2.24,cream);
          block(sx,y+h*.56,z,.22,1.43,2.01,dark);
          for(let k=0;k<4;k++)post(sx+.17*side,y+h*.56-.65,z+(k-1.5)*.44,1.3,iron,.07);
          block(sx,y+h*.56-.86,z,.58,.125,2.37,wood);
        }
        const slope=-side*Math.atan(.56);
        for(let j=0;j<=d+1;j+=1.13)block(bx+side*w*.25,y+(h+peak)/2+.113,bz-d/2-.48+j,w*.58+.89,.097,.059,0x737370,0,slope);
        block(bx+side*w*.25,y+(h+peak)/2,bz,w*.58+.89,.2,d+1.18,roof,0,slope);
        for(const sign of [-1,1])block(bx+side*w*.25,y+(h+peak)/2,bz+sign*(d/2+.61),w*.58+.93,.29,.15,cream,0,slope);
      }
      block(bx,y+peak,bz,.48,.28,d+1.28,roof);
      block(bx,y+peak+.56,bz,2.27,1.92,2.24,wall);
      for(let j=0;j<4;j++)block(bx,y+peak+.68+j*.2,bz,2.33,.113,2.33,iron);
      block(bx,y+peak+1.5,bz,2.85,.21,2.83,roof);
    }
    barns.forEach((b,i)=>stable(...b,i));
    // Rolled hay, sisal binding and a dark centre at the end of each roll.
    for(const [x,z] of [[-524,-278],[-498,-281],[-526,-312],[-494,-335],[-556,-415],[-504,-587],[-459,-737]]){
      for(let j=0;j<3;j++){
        const bx=x+2.06*j,y=terrain.getHeight(bx,z)+.96;
        beam([bx,y,z-1.2],[bx,y,z+1.2],1,1,j%2?0xb77938:0xcda65b,logs);
        for(const side of [-1,1]){
          beam([bx,y,z+side*.72],[bx,y,z+side*.77],1.015,1.015,dark,logs);
          beam([bx,y,z+side*1.2],[bx,y,z+side*1.21],.22,.22,0x875421,logs);
        }
      }
    }
    for(const side of [-1,1]){
      let last=null;
      for(let i=0;i<=132;i++){
        const z=-267-i*4,x=track(z)+side*(10.8+1.14*Math.cos(.04*z));
        // Open paddock entrances and breaks give the rider room to leave.
        if(i%31>25||gates.some(g=>Math.abs(z-g.z)<6&&g.rz>.55)){last=null;continue}
        const y=terrain.getHeight(x,z);
        post(x,y-.28,z,1.68,wood,.22);post(x,y+1.32,z,.14,dark,.25);
        if(last)for(const h of [.57,1.16])beam([last.x,last.y+h,last.z],[x,y+h,z],.13,.16,h<1?wood:0xaa8052);
        last={x,y,z};
      }
    }
    // Wing standards are fixed. A displaced pair of poles lies on the
    // ground until the rider resets, without moving any posts or banners.
    gates.forEach((g,i)=>{
      const yaw=-Math.atan2(g.rz,g.rx),w=g.width;
      const color=[0xa84427,0xc94022,0x135973,0xb78819,0x763358,0x06715f,0xb83720,0x126355][i];
      const point=(u,h,depth=0)=>{
        const x=g.x+g.rx*u-g.rz*depth,z=g.z+g.rz*u+g.rx*depth;
        return [x,terrain.getHeight(x,z)+h,z];
      };
      const top=archHeight(g,terrain);
      for(const side of [-1,1]){
        const [x,y,z]=point(side*w,0);
        if(!g.height){
          post(x,y-.23,z,top-y+1.81,wood,.47);
          post(x,y,z,1.53,color,.55);
          post(x,y+1.24,z,.18,cream,.57);
          post(x,top+1.58,z,.17,cream,.53);
          beam([x,top-1.54,z],[x-side*1.65*g.rx,top-.12,z-side*1.65*g.rz],.26,.25,wood);
          continue;
        }
        post(x,y-.2,z,2.37,cream,.26);
        post(x,y+1.95,z,.35,color,.32);
        post(x,y+2.3,z,.76,iron,.054);
        block(x+.37*g.rx,y+2.87,z+.37*g.rz,.77,.41,.04,side>0?0xd03820:cream,yaw);
        for(let k=0;k<5;k++){
          const [bx,by,bz]=point(side*(w+.3+k*.24),0);
          post(bx,by-.18,bz,2.01-.23*k,k%2?cream:color,.205);
        }
        block(x+g.rx*side*.58,y+.16,z+g.rz*side*.58,1.57,.36,1.1,dark,yaw);
        for(let j=0;j<15;j++){
          const u=side*(w+rand()*1.22);
          const [bx,by,bz]=point(u,.34,rand()-.5);
          block(bx,by+.12,bz,.19,.31,.17,j%2?0x45612e:0x6d8333,yaw,.34);
          block(bx,by+.27,bz,.15,.14,.14,j%3?amber:cream,yaw,.13);
        }
      }
      if(!g.height){
        block(g.x,top+.58,g.z,w*2,1.16,.27,color,yaw);
        for(let h of [-.1,1.26])block(g.x,top+h,g.z,w*2+.69,.16,.36,dark,yaw);
        return;
      }
      for(let j=0;j<15;j++)for(const lower of [0,1]){
        const u=(j/15*2-1)*w,h=g.height*(lower?.39:1),r=lower?.064:.086;
        const index=logs.length;
        beam(point(u,h),point(u+2*w/15,h),r,r,(j+lower)%2?cream:color,logs);
        falling.push({gate:i,index,drop:h-r,offset:lower?.9:.4,x:g.rz,z:-g.rx});
      }
    });
    const paint=surfaces(T,atmosphere,rand);
    function batch(list,geo,mat,name){
      const obj=new T.InstancedMesh(geo,mat,list.length);
      const color=new T.Color();
      list.forEach(({m,col},i)=>{obj.setMatrixAt(i,m);obj.setColorAt(i,color.setHex(col))});
      obj.name='Pine Cross / '+name;obj.receiveShadow=obj.castShadow=true;root.add(obj);
      return obj;
    }
    const cube=new T.BoxGeometry();
    batch(boxes,cube,paint,'stables and split rails');
    const poles=batch(logs,new T.CylinderGeometry(1,1,1,22),paint,'hurdles and straw');
    const lights=new T.MeshBasicMaterial({toneMapped:false});
    batch(windows,cube,lights,'loft windows');
    banners(T,root,terrain,atmosphere);
    const grass=verge(T,terrain,root,atmosphere,rand),dust=hoofDust(T,root,atmosphere,rand);
    const matrix=new T.Matrix4();
    let down=0;
    function update(s,dt=0){
      const p=s.position;
      root.visible=(p.x+472)**2+(p.z+527)**2<770**2;
      if(!root.visible)return;
      grass(p,dt);dust(s,dt);
      lights.color.setScalar(.89-.68*atmosphere.info.daylight);
      const mask=s.gear==='horse'?s.ranch?.down||0:0;
      if(mask===down)return;
      down=mask;
      for(const part of falling){
        matrix.copy(logs[part.index].m);
        if(mask&(1<<part.gate)){
          matrix.elements[12]+=part.offset*part.x;matrix.elements[13]-=part.drop;
          matrix.elements[14]+=part.offset*part.z;
        }
        poles.setMatrixAt(part.index,matrix);
      }
      poles.instanceMatrix.needsUpdate=true;
    }
    return {update};
  }
  globalThis.ValleyRanch={shape,weight,clearTrees,groves,spawn,points,track,trackGLSL,init,step,create};
})();
