/* The field guide uses the collision height field, downsampled solely for this relief. */
(() => {
  'use strict';
  const byId=id=>document.getElementById(id),clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  function relief(T,terrain){
    const extent=terrain.max-terrain.min,parts=144,step=extent/parts;
    const geometry=new T.PlaneGeometry(extent,extent,parts,parts);geometry.rotateX(-Math.PI/2);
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
          gl_FragColor=vec4(base,1.);
        }`
    });
    const surface=new T.Mesh(geometry,mat);
    const coords=[],index=[];
    for(let i=0;i<=parts;i++)coords.push([terrain.min+i*step,terrain.min]);
    for(let i=1;i<=parts;i++)coords.push([terrain.max,terrain.min+i*step]);
    for(let i=1;i<=parts;i++)coords.push([terrain.max-i*step,terrain.max]);
    for(let i=1;i<parts;i++)coords.push([terrain.min,terrain.max-i*step]);
    const rim=[];
    coords.forEach(([x,z],i)=>{rim.push(x,terrain.getHeight(x,z),z,x,-35,z);
      const a=i*2,b=(a+2)%(coords.length*2);index.push(a,b,a+1,b,b+1,a+1);});
    const sides=new T.BufferGeometry();sides.setAttribute('position',new T.Float32BufferAttribute(rim,3));sides.setIndex(index);
    const bevel=new T.Mesh(sides,new T.MeshBasicMaterial({color:0x536b59,side:T.DoubleSide,toneMapped:false}));
    return {surface,bevel};
  }
  function create(T,terrain,game,depart){
    const dialog=byId('atlas'),plate=byId('map-plate'),pins=byId('map-pins'),pointers=new Map();
    const routes=game.routes.map(r=>({id:r.id,name:r.name,route:r,spawn:r.spawn,color:r.color,detail:r.description}));
    function site(id,name,x,z,heading,detail){return {id,name,color:'#6c7662',spawn:{x,z,heading},detail}}
    function downhill(x,z){const n=terrain.getNormal(x,z);return Math.atan2(n.x,-n.z)}
    const peaks=[
      site('ridge','主雪脊',terrain.spawn.x,terrain.spawn.z,terrain.spawn.heading,'沿主谷下滑，可以直上桌台，也可以从两侧绕过。'),
      site('bowl','东侧雪碗',terrain.cirqueSpawn.x,terrain.cirqueSpawn.z,terrain.cirqueSpawn.heading,'从碗壁切入野雪，顺落坡方向出弯。'),
      site('west-peak','西侧山峰',-819,531,downhill(-819,531),'山脊向谷内收窄，可自行选择下山方向。'),
      site('east-peak','东侧山峰',679,629,downhill(679,629),'从高点向内横切，俯瞰整座雪谷。')
    ];
    const park=terrain.park;
    peaks.push(
      {id:'trailhead',name:'松针林道',color:'#b26743',spawn:{...park.bikeSpawn,gear:'bike'},detail:'沿泥土护墙出弯，经过木飞包和浅水碎石，一路骑进山脚。'},
      {id:'plaza',name:'山脚街区',color:'#af8939',spawn:{...park.skateSpawn,gear:'skate'},detail:'从街口蹬地，沿台阶扶手磨行，或转向碗池。'}
    );
    let scene,camera,surface,selected=peaks[0],custom=null,open=false,dirty=true,player={x:0,y:0,z:820};
    let yaw=2.84,tilt=.76,zoom=1,dragged=false,startX=0,startY=0,lastFocus;
    const mapFocus=new T.Vector3(0,350,0),temp=new T.Vector3(),ray=new T.Raycaster(),pick=new T.Vector2();
    function markDirty(){dirty=true}
    const all=[...routes,...peaks];
    const buttons=new Map(),pinButtons=new Map();
    const customPin=document.createElement('button');customPin.type='button';customPin.className='map-pin peak selected';customPin.setAttribute('aria-label','自选出发点');customPin.style.setProperty('--color','#ba5b37');
    customPin.innerHTML='<span>自选出发点</span>';customPin.hidden=true;pins.append(customPin);
    function select(item){
      selected=item;
      for(const [key,node] of buttons)node.setAttribute('aria-pressed',String(key===item.id));
      for(const [key,node] of pinButtons)node.classList.toggle('selected',key===item.id);
      customPin.hidden=item!==custom;
      byId('destination-name').textContent=item.name;
      byId('destination-height').textContent=Math.round(terrain.getHeight(item.spawn.x,item.spawn.z))+' m';
      byId('destination-detail').textContent=item.detail;dirty=true;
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
      for(const {route:r} of routes){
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
    function setupCamera(w,h){
      const a=w/Math.max(1,h),half=Math.max(1235,1500/a)/zoom;
      camera.left=-half*a;camera.right=half*a;camera.top=half;camera.bottom=-half;camera.updateProjectionMatrix();
      const r=4200*Math.cos(tilt);camera.position.set(r*Math.sin(yaw),mapFocus.y+4200*Math.sin(tilt),r*Math.cos(yaw));
      camera.lookAt(mapFocus);camera.updateMatrixWorld();
    }
    function project(node,item,w,h){
      const p=item.route?.points[0]||item.spawn;temp.set(p.x,terrain.getHeight(p.x,p.z)+12,p.z).project(camera);
      node.style.left=((temp.x+1)*w*.5)+'px';node.style.top=((1-temp.y)*h*.5)+'px';
    }
    function render(renderer){
      if(!open||!dirty)return;
      if(!scene)makeScene();
      const rect=plate.getBoundingClientRect(),w=rect.width,h=rect.height;if(w<2||h<2)return;
      setupCamera(w,h);
      renderer.setViewport(rect.left,renderer.domElement.clientHeight-rect.bottom,w,h);
      try{renderer.render(scene,camera)}finally{renderer.setViewport(0,0,renderer.domElement.clientWidth,renderer.domElement.clientHeight)}
      for(const item of all)project(pinButtons.get(item.id),item,w,h);
      project(byId('map-current'),{spawn:player},w,h);
      if(custom)project(customPin,custom,w,h);
      const metersPerPixel=(camera.right-camera.left)/w;
      // North follows -Z, as in the skier's world. Project that direction onto the printed sheet.
      byId('map-compass').style.setProperty('--north',Math.atan2(Math.sin(yaw),Math.cos(yaw)*Math.sin(tilt))+'rad');
      const length=[50,100,200,500,1000].reduce((a,b)=>Math.abs(b/metersPerPixel-56)<Math.abs(a/metersPerPixel-56)?b:a);
      byId('map-scale-read').textContent=length+' m';byId('map-scale-read').previousElementSibling.style.width=(length/metersPerPixel)+'px';dirty=false;
    }
    function show(state){
      open=true;lastFocus=document.activeElement;player=Object.assign({},state.position);dialog.hidden=false;
      for(const item of routes){
        const best=game.best(item.id);buttons.get(item.id).querySelector('small').textContent=best?(item.route.kind==='tricks'?best.points+' 分':best.time.toFixed(1)+' s'):'';
      }
      select(selected);byId('atlas-close').focus({preventScroll:true});dirty=true;
    }
    function hide(){
      open=false;dialog.hidden=true;pointers.clear();if(lastFocus?.isConnected&&lastFocus!==document.body)lastFocus.focus({preventScroll:true});else byId('slope').focus({preventScroll:true});
    }
    function chooseTerrain(e){
      if(!scene)return;
      const rect=plate.getBoundingClientRect();setupCamera(rect.width,rect.height);
      pick.set((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2);
      ray.setFromCamera(pick,camera);const hits=ray.intersectObject(surface);
      if(!hits.length)return;
      const x=clamp(hits[0].point.x,terrain.min+5,terrain.max-5),z=clamp(hits[0].point.z,terrain.min+5,terrain.max-5);
      custom=site('custom','自选出发点',x,z,downhill(x,z),'从选中的雪面出发，板头朝向当地落坡方向。');select(custom);
    }
    const distance=()=>{const [a,b]=pointers.values();return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0};
    function scale(value){zoom=clamp(value,.72,2.8);dirty=true}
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
    byId('zoom-in').onclick=()=>scale(zoom*1.25);byId('zoom-out').onclick=()=>scale(zoom/1.25);
    byId('depart-button').onclick=()=>depart(selected.spawn);new ResizeObserver(markDirty).observe(plate);
    return {show,hide,render,markDirty,get isOpen(){return open}};
  }
  globalThis.ValleyMap={create};
})();
