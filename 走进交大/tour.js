(() => {
'use strict';
const T=THREE, el=id=>document.getElementById(id);
const root=el('tour'), stage=el('world'), overview=el('overview');
const campuses={
  xuhui:{name:'徐汇校区',title:'华山路与大草坪',line:'华山路老校门 → 入口花园 → 大草坪与老图书馆',zone:[59,44,22,20],make:window.buildXuhui},
  minhang:{name:'闵行校区',title:'思源门与思源湖',line:'东川路思源门 → 校门桥 → 仰思坪与思源湖南岸',zone:[14.4,59,9.7,30],make:window.buildMinhang}
};
const scenes=new Map();
const camera=new T.PerspectiveCamera(47,1,.12,1900);
let renderer,daylight,active=null,world=null,clay=false,playing=false,dirty=true,lastTime=0,showing=true;
let pin=0,progress=0,mode='station',orbitPoint=new T.Vector3(),orbitRadius=10,yaw=0,pitch=0;
let walkYaw=0,walkPitch=0, walkOffset=0,drag=null,lastFrame=0;
const pointers=new Map();
let pinchDistance=0,pinched=false;
let atmosphere;
const campusIrradiance=window.loadCampusHDR(T).catch(()=>null);
window.addEventListener('surface-loaded',()=>{dirty=true});
function makeSky(){
  if(!atmosphere){
    atmosphere=new T.TextureLoader().load(window.daylightPanorama,()=>{dirty=true;});
    atmosphere.colorSpace=T.SRGBColorSpace;atmosphere.wrapS=T.RepeatWrapping;
  }
  const m=new T.ShaderMaterial({uniforms:{panorama:{value:atmosphere}},side:T.BackSide,depthWrite:false,depthTest:false,
    vertexShader:'varying vec3 ray;varying float azimuth;void main(){ray=position;azimuth=uv.x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 ray;varying float azimuth;uniform sampler2D panorama;
    void main(){vec3 d=normalize(ray);vec2 uv=vec2(azimuth+.03, .5+asin(max(.012,d.y))*.31830989);
      vec3 sky=texture2D(panorama,uv).rgb;
      vec3 col=mix(vec3(.64,.71,.734),sky,.87*smoothstep(-.03,.13,d.y));
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`});
  const sky=new T.Mesh(new T.SphereGeometry(800,32,24),m);sky.frustumCulled=false;sky.renderOrder=-1000;return sky;
}
function init(){
  if(renderer)return;
  renderer=new T.WebGLRenderer({canvas:stage,antialias:true,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.55));
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.02;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
  daylight=createDaylightPass(T,renderer);
}
function instanceCommon(group){
  group.updateMatrixWorld(true);const bins=new Map();
  group.traverse(o=>{
    if(!o.isMesh||o.isInstancedMesh||o.isSkinnedMesh||Array.isArray(o.material)||o.material.transparent||o.matrixWorld.determinant()<0||!o.visible)return;
    // Preserve hidden subtrees and objects which explicitly opt in to motion.
    for(let p=o;p&&p!==group;p=p.parent){if(!p.visible||p.userData.dynamic)return;}
    const matrix=o.matrixWorld.elements;
    const key=[o.geometry.uuid,o.material.uuid,o.castShadow,o.receiveShadow,o.renderOrder,Math.floor(matrix[12]/55),Math.floor(matrix[14]/55)].join(':');
    if(!bins.has(key))bins.set(key,[]);bins.get(key).push(o);
  });
  for(const list of bins.values()){
    if(list.length<3)continue;
    const first=list[0],batch=new T.InstancedMesh(first.geometry,first.material,list.length);
    batch.castShadow=first.castShadow;batch.receiveShadow=first.receiveShadow;batch.renderOrder=first.renderOrder;
    list.forEach((o,i)=>{batch.setMatrixAt(i,o.matrixWorld);o.removeFromParent();});
    group.add(batch);
  }
  // Bake the remaining small static components by neighbourhood and surface.
  // This keeps carved stone and tile mouldings without a draw call per detail.
  const solids=new Map(),here=new T.Vector3();
  group.traverse(o=>{
    if(!o.isMesh||o.isInstancedMesh||o.isSkinnedMesh||Array.isArray(o.material)||o.material.transparent||o.material.isShaderMaterial)return;
    if(o.onBeforeRender!==T.Object3D.prototype.onBeforeRender||o.geometry.morphAttributes.position?.length)return;
    for(let p=o;p&&p!==group;p=p.parent)if(!p.visible||p.userData.dynamic)return;
    const geo=o.geometry, pos=geo.attributes.position;
    if(!pos||pos.count>10000||!geo.attributes.normal||geo.drawRange.count!==Infinity)return;
    here.setFromMatrixPosition(o.matrixWorld);
    const key=[o.material.uuid,o.castShadow,o.receiveShadow,o.renderOrder,Math.floor(here.x/40),Math.floor(here.z/40),!!geo.attributes.uv,!!geo.attributes.color].join(':');
    if(!solids.has(key))solids.set(key,[]);solids.get(key).push(o);
  });
  const vec=new T.Vector3(),nm=new T.Matrix3();
  for(const list of solids.values()){
    if(list.length<3)continue;
    const positions=[],normals=[],uv=[],colors=[],indices=[];
    for(const o of list){
      const g=o.geometry,attrs=g.attributes,base=positions.length/3,m=o.matrixWorld;nm.getNormalMatrix(m);
      for(let j=0;j<attrs.position.count;j++){
        vec.fromBufferAttribute(attrs.position,j).applyMatrix4(m);positions.push(vec.x,vec.y,vec.z);
        vec.fromBufferAttribute(attrs.normal,j).applyNormalMatrix(nm);normals.push(vec.x,vec.y,vec.z);
        if(attrs.uv)uv.push(attrs.uv.getX(j),attrs.uv.getY(j));
        if(attrs.color)colors.push(attrs.color.getX(j),attrs.color.getY(j),attrs.color.getZ(j));
      }
      const n=g.index?.count??attrs.position.count,flip=m.determinant()<0;
      for(let j=0;j<n;j+=3){
        const a=g.index?g.index.getX(j):j,b=g.index?g.index.getX(j+1):j+1,c=g.index?g.index.getX(j+2):j+2;
        indices.push(base+a,base+(flip?c:b),base+(flip?b:c));
      }
      o.removeFromParent();
    }
    const geom=new T.BufferGeometry();geom.setIndex(indices);geom.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geom.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    if(uv.length)geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    if(colors.length)geom.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    const o=new T.Mesh(geom,list[0].material);o.castShadow=list[0].castShadow;o.receiveShadow=list[0].receiveShadow;o.renderOrder=list[0].renderOrder;group.add(o);
  }
}
let footShade;
function softenContactShadows(model){
  model.traverse(actor=>{
    if(!actor.userData.moveAt)return;
    for(const mesh of actor.children){
      if(mesh.geometry?.type!=='CircleGeometry'||!mesh.material?.transparent)continue;
      if(!footShade){
        const canvas=document.createElement('canvas');canvas.width=canvas.height=96;
        const ctx=canvas.getContext('2d'),g=ctx.createRadialGradient(48,48,1,48,48,47);
        for(const [stop,alpha] of [[0,1],[.35,.78],[.68,.28],[1,0]])g.addColorStop(stop,'rgba(255,255,255,'+alpha+')');
        ctx.fillStyle=g;ctx.fillRect(0,0,96,96);footShade=new T.CanvasTexture(canvas);
      }
      mesh.material.map=footShade;mesh.material.opacity=.31;mesh.material.needsUpdate=true;
      mesh.scale.x*=1.42;mesh.scale.y*=1.52;
    }
  });
}
function build(id){
  if(scenes.has(id))return scenes.get(id);
  const scene=new T.Scene(),model=new T.Group();scene.add(model);
  scene.background=new T.Color(0xc2d6df);scene.fog=new T.FogExp2(0xcbd4cd,.00215);
  const sky=makeSky();scene.add(sky);
  atmosphere.mapping=T.EquirectangularReflectionMapping;scene.environment=atmosphere;
  campusIrradiance.then(texture=>{if(texture)scene.environment=texture;document.body.dataset.environment=texture?'hdr':'display';dirty=true});
  const hemi=new T.HemisphereLight(0xe1f1ff,0xc6b298,1.42);scene.add(hemi);
  if(id==='xuhui'){const bounce=new T.DirectionalLight(0xfff3dc,.66);bounce.position.set(32,21,-65);scene.add(bounce);}
  const sun=new T.DirectionalLight(0xffe9c6,2.36);sun.castShadow=true;
  sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-63,right:63,top:63,bottom:-63,near:1,far:320});
  sun.shadow.normalBias=.025;sun.shadow.bias=-.000075;sun.shadow.camera.updateProjectionMatrix();scene.add(sun,sun.target);
  const scenery=campuses[id].make(createCampusTools(T,model));
  model.traverse(o=>{if(o.isMesh && o.material?.isMeshStandardMaterial && o.material.envMapIntensity===1)o.material.envMapIntensity=.27;});
  softenContactShadows(model);
  instanceCommon(model);
  const meshes=[],actors=[];model.traverse(o=>{if(o.isMesh)meshes.push([o,o.material]);if(o.userData.moveAt)actors.push(o);});
  const points=scenery.route.map(a=>new T.Vector3(...a));
  const lengths=[0];for(let i=1;i<points.length;i++)lengths.push(lengths[i-1]+points[i].distanceTo(points[i-1]));
  const w={scene,sky,sun,model,meshes,actors,lifeTime:0,points,lengths,length:lengths.at(-1),views:scenery.views,saved:null,clay:false};
  scenes.set(id,w);return w;
}
const clayCache=new Map();
function clayMaterial(m){
  if(clayCache.has(m))return clayCache.get(m);
  let result;
  if(m.alphaTest>.01||m.transparent&&m.map){
    result=new T.MeshLambertMaterial({color:0xcac8c0,alphaMap:m.alphaMap,alphaTest:m.alphaTest,side:m.side,transparent:m.transparent,opacity:m.opacity});
    if(m.map){result.map=m.map;result.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','#ifdef USE_MAP\n diffuseColor.a *= texture2D(map,vMapUv).a;\n#endif');};}
  }else result=new T.MeshStandardMaterial({color:0xd9d7cc,roughness:1,side:m.side,depthWrite:m.depthWrite,polygonOffset:m.polygonOffset,polygonOffsetFactor:m.polygonOffsetFactor,polygonOffsetUnits:m.polygonOffsetUnits});
  clayCache.set(m,result);return result;
}
function materials(){
  if(world.clay!==clay){
    for(const [o,m] of world.meshes)o.material=clay?(Array.isArray(m)?m.map(clayMaterial):clayMaterial(m)):m;
    world.clay=clay;world.sky.visible=!clay;world.scene.background.set(clay?0xe6e6e0:0xc2d6df);
    renderer.shadowMap.needsUpdate=true;
  }
  el('clay').setAttribute('aria-pressed',String(clay));dirty=true;
}
function resize(){
  if(!renderer||root.hidden)return;
  const w=stage.clientWidth||innerWidth,h=stage.clientHeight||innerHeight;
  camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);dirty=true;
}
function shadowFocus(v,force=false){
  const t=world.sun.target.position;
  const span=T.MathUtils.clamp(16+camera.position.distanceTo(v)*.46,27,70);
  const shadow=world.sun.shadow;
  if(!force&&t.distanceTo(v)<Math.min(9,span*.15)&&Math.abs(shadow.camera.right-span)<span*.14)return;
  shadow.camera.left=shadow.camera.bottom=-span;shadow.camera.right=shadow.camera.top=span;
  shadow.normalBias=span/1450;shadow.camera.updateProjectionMatrix();
  t.copy(v);t.y=1;
  world.sun.position.copy(t).add(new T.Vector3(active==='xuhui'?-75:-55,90,active==='xuhui'?32:64));
  world.sun.target.updateMatrixWorld();renderer.shadowMap.needsUpdate=true;
}
function stopPlay(){playing=false;el('play').textContent='沿路漫游';}
function highlight(){if(!el('reference').hidden)displayRef();[...el('stops').children].forEach((b,i)=>b.setAttribute('aria-current',String(mode==='station'&&i===pin)));}
function railUI(){
  el('travel').value=Math.round(progress*1000);el('distance').textContent=Math.round(progress*100)+'%';
}
function nearestProgress(v){
  let nearest=Infinity,distance=0;
  const d=new T.Vector3(),delta=new T.Vector3(),p=new T.Vector3();
  for(let i=1;i<world.points.length;i++){
    const a=world.points[i-1],b=world.points[i];d.subVectors(b,a);
    const t=T.MathUtils.clamp(delta.subVectors(v,a).dot(d)/(d.lengthSq()||1),0,1);
    p.copy(a).addScaledVector(d,t);const gap=v.distanceToSquared(p);
    if(gap<nearest){nearest=gap;distance=T.MathUtils.lerp(world.lengths[i-1],world.lengths[i],t);}
  }
  return distance/world.length;
}
function fovForView(v){const f=v.fov||47;return camera.aspect<1?Math.min(86,2*T.MathUtils.radToDeg(Math.atan(Math.tan(T.MathUtils.degToRad(f/2)) / camera.aspect))):f;}
function station(i){
  stopPlay();mode='station';pin=i;const v=world.views[i];
  camera.position.fromArray(v.eye);orbitPoint.fromArray(v.target);
  const dir=camera.position.clone().sub(orbitPoint);orbitRadius=dir.length();yaw=Math.atan2(dir.x,dir.z);pitch=Math.asin(dir.y/orbitRadius);
  camera.fov=fovForView(v);camera.updateProjectionMatrix();camera.lookAt(orbitPoint);
  shadowFocus(orbitPoint,true);progress=nearestProgress(camera.position);
  railUI();highlight();dirty=true;
}
function orbit(){
  camera.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(orbitRadius).add(orbitPoint);
  camera.position.y=Math.max(1.2,camera.position.y);camera.lookAt(orbitPoint);dirty=true;
}
function railPoint(distance){
  const d=T.MathUtils.clamp(distance,0,world.length);
  let i=1;while(i<world.lengths.length-1&&world.lengths[i]<d)i++;
  return world.points[i-1].clone().lerp(world.points[i],(d-world.lengths[i-1])/(world.lengths[i]-world.lengths[i-1]||1));
}
function travel(p){
  if(mode!=='walking'){walkOffset=0;walkPitch=0;camera.fov=camera.aspect<1?72:54;camera.updateProjectionMatrix();}
  mode='walking';progress=T.MathUtils.clamp(p,0,1);const d=progress*world.length;
  const eye=railPoint(d);
  const direction=railPoint(d+3).sub(railPoint(d-1));
  const finalLook=new T.Vector3(...world.views[2].target).sub(eye);
  finalLook.y=0;finalLook.normalize();direction.y=0;direction.normalize();
  direction.lerp(finalLook,T.MathUtils.smoothstep(d,world.length-12,world.length));
  walkYaw=Math.atan2(direction.x,-direction.z);
  camera.position.copy(eye);lookAround();railUI();highlight();shadowFocus(eye);
}
function lookAround(){
  const a=walkYaw+walkOffset;camera.rotation.order='YXZ';camera.rotation.set(walkPitch,-a,0,'YXZ');dirty=true;
}
function zoom(factor){
  if(mode==='station'){orbitRadius=T.MathUtils.clamp(orbitRadius*factor,2,180);orbit();}
  else {camera.fov=T.MathUtils.clamp(camera.fov*factor,28,88);camera.updateProjectionMatrix();dirty=true;}
}
function state(){
  return {mode,pin,progress,yaw,pitch,orbitRadius,walkOffset,walkPitch,eye:camera.position.toArray(),q:camera.quaternion.toArray(),target:orbitPoint.toArray(),fov:camera.fov};
}
function restore(s){
  if(!s){station(0);return;}
  mode=s.mode;pin=s.pin;progress=s.progress;yaw=s.yaw;pitch=s.pitch;orbitRadius=s.orbitRadius;
  orbitPoint.fromArray(s.target);if(mode==='walking'){travel(progress);walkOffset=s.walkOffset;walkPitch=s.walkPitch;}
  camera.position.fromArray(s.eye);camera.quaternion.fromArray(s.q);camera.fov=s.fov;camera.updateProjectionMatrix();
  shadowFocus(mode==='walking'?camera.position:orbitPoint,true);railUI();highlight();dirty=true;
}
const references={
  xuhui:[
    ['华山路老校门','2019 年文保报道 · 正面。屋脊、门洞与两翼宽度可对照。','https://news.sjtu.edu.cn/mtjj/20191209/117469.html'],
    ['入口花园','入口更新项目照片 · 近似方位。树木遮挡与取景距离有差异。','https://en.gs.sjtu.edu.cn/info/1062/2334.htm'],
    ['徐汇老图书馆','2025 年档案照片 · 草坪侧立面。树影、镜头和日照有差异。','https://archives.sjtu.edu.cn/info/1001/8158.htm']],
  minhang:[
    ['东川路思源门','2025 年游览照片 · 正面。可比较白梁交汇处、校徽与落点。','https://m.jfdaily.com/sgh/detail?id=1560982'],
    ['校门桥双梁','校史网照片 · 斜视角度近似。空间进深按照片估形。','https://sjtuhistory.sjtu.edu.cn/info/1011/1443.htm'],
    ['思源湖与对岸','湖岸近向实景 · 参考照片视点较高，适合比对岸线与楼群。','https://news.sjtu.edu.cn/mtjj/20240605/198536.html']]
};
function displayRef(){
  const i=mode==='walking'?nearestStop():pin, r=references[active][i], key=active+'-'+(i+1);
  if(el('refPhoto').dataset.station===key)return;
  el('refPhoto').dataset.station=key;
  el('refPhoto').src=window.campusRefs?.[key]||'对照资料/'+key+'.jpg';el('refPhoto').alt=r[0]+'实景照片';
  el('refName').textContent=r[0];el('refNote').textContent=r[1];el('refSource').href=r[2];el('refSource').title='打开照片出处';
}
function nearestStop(){
  let best=Infinity,j=0;world.views.forEach((v,i)=>{const d=camera.position.distanceToSquared(new T.Vector3(...v.eye));if(d<best){best=d;j=i;}});return j;
}
function toggleRef(on){
  el('reference').hidden=!on;el('refBtn').setAttribute('aria-pressed',String(on));if(on)displayRef();
}
el('refBtn').onclick=()=>toggleRef(el('reference').hidden);el('refClose').onclick=()=>toggleRef(false);
function buildRouteMap(){
  if(world.plan){showRoute(world.plan);return;}
  const W=840,H=516,ratio=W/H;
  const east=active==='xuhui'?new T.Vector3(0,0,1):new T.Vector3(1,0,0);
  const north=active==='xuhui'?new T.Vector3(1,0,0):new T.Vector3(0,0,-1);
  const seats=world.views.map(v=>new T.Vector3(...v.eye));
  const landmarks=world.views.map(v=>new T.Vector3(...v.target));
  const coords=[...world.points,...seats,...landmarks], xs=coords.map(v=>v.dot(east)), ys=coords.map(v=>v.dot(north));
  const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
  const vertical=Math.max(52,maxY-minY+42,(maxX-minX+48)/ratio),horizontal=vertical*ratio;
  const centre=east.clone().multiplyScalar((minX+maxX)/2).addScaledVector(north,(minY+maxY)/2);
  const overhead=new T.OrthographicCamera(-horizontal/2,horizontal/2,vertical/2,-vertical/2,.1,800);
  overhead.position.copy(centre);overhead.position.y=330;overhead.up.copy(north);overhead.lookAt(centre);overhead.updateMatrixWorld();
  const renderSize=renderer.getSize(new T.Vector2()),pixelRatio=renderer.getPixelRatio();
  const oldSky=world.sky.visible;let background;
  try{
    renderer.setPixelRatio(1);renderer.setSize(W,H,false);world.sky.visible=false;
    renderer.render(world.scene,overhead);background=stage.toDataURL('image/jpeg',.87);
  }finally{
    world.sky.visible=oldSky;renderer.setPixelRatio(pixelRatio);renderer.setSize(renderSize.x,renderSize.y,false);dirty=true;
  }
  const where=v=>[.5+(v.dot(east)-centre.dot(east))/horizontal,.5-(v.dot(north)-centre.dot(north))/vertical];
  const c=document.createElement('canvas');c.width=W;c.height=H;const ctx=c.getContext('2d');ctx.lineJoin='round';ctx.lineCap='round';ctx.beginPath();
  world.points.forEach((v,i)=>{const [x,y]=where(v);i?ctx.lineTo(x*W,y*H):ctx.moveTo(x*W,y*H);});
  ctx.lineWidth=8;ctx.strokeStyle='#fff6e8';ctx.stroke();ctx.lineWidth=4;ctx.strokeStyle='#a23a47';ctx.stroke();
  const mini=document.createElement('canvas');mini.width=W;mini.height=H;
  const pen=mini.getContext('2d');pen.lineCap='round';pen.lineJoin='round';pen.beginPath();
  world.points.forEach((v,i)=>{const [x,y]=where(v);if(i)pen.lineTo(x*W,y*H);else pen.moveTo(x*W,y*H);});
  pen.lineWidth=16;pen.strokeStyle='#fff7e8';pen.stroke();pen.lineWidth=9;pen.strokeStyle='#a63547';pen.stroke();
  for(const seat of seats){const [x,y]=where(seat);pen.beginPath();pen.arc(x*W,y*H,9,0,Math.PI*2);pen.fillStyle='#fff8eb';pen.fill();pen.strokeStyle='#843947';pen.lineWidth=4;pen.stroke();}
  world.plan={background,where,east,north,seats,line:c,miniLine:mini.toDataURL()};
  showRoute(world.plan);
}
function showRoute(plan){
  if(el('planImage').dataset.campus===active)return;
  el('planImage').dataset.campus=active;el('planImage').src=el('miniImage').src=plan.background;
  const line=el('planLine');line.width=plan.line.width;line.height=plan.line.height;line.getContext('2d').drawImage(plan.line,0,0);
  el('miniLine').src=plan.miniLine;
  el('planPins').replaceChildren(...world.views.map((v,i)=>{
    const [x,y]=plan.where(plan.seats[i]),b=document.createElement('button');b.textContent=i+1;b.title=v.name;b.setAttribute('aria-label','进入'+v.name);
    b.style.left=x*100+'%';b.style.top=y*100+'%';b.onclick=()=>{overview.close();station(i);stage.focus({preventScroll:true});};return b;
  }));
}
function moveOnPlan(e){
  const r=el('planLine').getBoundingClientRect(),plan=world.plan;
  const px=e.clientX-r.left,py=e.clientY-r.top;
  let best=Infinity,along=0;
  for(let i=1;i<world.points.length;i++){
    const [u,v]=plan.where(world.points[i-1]),[u2,v2]=plan.where(world.points[i]);
    const x=u*r.width,y=v*r.height,dx=(u2-u)*r.width,dy=(v2-v)*r.height;
    const f=T.MathUtils.clamp(((px-x)*dx+(py-y)*dy)/(dx*dx+dy*dy||1),0,1);
    const gap=Math.hypot(px-x-f*dx,py-y-f*dy);
    if(gap<best){best=gap;along=T.MathUtils.lerp(world.lengths[i-1],world.lengths[i],f);}
  }
  travel(along/world.length);updateMapEye();
}
const locator=el('planEye');
locator.onpointerdown=e=>{if(e.button!==0)return;e.stopPropagation();locator.setPointerCapture(e.pointerId);};
locator.onpointermove=e=>{if(locator.hasPointerCapture(e.pointerId)&&!el('routeMap').dataset.pinching)moveOnPlan(e);};
locator.onpointerup=e=>{if(locator.hasPointerCapture(e.pointerId))locator.releasePointerCapture(e.pointerId);};
const direction=new T.Vector3();
function updateMapEye(){
  const p=world.plan;if(!p)return;
  const [x,y]=p.where(camera.position);camera.getWorldDirection(direction);
  const bearing=Math.atan2(direction.dot(p.east),direction.dot(p.north))*180/Math.PI;
  for(const id of ['miniEye','planEye']){
    const eye=el(id);eye.style.left=T.MathUtils.clamp(x*100,2,98)+'%';eye.style.top=T.MathUtils.clamp(y*100,2,98)+'%';
    eye.style.setProperty('--heading',bearing.toFixed(1)+'deg');
  }
}
const wholeInspector=createImageInspector(el('wholeMap'),el('mapZoom')),routeInspector=createImageInspector(el('routeMap'),el('mapZoom'));
const photoInspector=createImageInspector(el('photoFrame'),el('photoZoom'));
function zoomToolbar(toolbar,controller){toolbar.onclick=e=>{const b=e.target.closest('[data-scale]');if(b)controller().control(b.dataset.scale);};}
zoomToolbar(el('mapZoom'),()=>el('wholeMap').hidden?routeInspector:wholeInspector);
zoomToolbar(el('photoZoom'),()=>photoInspector);
function shot(i){const key=active+'-'+(i+1);return window.campusShots?.[key]||'实机截图/'+key+'.jpg';}
function thumb(i){const key=active+'-'+(i+1);return window.campusThumbs?.[key]||'assets/thumbs/'+key+'.jpg';}
function stopButton(view,i,action){
  const b=document.createElement('button'),img=document.createElement('img'),label=document.createElement('span');
  img.alt='';img.src=thumb(i);img.draggable=false;label.textContent=view.name;b.append(img,label);b.onclick=()=>action(i);return b;
}
let galleryIndex=0,referencePhoto=false;
function fitPhoto(){
  const img=el('largePhoto'),frame=el('photoFrame');
  if(!img.naturalWidth||!frame.clientHeight)return;
  const ratio=Math.min(frame.clientWidth/img.naturalWidth,frame.clientHeight/img.naturalHeight);
  img.parentElement.style.width=img.naturalWidth*ratio+'px';img.parentElement.style.height=img.naturalHeight*ratio+'px';photoInspector.refresh();
}
new ResizeObserver(fitPhoto).observe(el('photoFrame'));el('largePhoto').onload=fitPhoto;
function galleryView(i){
  galleryIndex=i;const key=active+'-'+(i+1);
  el('galleryName').textContent=world.views[i].name;
  el('largePhoto').alt=world.views[i].name+(referencePhoto?'参考照片':'实机截图');
  el('largePhoto').src=referencePhoto?(window.campusRefs?.[key]||'对照资料/'+key+'.jpg'):shot(i);
  el('shotTab').setAttribute('aria-pressed',String(!referencePhoto));el('photoTab').setAttribute('aria-pressed',String(referencePhoto));
  [...el('galleryThumbs').children].forEach((item,n)=>item.setAttribute('aria-current',String(n===i)));photoInspector.reset();
}
function openGallery(photo){
  stopPlay();referencePhoto=photo;el('galleryThumbs').replaceChildren(...world.views.map((v,i)=>stopButton(v,i,galleryView)));
  el('gallery').showModal();galleryView(mode==='walking'?nearestStop():pin);
}
el('refExpand').onclick=()=>openGallery(true);el('inspectBtn').onclick=()=>openGallery(false);el('galleryClose').onclick=()=>el('gallery').close();
el('shotTab').onclick=()=>{referencePhoto=false;galleryView(galleryIndex);};el('photoTab').onclick=()=>{referencePhoto=true;galleryView(galleryIndex);};
function mapTab(detail){
  el('wholeMap').hidden=detail;el('routeMap').hidden=!detail;
  el('wholeTab').setAttribute('aria-pressed',String(!detail));el('detailTab').setAttribute('aria-pressed',String(detail));
  el('mapCredit').textContent=detail?'点击数字进入机位 · 拖动蓝色定位点沿路线移动':'底图 · 上海交大基建处，2017　色框标示本版漫游区域';
  if(detail)buildRouteMap();(detail?routeInspector:wholeInspector).reset();
}
el('wholeTab').onclick=()=>mapTab(false);el('detailTab').onclick=()=>mapTab(true);

function map(detail=false){
  const data=campuses[active];stopPlay();mapTab(detail);el('mapTitle').textContent=data.title;
  el('mapImage').src=window.campusMaps?.[active]||'assets/'+active+'-map.jpg';el('routeText').textContent=data.line;
  const [x,y,w,h]=data.zone;Object.assign(el('zone').style,{left:x+'%',top:y+'%',width:w+'%',height:h+'%'});
  if(!overview.open)overview.showModal();
}
function openCampus(id,showMap=true){
  try{
    init();if(active&&world)world.saved=state();stopPlay();active=id;
    el('landing').hidden=true;root.hidden=false;world=build(id);resize();
    el('campusName').textContent=campuses[id].name;
    el('stops').replaceChildren(...world.views.map((v,i)=>stopButton(v,i,station)));
    restore(world.saved);materials();showing=true;buildRouteMap();updateMapEye();
    el('fade').animate([{opacity:.82},{opacity:0}],{duration:matchMedia('(prefers-reduced-motion: reduce)').matches?1:290});
    if(showMap)map();
  }catch(e){el('error').hidden=false;el('error').textContent='场景加载失败，请用启用 WebGL 的浏览器打开完整离线文件。 '+e.message;console.error(e);}
}
function landing(){
  stopPlay();if(world)world.saved=state();
  root.hidden=true;el('landing').hidden=false;showing=false;
}
document.querySelectorAll('[data-enter]').forEach(b=>b.onclick=()=>openCampus(b.dataset.enter));
el('home').onclick=landing;el('mapBtn').onclick=()=>map();
el('miniMap').onclick=()=>map(true);
el('mapEnter').onclick=el('exitMap').onclick=()=>{overview.close();stage.focus({preventScroll:true});};
el('other').onclick=()=>openCampus(active==='minhang'?'xuhui':'minhang',!scenes.has(active==='minhang'?'xuhui':'minhang'));
el('clay').onclick=()=>{clay=!clay;materials();};el('plus').onclick=()=>zoom(.86);el('minus').onclick=()=>zoom(1.16);
el('reset').onclick=()=>station(pin);
el('play').onclick=()=>{if(playing){stopPlay();return;}if(progress>=.999)progress=0;travel(progress);playing=true;el('play').textContent='暂停漫游';};
el('travel').oninput=()=>{stopPlay();travel(Number(el('travel').value)/1000);};
stage.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(Math.sign(e.deltaY)*.095));},{passive:false});
let zoomGesture=false;
stage.addEventListener('pointerdown',e=>{
  if(e.button!==0&&e.button!==1&&e.button!==2)return;
  if(!pointers.size)zoomGesture=e.button===1||e.button===2||e.shiftKey;
  e.preventDefault();stage.focus({preventScroll:true});stage.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);
  drag=[e.clientX,e.clientY];if(pointers.size===2){const [a,b]=[...pointers.values()];pinchDistance=Math.hypot(a[0]-b[0],a[1]-b[1]);pinched=true;}
});
stage.addEventListener('pointermove',e=>{
  if(!pointers.has(e.pointerId))return;
  pointers.set(e.pointerId,[e.clientX,e.clientY]);
  if(pointers.size===2){
    const [a,b]=[...pointers.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(d>1&&pinchDistance>1)zoom(pinchDistance/d);pinchDistance=d;return;
  }
  if(!drag||pinched)return;const dx=e.clientX-drag[0],dy=e.clientY-drag[1];drag=[e.clientX,e.clientY];
  if(zoomGesture){zoom(Math.exp(T.MathUtils.clamp(dy*.009,-1.5,1.5)));return;}
  if(mode==='station'){yaw-=dx*.005;pitch=T.MathUtils.clamp(pitch+dy*.004,-1.2,1.28);orbit();}
  else{walkOffset-=dx*.004;walkPitch=T.MathUtils.clamp(walkPitch+dy*.004,-1.04,1.12);lookAround();}
});
stage.addEventListener('contextmenu',e=>e.preventDefault());
stage.addEventListener('lostpointercapture',e=>{pointers.delete(e.pointerId);if(!pointers.size){drag=null;pinched=false;}});
document.addEventListener('keydown',e=>{
  if(root.hidden||overview.open||el('gallery').open||e.target.matches('input'))return;
  if(['ArrowUp','ArrowDown','w','s','W','S'].includes(e.key)){e.preventDefault();stopPlay();travel(progress+(['ArrowUp','w','W'].includes(e.key)?2.5:-2.5)/world.length);}
  if(e.key==='Escape')landing();
});
document.addEventListener('visibilitychange',()=>{lastTime=0;if(document.hidden)stopPlay();});
addEventListener('resize',resize);
function frame(now){
  requestAnimationFrame(frame);
  if(!world||!showing||document.hidden)return;
  if(playing&&now-lastFrame<32)return;
  let dt=lastTime?Math.min((now-lastTime)/1000,.16):0;lastTime=now;
  if(playing){travel(progress+dt*4.5/world.length);if(progress>=1)stopPlay();}
  // Ripple the lake gently while the visitor rests at the water.
  if(!playing && active==='minhang' && !clay && camera.position.z < -132 && !overview.open && now-lastFrame>110 && !matchMedia('(prefers-reduced-motion: reduce)').matches)dirty=true;
  if(world.actors.length&&!clay&&!overview.open&&!el('gallery').open&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    world.lifeTime+=dt;
    if(dirty||now-lastFrame>=52){
      for(const actor of world.actors)actor.userData.moveAt(world.lifeTime);
      dirty=true;
    }
  }
  if(dirty){world.sky.position.copy(camera.position);daylight.draw(world.scene,camera);updateMapEye();dirty=false;lastFrame=now;}
}
requestAnimationFrame(frame);
// Stable deep links are useful for sharing a landmark and photographing the same view twice.
function openLinkedView(){
  const hash=new URLSearchParams(location.hash.slice(1)),id=hash.get('campus');
  if(!Object.hasOwn(campuses,id))return;
  if(overview.open)overview.close();if(el('gallery').open)el('gallery').close();
  openCampus(id,false);
  if(!world)return;
  const index=Number(hash.get('view')||1)-1;
  station(Number.isInteger(index)?T.MathUtils.clamp(index,0,world.views.length-1):0);
  clay=hash.get('clay')==='1';materials();
}
addEventListener('hashchange',openLinkedView);
openLinkedView();
})();
