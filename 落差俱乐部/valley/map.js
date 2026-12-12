/* The field guide uses the collision height field, downsampled solely for this relief. */
(() => {
  'use strict';
  if(typeof require==='function'&&!globalThis.ValleyAdventure)require('./adventure.js');
  const byId=id=>document.getElementById(id),clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  const gearLabels={ski:'双板',snowboard:'单板',bike:'山地车',skate:'滑板',horse:'骑马',surf:'冲浪',climb:'攀岩',wingsuit:'翼装'};
  const terrainLabels={groomed:'压雪道',powder:'粉雪',rock:'岩坡',dirt:'林道',concrete:'街区'};
  function departure(item,gear,terrain){
    const point=item.spawn,surface=terrain.getSurfaceType(point.x,point.z);
    // Snow challenges accept either stance. Never silently carry a wingsuit down to a street or a station.
    if(!item.route&&ValleySurf.water(point.x,point.z))return {...ValleySurf.spawn};
    if(!item.route&&ValleyCrag.contains(point.x,point.z))return {...ValleyCrag.spawn};
    let next=point.gear;
    if(!next&&!item.route){
      if(surface==='concrete')next='skate';
      if(surface==='dirt')next='bike';
    }
    if(!next||next==='ski')next=gear==='snowboard'?'snowboard':'ski';
    return {...point,gear:next};
  }
  function itinerary(item,gear,terrain){
    const point=departure(item,gear,terrain),route=item.route;
    if(ValleyAdventure.locations[point.gear])return [gearLabels[point.gear],ValleyAdventure.tours[point.gear].label];
    if(!route){
      const normal=terrain.getNormal(point.x,point.z);
      const grade=Math.round(Math.acos(clamp(normal.y,0,1))*180/Math.PI);
      return [gearLabels[point.gear],terrainLabels[terrain.getSurfaceType(point.x,point.z)],'坡度 '+grade+'°'];
    }
    const start=route.points[0],finish=route.points.at(-1);
    const drop=Math.round(terrain.getHeight(start.x,start.z)-terrain.getHeight(finish.x,finish.z));
    return [gearLabels[point.gear],Math.round(route.length)+' m', '落差 '+drop+' m',route.points.length+' 道门'];
  }
  function relief(T,terrain){
    const extent=terrain.max-terrain.min,zMin=terrain.minZ??terrain.min,zMax=terrain.maxZ??terrain.max;
    const depth=zMax-zMin,parts=144,step=extent/parts,rows=Math.round(depth/step);
    const geometry=new T.PlaneGeometry(extent,depth,parts,rows);geometry.rotateX(-Math.PI/2);geometry.translate(0,0,(zMin+zMax)/2);
    const p=geometry.attributes.position;
    for(let i=0;i<p.count;i++)p.setY(i,terrain.getHeight(p.getX(i),p.getZ(i)));
    geometry.computeVertexNormals();
    const mat=new T.ShaderMaterial({
      vertexShader:`varying vec3 pos,nrm;void main(){pos=position;nrm=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec3 pos,nrm;
        float line(float period){float k=pos.y/period;float a=clamp(fwidth(k),.003,.45);float d=abs(fract(k+.5)-.5);return (1.-smoothstep(0.,a*1.05,d))*(1.-smoothstep(.15,.55,a));}
        void main(){vec3 n=normalize(nrm);
          vec3 base=mix(vec3(.31,.46,.37),vec3(.81,.82,.69),smoothstep(0.,710.,pos.y));
          base=mix(base,vec3(.91,.88,.73),.60*smoothstep(380.,850.,pos.y)*smoothstep(.59,.94,n.y));
          float sun=dot(n,normalize(vec3(-.62,.70,-.47)));base*=.67+.39*sun;
          base*=1.-.10*line(20.)-.22*line(100.);
          vec2 lake=(pos.xz-vec2(672.,-580.))/vec2(192.,239.);
          float shore=length(lake)+.025*sin(.04*pos.x+.045*pos.z);
          base=mix(base,mix(vec3(.20,.48,.53),vec3(.39,.73,.74),smoothstep(.68,.98,shore)),1.-smoothstep(.973,1.008,shore));
          gl_FragColor=vec4(base,1.);
        }`
    });
    const surface=new T.Mesh(geometry,mat);
    const coords=[],index=[];
    for(let i=0;i<=parts;i++)coords.push([terrain.min+i*step,zMin]);
    for(let i=1;i<=rows;i++)coords.push([terrain.max,zMin+i*step]);
    for(let i=1;i<=parts;i++)coords.push([terrain.max-i*step,zMax]);
    for(let i=1;i<rows;i++)coords.push([terrain.min,zMax-i*step]);
    const rim=[];
    coords.forEach(([x,z],i)=>{rim.push(x,terrain.getHeight(x,z),z,x,-35,z);
      const a=i*2,b=(a+2)%(coords.length*2);index.push(a,b,a+1,b,b+1,a+1);});
    const sides=new T.BufferGeometry();sides.setAttribute('position',new T.Float32BufferAttribute(rim,3));sides.setIndex(index);
    const bevel=new T.Mesh(sides,new T.MeshBasicMaterial({color:0x536b59,side:T.DoubleSide,toneMapped:false}));
    return {surface,bevel};
  }
  function create(T,terrain,game,depart,navigation){
    const dialog=byId('atlas'),plate=byId('map-plate'),pins=byId('map-pins'),pointers=new Map();
    const routes=game.routes.map(r=>({id:r.id,name:r.name,route:r,spawn:r.spawn,color:r.color,detail:r.description}));
    function site(id,name,x,z,heading,detail,gear='ski'){return {id,name,color:'#6c7662',spawn:{x,z,heading,gear},detail}}
    function downhill(x,z){const n=terrain.getNormal(x,z);return Math.atan2(n.x,-n.z)}
    const park=terrain.park,zMin=terrain.minZ??terrain.min,zMax=terrain.maxZ??terrain.max;
    const peaks=terrain.peaks.map((p,i)=>site(p.id,p.name,p.x,p.z,p.heading,['沿雪冠大道穿过山鞍，一路下到镇底。','横切入冰斗，沿支线重新汇入主谷。','沿风切峡下行，在旧双台前汇入雪冠大道。'][i]));
    const features=[
      ...ValleyAdventure.ids.map(id=>({id,name:gearLabels[id]+' · '+ValleyAdventure.tours[id].place,
        color:'#258880',spawn:ValleyAdventure.locations[id].spawn,detail:ValleyAdventure.tours[id].keys})),
      site('clock','时钟车站',28,-851,-.08,'锯木场老站的钟楼和沿街店铺。','skate'),
      site('quay','东埠客运街',208,-884,-.11,'沿东埠散步街滑向车站。','skate'),
      site('ridge','旧雪脊双台',terrain.spawn.x,terrain.spawn.z,terrain.spawn.heading,'青线标出两座桌台的坡唇。'),
      site('bowl','东侧雪碗',terrain.cirqueSpawn.x,terrain.cirqueSpawn.z,terrain.cirqueSpawn.heading,'从碗壁切入野雪，顺落坡方向出弯。'),
      ...terrain.trails.map(trail=>{
        const z={boulevard:2180,cirques:1950,freestyle:1280,gorge:2210}[trail.id];
        const i=trail.points.reduce((best,p,i,list)=>Math.abs(p.z-z)<Math.abs(list[best].z-z)?i:best,0);
        const p=trail.points[i],next=trail.points[Math.min(i+1,trail.points.length-1)];
        return {...site('branch-'+trail.id,trail.name,p.x,p.z,Math.atan2(next.x-p.x,p.z-next.z),'沿图上的支线下坡，可在鞍部换线。'),color:trail.color,path:trail.points.slice(i)};
      }),
      site('snowpark','雪上双杆',park.snowRails[0].points[0].x,park.snowRails[0].points[0].z+49,0,'从引道蓄力起跳，压上宽箱或下倾铁杆，再用 A / D 纠正平衡。'),
      site('halfpipe','U 型雪槽',park.halfpipe.x,park.halfpipe.z+park.halfpipe.length*.45,0,'横切槽壁起跳，松开翻转键收平，再落回槽内。'),
      {id:'trailhead',name:'栈桥长林道',color:'#b26743',spawn:{...park.forestSpawn,gear:'bike'},path:park.forestGuide.filter(p=>p.z<=park.forestSpawn.z),detail:'沿林道压过护墙、木飞包与栈桥。'},
      {id:'bowl-west',name:'站前浅碗',color:'#977042',spawn:{x:park.bowl.x,z:park.bowl.z+park.bowl.rz+3,heading:0,gear:'skate'},detail:'从碗口滑下，顺弧面加速，在对侧碗唇起跳。'},
      {id:'eastplaza',name:'东埠双层广场',color:'#aa7c59',spawn:{x:185,z:-748,heading:0,gear:'skate'},detail:'磨过东埠连续扶手，再转向东侧深碗。'},
      {id:'eastbowl',name:'东埠深碗',color:'#997156',spawn:{x:park.secondBowl.x,z:park.secondBowl.z+park.secondBowl.rz+3,heading:0,gear:'skate'},detail:'从碗唇滑入，借对侧弧面起跳。'},
      {id:'plaza',name:'山脚街区',color:'#af8939',spawn:{...park.skateSpawn,gear:'skate'},detail:'连接台阶、磨杆和碗池，落地轻点 S 用 Manual 接下一招。'}
    ];
    const stations=ValleyCableway.stations(terrain);
    for(const station of stations.filter(s=>!s.terminal)){
      features.push({...site('lift-'+station.id,station.name,station.x,station.z,station.heading||0,'到站点乘车提示或按 F 上车，再按一次直达雪冠峰。',null),color:'#527a88',path:stations.slice(stations.indexOf(station))});
    }
    peaks.push(...features);
    let scene,camera,surface,selected=peaks[0],custom=null,open=false,dirty=true,player={x:0,y:0,z:820};
    let gear='ski',retryPoint=null;
    let yaw=2.84,tilt=.76,zoom=1,dragged=false,startX=0,startY=0,lastFocus;
    const mapFocus=new T.Vector3(0,460,(zMax+zMin)/2),temp=new T.Vector3(),ray=new T.Raycaster(),pick=new T.Vector2();
    const profile=document.createElement('div');
    profile.className='route-summary';
    byId('destination-detail').before(profile);
    byId('destination-name').setAttribute('aria-live','polite');
    const sidebar=dialog.querySelector('.atlas-side'),index=document.createElement('div');
    index.className='atlas-index';
    const departPanel=sidebar.querySelector('.depart');
    index.append(...sidebar.querySelectorAll('h2,#route-list,#peak-list,.atlas-conditions,.atlas-fitting-tools'));
    sidebar.insertBefore(index,departPanel);
    const trace=document.createElement('canvas'),ink=trace.getContext('2d');
    trace.className='map-trace';trace.setAttribute('aria-hidden','true');pins.before(trace);
    function mapButton(id,label,title,action){
      const button=document.createElement('button');
      button.type='button';button.id=id;button.textContent=label;button.title=title;
      button.addEventListener('click',action);return button;
    }
    const shortcuts=document.createElement('nav');
    shortcuts.className='atlas-sections';shortcuts.setAttribute('aria-label','跳转到山图分区');
    for(const [id,label,target] of [
      ['map-races','挑战',byId('route-list')],['map-sites','自由',byId('peak-list')],
      ['map-settings','天气',index.querySelector('.atlas-conditions')]
    ]){
      shortcuts.append(mapButton(id,label,'跳转到'+label,()=>{
        index.scrollTop+=target.getBoundingClientRect().top-index.getBoundingClientRect().top-5;
        target.querySelector('button,select')?.focus({preventScroll:true});
      }));
    }
    sidebar.insertBefore(shortcuts,index);
    const retry=mapButton('map-retry','重回起点','重回本次出发点 (R)',()=>depart(retryPoint));
    byId('atlas-close').before(retry);
    const controls=plate.querySelector('.map-zoom');
    controls.prepend(mapButton('map-locate','定位','放大当前位置',()=>centerOn(player,2.1)),
      mapButton('map-overview','全景','重置旋转和缩放 (0)',overview));
    function destination(item){return item.route?.points[0]||item.spawn}
    function guiding(item){
      const target=navigation?.waypoint;
      return target&&target.id===item.id&&target.x===destination(item).x&&target.z===destination(item).z;
    }
    const guide=mapButton('map-guide-to','导航','在小地图上显示直线方向和距离，继续当前滑行',()=>{
      const point=destination(selected);
      navigation.setWaypoint(guiding(selected)?null:{id:selected.id,x:point.x,z:point.z,name:selected.name});
      byId('atlas-close').click();
    });
    if(navigation){
      const actions=document.createElement('div'),launch=byId('depart-button');
      actions.className='map-actions';
      launch.before(actions);actions.append(launch,guide);
    }
    dialog.querySelector('.map-guide').textContent='拖动旋转 · 双指或滚轮缩放 · 点选地形';
    plate.setAttribute('aria-label','三维山图，方向键旋转，加减键缩放，0 恢复全景，回车从选中位置出发。');
    function markDirty(){dirty=true}
    const all=[...routes,...peaks];
    const buttons=new Map(),pinButtons=new Map();
    const customPin=document.createElement('button');customPin.type='button';customPin.className='map-pin peak selected';customPin.setAttribute('aria-label','自选出发点');customPin.style.setProperty('--color','#ba5b37');
    customPin.innerHTML='<span>自选出发点</span>';customPin.hidden=true;pins.append(customPin);
    function select(item,reframe=true){
      guide.disabled=!!ValleyAdventure.locations[gear];
      selected=item;
      for(const [key,node] of buttons)node.setAttribute('aria-pressed',String(key===item.id));
      for(const [key,node] of pinButtons)node.classList.toggle('selected',key===item.id);
      customPin.hidden=item!==custom;
      guide.textContent=guide.disabled?'场地模式':guiding(item)?'取消导航':'导航';
      guide.title=guiding(item)?'清除小地图上的目的地':'在小地图上显示直线方向和距离，继续当前滑行';
      byId('destination-name').textContent=item.name;
      byId('destination-height').textContent=Math.round(item.spawn.gear==='surf'?ValleySurf.level:terrain.getHeight(item.spawn.x,item.spawn.z))+' m';
      profile.replaceChildren(...itinerary(item,gear,terrain).map(label=>{
        const value=document.createElement('span');value.textContent=label;return value;
      }));
      byId('destination-detail').textContent=item.detail;dirty=true;
      if(reframe&&zoom>1)centerOn(item.spawn,zoom);
    }
    for(const item of all){
      const route=item.route,btn=document.createElement('button');btn.type='button';btn.className=route?'route-link':'peak-link';
      if(route){const swatch=document.createElement('i');swatch.style.setProperty('--color',item.color);btn.append(swatch)}
      btn.append(document.createTextNode(item.name));if(route)btn.append(document.createElement('small'));
      btn.addEventListener('click',()=>select(item));buttons.set(item.id,btn);byId(route?'route-list':'peak-list').append(btn);
      const pin=document.createElement('button');pin.type='button';pin.className='map-pin'+(route?'':' peak');
      pin.style.setProperty('--color',item.color);pin.setAttribute('aria-label',item.name);
      const name=document.createElement('span');name.textContent=item.name;pin.append(name);
      pin.addEventListener('click',()=>select(item));pinButtons.set(item.id,pin);pins.append(pin);
    }
    function makeScene(){
      scene=new T.Scene();scene.background=new T.Color(0xebe9de);
      camera=new T.OrthographicCamera(-1400,1400,1400,-1400,1,11000);
      const land=relief(T,terrain);surface=land.surface;scene.add(surface,land.bevel);
      const lines=[...terrain.trails,{color:'#977859',points:park.forestGuide},...routes.map(entry=>entry.route)];
      lines.push({color:'#688e97',points:stations});
      for(const r of lines){
        const samples=r.points,spine=[];
        for(let i=1;i<samples.length;i++){
          const a=samples[i-1],b=samples[i],n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/7));
          for(let j=i===1?0:1;j<=n;j++){const t=j/n;spine.push({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t})}
        }
        for(const [width,color,order] of [[7.8,0x324638,1],[5.2,r.color,2]]){
          const vertices=[],indices=[];
          spine.forEach((p,i)=>{
            const a=spine[Math.max(0,i-1)],b=spine[Math.min(spine.length-1,i+1)];
            const dx=b.x-a.x,dz=b.z-a.z,inv=width/Math.hypot(dx,dz);
            for(const sign of [-1,1]){
              const x=p.x-sign*dz*inv,z=p.z+sign*dx*inv;vertices.push(x,terrain.getHeight(x,z)+6,z);
            }
            if(i){const k=i*2;indices.push(k-2,k-1,k,k-1,k+1,k)}
          });
          const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(indices);
          const stroke=new T.Mesh(g,new T.MeshBasicMaterial({color,toneMapped:false,side:T.DoubleSide,depthTest:false,depthWrite:false}));
          stroke.renderOrder=order;scene.add(stroke);
        }
      }
    }
    function centerOn(point,nextZoom){
      mapFocus.set(point.x,terrain.getHeight(point.x,point.z),point.z);
      scale(nextZoom);
    }
    function overview(){
      mapFocus.set(0,460,(zMax+zMin)/2);
      yaw=2.84;tilt=.76;scale(1);
    }
    function setupCamera(w,h){
      const a=w/Math.max(1,h),half=Math.max((zMax-zMin)*.53,Math.max(1540,(zMax-zMin)*.56)/a)/zoom;
      camera.left=-half*a;camera.right=half*a;camera.top=half;camera.bottom=-half;camera.updateProjectionMatrix();
      const r=5800*Math.cos(tilt);camera.position.set(mapFocus.x+r*Math.sin(yaw),mapFocus.y+5800*Math.sin(tilt),mapFocus.z+r*Math.cos(yaw));
      camera.lookAt(mapFocus);camera.updateMatrixWorld();
    }
    function screen(p,w,h){
      temp.set(p.x,terrain.getHeight(p.x,p.z)+12,p.z).project(camera);
      return {x:(temp.x+1)*w*.5,y:(1-temp.y)*h*.5};
    }
    function project(node,item,w,h){
      const pos=screen(destination(item),w,h);
      node.style.left=pos.x+'px';node.style.top=pos.y+'px';
      node.classList.toggle('label-left',pos.x>w*.62);
      node.tabIndex=pos.x<0||pos.x>w||pos.y<0||pos.y>h?-1:0;
      return pos;
    }
    function drawTrace(w,h){
      const dpr=Math.min(window.devicePixelRatio||1,2);
      if(trace.width!==Math.round(w*dpr)||trace.height!==Math.round(h*dpr)){
        trace.width=Math.round(w*dpr);trace.height=Math.round(h*dpr);
      }
      ink.setTransform(dpr,0,0,dpr,0,0);ink.clearRect(0,0,w,h);
      const path=selected.route?.points||selected.path;
      if(!path)return;
      const points=path.map(p=>screen(p,w,h));
      ink.lineCap='round';ink.lineJoin='round';ink.beginPath();
      for(const p of points)ink.lineTo(p.x,p.y);
      for(const [width,color] of [[7,'#fffbea'],[5,'#234438'],[3,selected.color]]){
        ink.lineWidth=width;ink.strokeStyle=color;ink.stroke();
      }
      if(selected.route){
        ink.lineWidth=1.4;ink.strokeStyle='#283f34';ink.fillStyle='#fffbed';
        for(const p of points.slice(1,-1)){
          ink.beginPath();ink.arc(p.x,p.y,2.6,0,Math.PI*2);ink.fill();ink.stroke();
        }
      }
      const end=points.at(-1);
      ink.fillStyle='#203e30';ink.strokeStyle='#fffbea';ink.lineWidth=1.5;
      ink.beginPath();ink.arc(end.x,end.y,5,0,Math.PI*2);ink.fill();ink.stroke();
    }
    function placeLabels(w,h){
      const current=byId('map-current'),pos=project(current,{spawn:player},w,h);
      current.removeAttribute('tabindex');
      const taken=[{x:pos.x+(pos.x>w*.62?-9:-61),y:pos.y-11,w:70,h:22}];
      const anchors=['crown','needle','west','branch-boulevard','halfpipe','ridge','lift-snowline-lift','eastplaza'];
      const ordered=[selected,...all.filter(item=>item!==selected)];
      for(const item of ordered){
        const pin=item===custom?customPin:pinButtons.get(item.id);
        const point=project(pin,item,w,h);
        const labelWidth=item.name.length*12+15,left=point.x>w*.62;
        const box={x:point.x+(left?-labelWidth-12:12),y:point.y-12,w:labelWidth,h:24};
        const free=box.x>4&&box.x+box.w<w-4&&box.y>2&&box.y+box.h<h-45&&
          !taken.some(other=>box.x<other.x+other.w&&box.x+box.w>other.x&&box.y<other.y+other.h&&box.y+box.h>other.y);
        const label=item===selected||free&&(anchors.includes(item.id)||item.route&&zoom>1.25);
        pin.classList.toggle('labelled',!!label);
        if(label)taken.push(box);
      }
    }
    function render(renderer){
      if(!open||!dirty)return;
      if(!scene)makeScene();
      const rect=plate.getBoundingClientRect(),w=rect.width,h=rect.height;if(w<2||h<2)return;
      setupCamera(w,h);
      renderer.setViewport(rect.left,renderer.domElement.clientHeight-rect.bottom,w,h);
      try{renderer.render(scene,camera)}finally{renderer.setViewport(0,0,renderer.domElement.clientWidth,renderer.domElement.clientHeight)}
      drawTrace(w,h);placeLabels(w,h);
      const metersPerPixel=(camera.right-camera.left)/w;
      // North follows -Z, as in the skier's world. Project that direction onto the printed sheet.
      byId('map-compass').style.setProperty('--north',Math.atan2(Math.sin(yaw),Math.cos(yaw)*Math.sin(tilt))+'rad');
      const length=[50,100,200,500,1000].reduce((a,b)=>Math.abs(b/metersPerPixel-56)<Math.abs(a/metersPerPixel-56)?b:a);
      byId('map-scale-read').textContent=length+' m';byId('map-scale-read').previousElementSibling.style.width=(length/metersPerPixel)+'px';dirty=false;
    }
    function show(state,drop){
      open=true;lastFocus=document.activeElement;player=Object.assign({},state.position);dialog.hidden=false;
      gear=state.gear;
      // Lessons reserve the chart area for step-by-step instruction.
      guide.hidden=byId('lesson-hud')?.hidden===false||!!drop?.invitation;
      const lastLine=game.info.active||game.info.result?.route;
      const restart=lastLine&&routes.find(r=>r.id===lastLine.id);
      retryPoint=restart?departure(restart,gear,terrain):drop;
      retry.hidden=!retryPoint;
      retry.textContent=restart?'重跑本线':'回到起点';
      retry.title=(restart?'重跑'+restart.name:'回到本次出发点')+' (R)';
      for(const item of routes){
        const best=game.best(item.id),tricks=item.route.kind==='tricks';
        const score=buttons.get(item.id).querySelector('small');
        score.textContent=best?(tricks?best.points+' 分':best.time.toFixed(2)+' s'):(tricks?'技巧':'竞速');
        score.title=best?'本机最佳':'挑战类型';
      }
      const sameStart=item=>item.spawn.x===drop.x&&item.spawn.z===drop.z&&item.spawn.heading===drop.heading;
      const start=drop&&(sameStart(selected)?selected:all.find(sameStart));
      const waypoint=navigation?.waypoint;
      if(waypoint?.id==='custom')custom=customSite(waypoint.x,waypoint.z);
      const guidingTo=waypoint&&(waypoint.id==='custom'?custom:all.find(guiding));
      overview();select(guidingTo||restart||start||selected,false);
      index.scrollTop=0;
      const row=buttons.get(selected.id);
      if(row&&selected!==peaks[0]&&row.getBoundingClientRect().bottom>index.getBoundingClientRect().bottom){
        index.scrollTop=row.getBoundingClientRect().top-index.getBoundingClientRect().top-index.clientHeight*.4;
      }
      byId('atlas-close').focus({preventScroll:true});dirty=true;
    }
    function hide(){
      open=false;dialog.hidden=true;pointers.clear();if(lastFocus?.isConnected&&lastFocus!==document.body)lastFocus.focus({preventScroll:true});else byId('slope').focus({preventScroll:true});
    }
    function customSite(x,z){
      return site('custom','自选出发点',x,z,downhill(x,z),'从选中的位置顺坡出发，装备按地表匹配。',null);
    }
    function chooseTerrain(e){
      if(!scene)return;
      const rect=plate.getBoundingClientRect();setupCamera(rect.width,rect.height);
      pick.set((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2);
      ray.setFromCamera(pick,camera);const hits=ray.intersectObject(surface);
      if(!hits.length)return;
      const x=clamp(hits[0].point.x,terrain.min+5,terrain.max-5),z=clamp(hits[0].point.z,zMin+5,zMax-5);
      custom=customSite(x,z);select(custom,false);
    }
    const distance=()=>{const [a,b]=pointers.values();return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0};
    function scale(value){
      zoom=clamp(value,.72,4.8);
      if(zoom<=1)mapFocus.set(0,460,(zMax+zMin)/2);
      dirty=true;
    }
    plate.addEventListener('pointerdown',e=>{
      if(e.target.closest('button'))return;plate.focus({preventScroll:true});plate.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===1){startX=e.clientX;startY=e.clientY;dragged=false}else dragged=true;
    });
    plate.addEventListener('pointermove',e=>{
      const p=pointers.get(e.pointerId);if(!p)return;
      const old=distance(),dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
      if(!dragged&&Math.hypot(e.clientX-startX,e.clientY-startY)>4)dragged=true;
      if(pointers.size===2){if(old>4)scale(zoom*distance()/old)}
      else if(dragged){yaw-=dx*.008;tilt=clamp(tilt+dy*.006,.29,1.41);dirty=true}
    });
    plate.addEventListener('pointerup',e=>{if(!pointers.has(e.pointerId))return;pointers.delete(e.pointerId);if(!dragged)chooseTerrain(e)});
    plate.addEventListener('pointercancel',e=>pointers.delete(e.pointerId));
    plate.addEventListener('wheel',e=>{e.preventDefault();scale(zoom*Math.exp(-clamp(e.deltaY,-160,160)*.0025))},{passive:false});
    plate.addEventListener('keydown',e=>{
      const changes={ArrowLeft:()=>yaw-=.13,ArrowRight:()=>yaw+=.13,ArrowUp:()=>tilt=clamp(tilt+.09,.29,1.41),ArrowDown:()=>tilt=clamp(tilt-.09,.29,1.41),'+':()=>scale(zoom*1.14),'=':()=>scale(zoom*1.14),'-':()=>scale(zoom/1.14)};
      if(changes[e.key]){e.preventDefault();changes[e.key]();dirty=true}
    });
    dialog.addEventListener('keydown',e=>{
      if(!open||e.defaultPrevented||e.altKey||e.metaKey||e.ctrlKey||e.target.closest('input,select'))return;
      if(e.code==='KeyR'&&retryPoint){e.preventDefault();e.stopPropagation();if(!e.repeat)retry.click()}
      if(e.key==='0'){e.preventDefault();overview()}
      if(e.key==='Enter'&&e.target===plate){e.preventDefault();if(!e.repeat)byId('depart-button').click()}
    });
    byId('zoom-in').onclick=()=>centerOn(selected.spawn,zoom*1.25);byId('zoom-out').onclick=()=>scale(zoom/1.25);
    byId('depart-button').onclick=()=>depart(departure(selected,gear,terrain));new ResizeObserver(markDirty).observe(plate);
    return {show,hide,render,markDirty,get isOpen(){return open}};
  }
  globalThis.ValleyMap={create,departure,itinerary};
})();
