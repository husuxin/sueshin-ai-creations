// Wayfinding uses the same trail centrelines, park lips and timing gates as the mountain.
(() => {
  'use strict';
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  function landmarks(terrain){
    const forks=[
      {x:terrain.mainX(399),z:399,name:'分水岭岔口',boards:[[-1,'云杉支谷'],[1,'双台公园']]},
      {x:terrain.mainX(-128),z:-128,name:'林道接驳',boards:[[-1,'主谷雪道'],[1,'松针林道']]},
      {x:terrain.park.trailX(-673),z:-673,name:'山脚路口',boards:[[1,'站前广场'],[-1,'锯木场']]}
    ];
    if(terrain.peaks){
      forks.push({x:terrain.mainX(2020),z:2020,name:'双峰分流',boards:[[-1,'野雪冰斗'],[1,'刃线公园']]},
        {x:terrain.mainX(1680),z:1680,name:'鞍部换线',boards:[[-1,'云杉猫跳'],[1,'技巧公园']]});
    }
    const jumps=[...terrain.lips,...terrain.park.jumps.map((p,i)=>({...p,name:p.name||(i===0?'林道木飞包':'林间木跳台')}))];
    return {forks,jumps};
  }
  function buildSigns(T,scene,terrain,atmosphere,relief){
    const {forks,jumps}=landmarks(terrain),signs=[];
    for(const f of forks)signs.push({x:f.x+7,z:f.z,boards:f.boards});
    for(const jump of jumps){
      const forward={x:Math.sin(jump.heading),z:-Math.cos(jump.heading)};
      const dz=(jump.width?32:56),side=(jump.halfWidth||jump.width||8)*.64+2;
      const x=jump.x-forward.x*dz+Math.cos(jump.heading)*side;
      const z=jump.z-forward.z*dz+Math.sin(jump.heading)*side;
      const d=Math.hypot(x-jump.x,z-jump.z,terrain.getHeight(x,z)-terrain.getHeight(jump.x,jump.z));
      signs.push({x,z,heading:jump.heading,boards:[[0,jump.name+'  '+Math.round(d/5)*5+' m']]});
    }
    const boards=signs.flatMap(s=>s.boards),rows=boards.length,rowH=92,w=640;
    const sheet=document.createElement('canvas');sheet.width=w;sheet.height=rowH*rows;
    const ctx=sheet.getContext('2d');
    boards.forEach(([dir,label],i)=>{
      const y=i*rowH;
      ctx.fillStyle='#514031';ctx.fillRect(0,y,w,rowH);
      for(let j=0;j<31;j++){
        ctx.beginPath();ctx.moveTo(0,y+j*3+.5);ctx.bezierCurveTo(145,y+j*3+Math.sin(j)*3.5,425,y+j*3-3,w,y+j*3+.5);
        ctx.strokeStyle=j%3?'#675040':'#46372d';ctx.lineWidth=j%4?1:1.8;ctx.stroke();
      }
      ctx.fillStyle=dir===0?'#e8bb78':'#cbd8ad';ctx.fillRect(12,y+10,6,rowH-20);
      ctx.fillStyle='#f7f1d7';ctx.font='bold 40px system-ui, sans-serif';ctx.textBaseline='middle';ctx.textAlign='center';
      ctx.fillText((dir===-1?'←  ':'')+label+(dir===1?'  →':dir===0?'  ↑':''),w/2,y+rowH/2,w-48);
      ctx.fillStyle='#c0ae8e';for(const bx of [29,w-24]){ctx.beginPath();ctx.arc(bx,y+15,3,0,Math.PI*2);ctx.fill()}
    });
    const map=new T.CanvasTexture(sheet);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    const wood=new T.MeshStandardMaterial({color:0x73614a,roughness:.94});
    const paint=new T.MeshStandardMaterial({map,roughness:.9,polygonOffset:true,polygonOffsetFactor:-1});
    atmosphere.applyMaterial(wood);atmosphere.applyMaterial(paint);
    const blocks=[],pos=[],uv=[],indices=[],matrix=new T.Object3D();
    function block(x,y,z,sx,sy,sz,yaw){matrix.position.set(x,y,z);matrix.rotation.set(0,yaw,0);matrix.scale.set(sx,sy,sz);matrix.updateMatrix();blocks.push(matrix.matrix.clone())}
    let row=0;
    for(const s of signs){
      const base=terrain.getHeight(s.x,s.z)+(relief?.(s.x,s.z)||0),yaw=-(s.heading||0);
      block(s.x,base+1.35,s.z,.19,2.85,.20,yaw);
      const cs=Math.cos(yaw),sn=Math.sin(yaw);
      for(let j=0;j<s.boards.length;j++){
        const y=base+2.52-.49*j,wide=s.boards[j][0]===0?3.0:2.55;
        block(s.x,y,s.z,wide,.44,.18,yaw);
        const start=pos.length/3;
        for(const [h,k] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
          pos.push(s.x+cs*h*wide*.499+sn*.095,y+k*.214,s.z-sn*h*wide*.499+cs*.095);
          uv.push(h<0?.004:.996,1-(row+(k<0?.986:.014))/rows);
        }
        indices.push(start,start+1,start+2,start,start+2,start+3);row++;
      }
    }
    const frames=new T.InstancedMesh(new T.BoxGeometry(),wood,blocks.length);
    blocks.forEach((m,i)=>frames.setMatrixAt(i,m));frames.castShadow=frames.receiveShadow=true;
    frames.name='Timber junction and approach signs';scene.add(frames);
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();
    const lettering=new T.Mesh(g,paint);lettering.receiveShadow=true;scene.add(lettering);
  }
  function routeChart(terrain,routes){
    const map=document.createElement('canvas'),size=600;map.width=size;const zMin=terrain.minZ??terrain.min,zMax=terrain.maxZ??terrain.max;
    map.height=Math.round(size*(zMax-zMin)/(terrain.max-terrain.min));
    const ctx=map.getContext('2d'),scale=size/(terrain.max-terrain.min);
    const point=v=>(v-terrain.min)*scale,pointZ=v=>(v-zMin)*scale;
    ctx.fillStyle='#17342f';ctx.fillRect(0,0,map.width,map.height);
    // Marching contour segments on a 12.5 m grid. Rasterise once for the small field map.
    const step=12.5,count=Math.round((terrain.max-terrain.min)/step)+1;
    const rows=Math.round((zMax-zMin)/step)+1;
    const heights=new Float32Array(count*rows);
    for(let j=0;j<rows;j++)for(let i=0;i<count;i++)heights[j*count+i]=terrain.getHeight(terrain.min+i*step,zMin+j*step);
    ctx.strokeStyle='#426057';ctx.lineWidth=.38;ctx.beginPath();
    for(let j=0;j<rows-1;j++)for(let i=0;i<count-1;i++){
      const a=j*count+i,h=[heights[a],heights[a+1],heights[a+count+1],heights[a+count]];
      const xs=[i,i+1,i+1,i],zs=[j,j,j+1,j+1];
      for(let level=Math.ceil(Math.min(...h)/30)*30;level<=Math.max(...h);level+=30){
        let first=true;
        for(let k=0;k<4;k++){
          const b=(k+1)%4;
          if((h[k]<level)===(h[b]<level))continue;
          const t=(level-h[k])/(h[b]-h[k]),x=(xs[k]+(xs[b]-xs[k])*t)*step*scale,z=(zs[k]+(zs[b]-zs[k])*t)*step*scale;
          if(first)ctx.moveTo(x,z);else ctx.lineTo(x,z);first=!first;
        }
      }
    }
    ctx.stroke();ctx.lineJoin='round';ctx.lineCap='round';
    function line(points,color,width){
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();
      points.forEach((p,i)=>{if(!i)ctx.moveTo(point(p.x),pointZ(p.z));else ctx.lineTo(point(p.x),pointZ(p.z))});ctx.stroke();
    }
    for(const [f,from,to] of [[terrain.mainX,930,-180],[terrain.forkX,450,-405],[terrain.park.trailX,-168,-693]]){
      const path=[];for(let z=from;z>to;z-=8)path.push({x:f(z),z});line(path,'#bdcbb8',1.25);
    }
    for(const r of [...(terrain.trails||[]),...routes])line(r.points,r.color,1.05);
    if(terrain.park.forestGuide)line(terrain.park.forestGuide,'#bb9774',1.4);
    if(globalThis.ValleyCableway)line(ValleyCableway.stations(terrain),'#8fa8b1',.7);
    return {map,scale,point,pointZ};
  }
  function upcoming(jumps,s,height){
    let next=null,best=Infinity;
    for(const p of jumps){
      const x=p.x-s.position.x,z=p.z-s.position.z;
      const ahead=x*Math.sin(s.heading)-z*Math.cos(s.heading);
      const across=Math.abs(x*Math.cos(s.heading)+z*Math.sin(s.heading));
      if(ahead<0||across>=(p.halfWidth||p.width||8)+8+.15*ahead)continue;
      const dy=height?height(p.x,p.z)-height(s.position.x,s.position.z):0;
      const d=Math.hypot(x,z,dy);
      if(d<best){best=d;next=p}
    }
    return next&&{point:next,name:next.name,distance:best};
  }
  // Carving, boardslides and grabs may point the board away from the line of travel.
  function travelDirection(s){
    const v=s.velocity;
    return v&&v.x*v.x+v.z*v.z>9?Math.atan2(v.x,-v.z):s.heading;
  }
  function arrowTo(s,target){
    const p=s.position;
    const bearing=Math.atan2(target.x-p.x,p.z-target.z)-travelDirection(s);
    const angle=Math.atan2(Math.sin(bearing),Math.cos(bearing));
    return ['↑','↗','→','↘','↓','↙','←','↖'][(Math.round(angle*4/Math.PI)+8)%8];
  }
  function gateCue(s,route,i){
    const target=route.points[i],last=i===route.points.length-1;
    const gate=last?'终点':(i+1)+' / '+route.points.length+' 门';
    const range=target.high!=null?' · 离地 '+Math.ceil(target.low)+'–'+Math.floor(target.high)+' m':'';
    return arrowTo(s,target)+' '+gate+' · '+Math.round(distance(target,s.position))+' m'+range;
  }
  function create(terrain,routes){
    const {forks,jumps}=landmarks(terrain),chart=routeChart(terrain,routes);
    const gates=routes.map(r=>({...r.points[0],name:r.name,kind:'起点',flight:r.id==='flight'}));
    const markers=[...forks,...gates];
    const container=document.createElement('aside');container.className='local-chart';container.setAttribute('aria-label','附近路线');
    const canvas=document.createElement('canvas');canvas.width=330;canvas.height=168;canvas.setAttribute('aria-hidden','true');
    const caption=document.createElement('span');container.append(canvas,caption);document.getElementById('hud').append(container);
    const ctx=canvas.getContext('2d'),key='sueshin.valley.first-ride.seconds.v1';
    let elapsed=0,stored=0,wait=0,hint='',hintState='',shown=false,trailName='';
    try{elapsed=Math.min(30,Math.max(0,Number(localStorage.getItem(key))||0))}catch{}
    stored=Math.floor(elapsed/5);
    let waypoint=null,arrived=null,arrivalTime=0;
    function setWaypoint(next){
      waypoint=next;arrived=null;arrivalTime=0;wait=0;
    }
    function reset(){setWaypoint(null);hint=hintState='';container.classList.remove('visible');shown=false}
    function update(s,info,dt){
      elapsed+=dt;wait-=dt;
      if(arrived&&(arrivalTime-=dt)<=0)arrived=null;
      if(elapsed>=30)hint='';
      const bucket=Math.min(6,Math.floor(elapsed/5));
      if(bucket>stored){stored=bucket;try{localStorage.setItem(key,String(5*bucket))}catch{}}
      if(wait>0)return hint;
      wait=.13;
      const p=s.position,active=info.active,flying=s.gear==='wingsuit';
      const jump=flying?null:upcoming(jumps,s,terrain.getHeight);
      trailName='';
      let lateral=42;
      for(const trail of terrain.trails||[]){
        const points=trail.points;
        if(p.z>points[0].z||p.z<points[points.length-1].z)continue;
        const spacing=points[0].z-points[1].z;
        const i=Math.min(points.length-2,Math.floor((points[0].z-p.z)/spacing)),a=points[i],b=points[i+1];
        const x=a.x+(b.x-a.x)*(p.z-a.z)/(b.z-a.z),d=Math.abs(x-p.x);
        if(d<lateral){lateral=d;trailName=trail.name}
      }
      let nearest=null,best=Infinity;
      for(const item of markers){
        if(flying!==!!item.flight)continue;
        const d=distance(item,p);if(d<best){best=d;nearest=item}
      }
      const target=active?.points[Math.min(info.gate,active.points.length-1)];
      if(waypoint&&distance(waypoint,p)<15&&Math.abs(p.y-terrain.getHeight(waypoint.x,waypoint.z))<24){
        arrived=waypoint;arrivalTime=2;waypoint=null;
      }
      const destination=waypoint||arrived;
      const approach=jump&&jump.distance<108,visible=target||destination||approach||best<(shown?100:82);
      if(!!visible!==shown){shown=!!visible;container.classList.toggle('visible',shown)}
      if(shown){
        const mark=target||destination||(approach?jump.point:nearest);
        const w=canvas.width,h=canvas.height;
        // Keep the approach marker in frame, even for a gate straight down the fall line.
        const markerScale=Math.min(1.1,(w/2-14)/Math.max(1,Math.abs(mark.x-p.x)),(h/2-14)/Math.max(1,Math.abs(mark.z-p.z)));
        // A waypoint may be on the far side of the mountain. Keep its bearing at
        // the edge of the chart instead of shrinking the local terrain to a dot.
        const zoom=destination&&!target?Math.max(.5,markerScale):markerScale;
        const rad=w/(2*zoom);
        ctx.fillStyle='#17342f';ctx.fillRect(0,0,w,h);
        ctx.drawImage(chart.map,chart.point(p.x-rad),chart.pointZ(p.z-h/(2*zoom)),2*rad*chart.scale,h/zoom*chart.scale,0,0,w,h);
        const px=w*.5+(mark.x-p.x)*markerScale,py=h*.5+(mark.z-p.z)*markerScale;
        if(destination&&!target){
          ctx.save();ctx.strokeStyle='#ffe19b';ctx.lineWidth=2;ctx.setLineDash([5,5]);
          ctx.beginPath();ctx.moveTo(w/2,h/2);ctx.lineTo(px,py);ctx.stroke();ctx.restore();
        }
        if(target){
          const start=active.points[info.gate-1],next=active.points[info.gate+1];
          ctx.strokeStyle=active.color;ctx.lineWidth=4;ctx.beginPath();
          for(const gate of [start,target,next]){
            if(gate)ctx.lineTo(w/2+(gate.x-p.x)*zoom,h/2+(gate.z-p.z)*zoom);
          }
          ctx.stroke();
          const half=Math.max(7,target.width*zoom);
          ctx.strokeStyle='#fffce4';ctx.lineWidth=3;ctx.beginPath();
          ctx.moveTo(px-half*target.rx,py-half*target.rz);ctx.lineTo(px+half*target.rx,py+half*target.rz);ctx.stroke();
        }
        ctx.strokeStyle='#edbf72';ctx.lineWidth=3;ctx.beginPath();ctx.arc(px,py,6,0,2*Math.PI);ctx.stroke();
        ctx.save();ctx.translate(w/2,h/2);ctx.rotate(travelDirection(s));ctx.fillStyle='#fff8dd';ctx.beginPath();ctx.moveTo(0,-11);ctx.lineTo(7,7);ctx.lineTo(0,4);ctx.lineTo(-7,7);ctx.closePath();ctx.fill();ctx.restore();
        ctx.fillStyle='#d1dccb';ctx.font='15px system-ui';ctx.fillText('N ↑',10,20);
        const lip=approach?jump.name+' · '+Math.round(jump.distance)+' m':'';
        if(target){
          caption.textContent=gateCue(s,active,info.gate)+(lip?'\n'+lip:'');
        }else if(destination){
          const guide=arrived?'已到达 · '+destination.name:
            arrowTo(s,destination)+' '+destination.name+' · '+Math.round(distance(destination,p))+' m';
          caption.textContent=guide+(lip?'\n'+lip:'');
        }else{
          caption.textContent=lip||nearest.name+' · '+(nearest.kind||'岔口');
        }
      }
      let action=s.gear;
      if(flying)action='flight';
      else if(!s.grounded)action='air';
      else if(approach&&s.gear!=='skate')action='jump';
      else if(s.gear==='ski'&&s.speed*3.6<28)action='pole';
      else if(s.gear==='snowboard'&&s.speed<4)action='push';
      if(elapsed<30&&hintState!==action){
        hintState=action;
        const touch=matchMedia('(any-pointer:coarse)').matches;
        if(s.gear==='wingsuit')hint=touch?'摇杆前推俯冲，后拉抬升，落地前点收翼':'W 俯冲，S 拉起，A / D 倾翼，按 1–4 收翼落地';
        else if(action==='air')hint=touch?'点花式并拨动摇杆，落地前松开收稳':'空中按 X 做特技，落地前收稳';
        else if(action==='jump')hint=touch?'按住蓄力，坡唇松开起跳，空中点花式':'长按空格蓄力，坡唇松开，空中用 X 配合方向键做特技';
        else if(action==='pole')hint=touch?'摇杆前推撑杖，左右拨动压刃':'按住 W 双杖撑雪，A / D 压刃转向';
        else if(s.gear==='skate')hint=touch?'摇杆前推蹬板，按住蓄力再松开做 Ollie':'按 W 蹬地，对准杆头蓄力并松开空格做 Ollie';
        else if(s.gear==='bike')hint=touch?'摇杆前推踩踏，进飞包前按住蓄力压车':'按 W 踩踏，进飞包前按住空格压车';
        else if(action==='push')hint=touch?'摇杆前推起步，左右拨动换刃':'按住 W 起步，A / D 切换脚尖刃和脚跟刃';
        else hint=touch?'摇杆左右拨动压刃，按住刹车减速':'A / D 换刃，按住 Shift 横板减速';
      }
      return hint;
    }
    return {update,reset,setWaypoint,get waypoint(){return waypoint},get trailName(){return trailName}};
  }
  globalThis.ValleyNav={create,buildSigns,landmarks,upcoming,gateCue};
})();
