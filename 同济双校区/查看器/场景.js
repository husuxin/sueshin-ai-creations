import * as T from 'three';
import {reflectedLake,waterBounds,atShore} from './水岸.js';
import {navigatorUI} from './导航.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const sites=window.CAMPUS_SITES || {
 sp:{name:'四平路校区',en:'Siping Road',count:131,shots:[
 ['图书馆与教学南北楼','双塔、红砖裙楼与入口轴线',[261,13,19],[428,80,115]],
 ['全校鸟瞰','建筑轮廓、运动场与林荫路',[0,0,64],[600,826,1010]],
 ['四平路老校门','三开间石门与通向校园的林荫道',[454,5,104],[489,10,121]],
 ['爱校路 · 樱花大道','沿弯曲的爱校路看两侧樱花',[24,4.8,32],[5.6,3,67.5]],
 ['同济大礼堂','拱形屋面、侧廊与入口门廊',[-119,6,-181],[-54,39,-119]],
 ['文远楼','浅色墙体、连续窗列与错落体量',[272,6,-164],[344,30,-107]],
 ['入口轴线','从塑像回望图书馆与两侧教学楼',[262,15,17],[377,9,69]]
 ]},
 jd:{name:'嘉定校区',en:'Jiading',count:98,shots:[
 ['济海与嘉定图书馆','从水岸看向竖向分格的玻璃塔楼',[-192,27,-223],[-249,8.5,-56]],
 ['全校鸟瞰','教学区、实验区、生活区与水网',[-55,0,-40],[770,1140,1170]],
 ['仰望星空','中央大道上方的连廊与圆形天井',[103,13,-164],[152,55,-113]],
 ['圆孔下仰望','从中央大道看向环形内壁与天空',[103,19,-162],[113,1.95,-144]],
 ['惟新馆','低矮玻璃横带与上部演播体量',[-407,7,-97],[-323,39,-37]],
 ['同心楼与同德楼','水岸校前区的曲面与承前门',[-188,8,85],[-115,57,185]],
 ['风洞中心','实验区的长向建筑群与分节屋面',[-251,10,-617],[-122,94,-492]],
 ['体育中心','场馆、环形跑道与足球场',[199,4,-606],[373,128,-431]]
 ]}
};
const $=id=>document.getElementById(id);
const scene=new T.Scene();
const bg=new T.Color('#cbdde2');scene.background=bg;
const cam=new T.PerspectiveCamera(38,1,.35,10000);
const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true});
renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.7));renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
renderer.outputColorSpace=T.SRGBColorSpace;
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.94;
const daylight=window.createDaylightPass?.(T,renderer);
$('stage').append(renderer.domElement);
const controls=new OrbitControls(cam,renderer.domElement);
controls.maxPolarAngle=Math.PI*.985;controls.minDistance=2.8;controls.maxDistance=5000;controls.enableDamping=false;controls.screenSpacePanning=true;
const sky=new T.HemisphereLight(0xe2efff,0xbcac94,1.20);scene.add(sky);
const sun=new T.DirectionalLight(0xffe7c5,2.68);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0002;sun.shadow.normalBias=.065;scene.add(sun,sun.target);
const floor=new T.Mesh(new T.PlaneGeometry(30000,30000),new T.MeshStandardMaterial({color:0x8a9489,roughness:1,envMapIntensity:.12}));
floor.rotation.x=-Math.PI/2;floor.position.y=-9.18;floor.receiveShadow=true;scene.add(floor);
const white=new T.MeshStandardMaterial({color:0xede7d8,roughness:.95,side:T.DoubleSide});
const cache={},positions={}, pending={};let active=Object.keys(sites)[0],shot=0,root,clay=false,labels=true,version=0;
const compass=new T.Vector3(),loader=new GLTFLoader();
let nav;let redraw=0;
const panorama=new T.TextureLoader().load(window.daylightPanorama,()=>draw());panorama.colorSpace=T.SRGBColorSpace;panorama.mapping=T.EquirectangularReflectionMapping;scene.background=panorama;scene.environment=panorama;
const hdrReady=window.loadCampusHDR(T).then(texture=>{
 if(texture)scene.environment=texture;document.body.dataset.environment=texture?'hdr':'display';draw()
}).catch(()=>{document.body.dataset.environment='display'});
scene.fog=new T.FogExp2(0xd3dfe1,.00031);
const maskedClays=new Map();
function materialFor(o){const mat=o.userData.original;if(!clay)return mat;if(!mat.alphaTest)return white;
 if(!maskedClays.has(mat)){const m=white.clone();m.map=mat.map;m.alphaTest=mat.alphaTest;m.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb=diffuse;')};maskedClays.set(mat,m)}return maskedClays.get(mat)}
nav=navigatorUI({canvas:$('mini'),camera:cam,controls,renderer,data:window.CAMPUS_MAP,redraw:draw,onMode:yes=>{document.body.classList.toggle('walking',yes);$('walk').setAttribute('aria-pressed',String(yes));$('walk').textContent=yes?'返回鸟瞰':'进入步行';}});
$('plus').onclick=()=>nav.zoom(.74);$('minus').onclick=()=>nav.zoom(1/.74);$('walk').onclick=()=>nav.toggle();
$('mapToggle').onclick=()=>{const m=$('miniWrap');m.classList.toggle('fold');$('mapToggle').setAttribute('aria-expanded',String(!m.classList.contains('fold')))};
$('growMap').onclick=()=>{const yes=$('miniWrap').classList.toggle('large');$('growMap').setAttribute('aria-pressed',String(yes));$('growMap').setAttribute('aria-label',yes?'缩小地图':'放大地图')};
function thumbnails(key){
 const tray=$('thumbs');tray.replaceChildren();
 sites[key].shots.forEach(([title],i)=>{const b=document.createElement('button'),img=document.createElement('img'),label=document.createElement('span');img.alt='';img.src=window.CAMPUS_THUMBS[key][i];label.textContent=title;b.setAttribute('aria-label',title);b.append(img,label);b.onclick=()=>setShot(i);tray.append(b)});
}

let lakeTick=0,shadowRoot,shadowSpan=0,shadowClay;const shadowCenter=new T.Vector3();
function draw(){
 if(redraw)return;
 redraw=requestAnimationFrame(()=>{
  redraw=0;
  if(!root)return;
  const distance=cam.position.distanceTo(controls.target);const span=Math.max(32,Math.min(1500,distance*.68));
  const streetView=cam.position.y<380 && !clay;
  floor.position.y=streetView?-.22:-9.18;
  if(root.userData.context)root.userData.context.visible=streetView;
  const reflection=root.userData.reflection;
  if(reflection){
     reflection.visible=streetView && atShore(cam.position,root.userData.waterBounds);
     root.userData.flatLake.visible=!reflection.visible;
     const fixed=Number.isFinite(window.CAMPUS_FILM_TIME);
     reflection.material.uniforms.waterTime.value=fixed?window.CAMPUS_FILM_TIME:performance.now()/1000;
     if(reflection.visible && !fixed && !document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches){
       clearTimeout(lakeTick);lakeTick=setTimeout(draw,90);
     }
  }
  scene.background=clay?bg:panorama;
  scene.fog.density=streetView ? .00066 : Math.min(.00031,.32/Math.max(distance,1));
  for(const mesh of root.userData.streetDetails){
   const limit=mesh.boundingSphere.radius+Math.min(680,renderer.domElement.clientHeight*.45);
   mesh.visible=mesh.boundingSphere.center.distanceToSquared(cam.position)<limit*limit;
  }
  if(shadowRoot!==root||shadowClay!==clay||shadowCenter.distanceTo(controls.target)>span*.12||Math.abs(shadowSpan-span)>span*.13){
   shadowRoot=root;shadowClay=clay;shadowSpan=span;shadowCenter.copy(controls.target);
   sun.position.copy(controls.target).add(new T.Vector3(-.90,.98,.66).multiplyScalar(span+110));sun.target.position.copy(controls.target);
  const sc=sun.shadow.camera;sc.left=sc.bottom=-span;sc.right=sc.top=span;sc.near=.5;sc.far=(span+120)*4.5;sc.updateProjectionMatrix();
  renderer.shadowMap.needsUpdate=true;
  }
  cam.getWorldDirection(compass);$('north').style.transform='rotate('+Math.atan2(compass.x,-compass.z)*(-180/Math.PI)+'deg)';
  const mPerPx=2*distance*Math.tan(cam.fov*Math.PI/360)/renderer.domElement.clientHeight;
  const choices=[1,2,5,10,20,50,100,200,500];let scale=choices.filter(v=>v/mPerPx<92).pop()||1;
  $('scale').style.width=Math.max(12,scale/mPerPx)+'px';$('scale').textContent=scale+' m';
  if(daylight)daylight.draw(scene,cam);else renderer.render(scene,cam);nav?.paint();
 });
}
controls.addEventListener('change',draw);
function size(){renderer.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();draw()}
window.addEventListener('resize',size);size();
function optimize(raw,key){
 raw.updateMatrixWorld(true);
 const context=raw.getObjectByName('周边街区');
 if(context)context.removeFromParent();
 const result=new T.Group(),byGeometry=new Map(),singles=new Map();result.userData.streetDetails=[];
 raw.traverse(o=>{
  if(!o.isMesh)return;
  const mat=o.material, geo=o.geometry;
  let parent=o;while(parent&&!parent.name.includes('校园设施'))parent=parent.parent;
  const cell=byGeometry.get(geo)||[];cell.push({mat,m:o.matrixWorld.clone(),detail:!!parent});byGeometry.set(geo,cell);
 });
 const finish=(mesh)=>{mesh.material.envMapIntensity=mesh.material.name==='tower-glass' ? .72 : mesh.material.metalnessMap ? .46 : .19;mesh.userData.original=mesh.material;mesh.castShadow=!mesh.material.transparent && mesh.material.name!=="lake";mesh.receiveShadow=true;result.add(mesh)};
 for(const [geo,list] of byGeometry){
  if(list.length>4){
   const tiles=new Map();
   for(const obj of list){
    const el=obj.m.elements, key=Math.floor(el[12]/220)+','+Math.floor(el[14]/220);
    const records=tiles.get(key)||[];records.push(obj);tiles.set(key,records);
   }
   for(const tile of tiles.values()){
    const mesh=new T.InstancedMesh(geo,tile[0].mat,tile.length);
    tile.forEach((rec,i)=>mesh.setMatrixAt(i,rec.m));mesh.computeBoundingSphere();finish(mesh);if(tile[0].detail)result.userData.streetDetails.push(mesh);
   }
  }else for(const obj of list){
   const geos=singles.get(obj.mat)||[];
   let flat=geo.index?geo.toNonIndexed():geo.clone();flat.applyMatrix4(obj.m);geos.push(flat);singles.set(obj.mat,geos);
  }
 }
 for(const [mat,geos] of singles){
  const merged=mergeGeometries(geos);finish(new T.Mesh(merged,mat));geos.forEach(g=>g.dispose());
 }
 for(const tex of new Set(result.children.map(o=>o.material.map).filter(Boolean)))tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
 result.userData.context=context;
 if(context){
  context.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=true}});
 }
 const flatLake=result.children.find(o=>o.material.name==='lake');
 if(flatLake){
  result.userData.flatLake=flatLake;result.userData.reflection=reflectedLake(flatLake,renderer);
  result.userData.waterBounds=waterBounds(window.CAMPUS_MAP[key].features);
 }
 return result;
}
async function loadCampus(key){
 if(cache[key])return cache[key];
 if(pending[key])return pending[key];
 pending[key]=(async()=>{
  const raw=Uint8Array.from(atob(window.CAMPUS_BYTES[key]),s=>s.charCodeAt(0));
  const bytes=await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const [gltf]=await Promise.all([loader.parseAsync(bytes,''),hdrReady]);return cache[key]=optimize(gltf.scene,key);
 })();
 return pending[key];
}
function position(target,at){
 controls.target.fromArray(target);cam.position.fromArray(at);
 if(shot===1){
  cam.lookAt(controls.target);cam.updateMatrixWorld();
  const inv=cam.quaternion.clone().invert(),tanV=Math.tan(cam.fov*Math.PI/360),tanH=tanV*cam.aspect;
  const ring=window.CAMPUS_MAP[active].features.filter(f=>f.k==='base').flatMap(f=>f.g.coordinates[0]);let far=0;
  for(const [x,z] of ring){const v=new T.Vector3(x,0,z).sub(controls.target).applyQuaternion(inv);
   far=Math.max(far,v.z+Math.max(Math.abs(v.x)/(tanH*.88),Math.abs(v.y)/(tanV*.83)));
  }
  cam.position.sub(controls.target).setLength(far).add(controls.target);controls.update();draw();return;
 }
 if(cam.aspect<.78){
  const shift=cam.position.clone().sub(controls.target);
  cam.position.copy(controls.target).addScaledVector(shift,Math.min(1.8,1/cam.aspect));
 }
 controls.update();draw();
}
// Deterministic camera track for recording this same live WebGL scene.
if(new URLSearchParams(location.hash.slice(1)).has('film')){
 let origin,focus;
 window.filmFrame=async function(t){
  if(t===0||!origin){origin=cam.position.clone();focus=controls.target.clone()}
  const delta=origin.clone().sub(focus).applyAxisAngle(new T.Vector3(0,1,0),(t-.5)*.14);
  cam.position.copy(focus).addScaledVector(delta,1.045-.09*t);
  controls.update();draw();await new Promise(requestAnimationFrame);
  return renderer.domElement.toDataURL('image/jpeg',.9).split(',')[1];
 }
}
function setShot(index){
 nav.stopWalk(false);const list=sites[active].shots;shot=(index+list.length)%list.length;
 const [title,desc,target,at]=list[shot];
 Array.from($('thumbs').children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===shot)));const chosen=$('thumbs').children[shot];if(chosen)$('thumbs').scrollLeft=Math.max(0,chosen.offsetLeft-$('thumbs').offsetLeft-$('thumbs').clientWidth/2+chosen.offsetWidth/2);
 $('shotTitle').textContent=title;$('shotDesc').textContent=desc;$('shot').value=String(shot);
 $('counter').textContent=String(shot+1).padStart(2,'0')+' / '+String(list.length).padStart(2,'0');position(target,at);
}
async function campus(key,initial=false){
 const my=++version;
 nav.stopWalk();if(root){positions[active]=[shot,cam.position.toArray(),controls.target.toArray()];scene.remove(root);for(const extra of [root.userData.context,root.userData.reflection])if(extra)scene.remove(extra);root=null}
 active=key;document.body.dataset.ready='false';$('loading').hidden=false;$('loading').textContent='正在打开'+sites[key].name+'模型…';
 try{
  const model=await loadCampus(key);
  if(my!==version)return;
  root=model;scene.add(root);for(const extra of [root.userData.context,root.userData.reflection])if(extra)scene.add(extra);nav.setCampus(key);thumbnails(key);root.children.forEach(o=>o.material=materialFor(o));
  document.querySelectorAll('[data-site]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.site===key)));
  const data=sites[key];$('place').textContent=data.en.toUpperCase();$('shot').replaceChildren(...data.shots.map((s,i)=>new Option(s[0],i)));
  const hashView=initial?Number(new URLSearchParams(location.hash.slice(1)).get('view')||(window.CAMPUS_START?1:0)):0;
  const saved=positions[key];setShot(saved?saved[0]:Number.isInteger(hashView)&&hashView>=0&&hashView<data.shots.length?hashView:0);
  if(saved){cam.position.fromArray(saved[1]);controls.target.fromArray(saved[2]);controls.update()}
  $('loading').hidden=true;document.body.dataset.ready='true';draw()
 }catch(e){$('loading').textContent='模型打开失败。请使用支持 WebGL 和 gzip 解压的新版浏览器，并保留完整文件。';console.error(e)}
}
document.querySelectorAll('[data-site]').forEach(b=>b.onclick=()=>{if(b.dataset.site!==active)campus(b.dataset.site)});
$('shot').onchange=e=>setShot(Number(e.target.value));$('prev').onclick=()=>setShot(shot-1);$('next').onclick=()=>setShot(shot+1);
$('clay').onclick=()=>{clay=!clay;$('clay').setAttribute('aria-pressed',String(clay));if(root)root.children.forEach(o=>o.material=materialFor(o));draw()};
$('reset').onclick=()=>setShot(shot);
function chrome(){labels=!labels;document.body.classList.toggle('clean',!labels);$('clean').textContent=labels?'净景':'显示控件';$('clean').setAttribute('aria-pressed',String(!labels))}
$('clean').onclick=chrome;
window.addEventListener('keydown',e=>{if(e.target instanceof HTMLSelectElement || !root || nav.walking)return;if(e.key==='ArrowRight')setShot(shot+1);if(e.key==='ArrowLeft')setShot(shot-1);if(e.key.toLowerCase()==='h')chrome()});
const key=new URLSearchParams(location.hash.slice(1)).get('campus');campus(Object.hasOwn(sites,key)?key:window.CAMPUS_START||Object.keys(sites)[0],true);
