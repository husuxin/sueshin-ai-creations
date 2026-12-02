// Units are metres in a toy-scale diorama. Positive Z faces the visitor.
(() => {
'use strict';
const byId = id => document.getElementById(id);
const canvas = byId('view');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({canvas, antialias:true, alpha:true});
} catch {
  byId('error').hidden = false;
  byId('home').hidden = true;
  return;
}
renderer.setPixelRatio(Math.min(Math.max(1.25, devicePixelRatio), 1.8));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.VSMShadowMap;
renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera();
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
scene.add(new THREE.HemisphereLight(0xfff5f3, 0xe5c8c0, 1.32));
const fill=new THREE.DirectionalLight(0xdbedff,.85);fill.position.set(5,4,-4);scene.add(fill);
const sun = new THREE.DirectionalLight(0xffebce, 2.1);
sun.position.set(-4,7,4);
sun.castShadow = true;
sun.shadow.mapSize.set(1024,1024);
sun.shadow.radius=4;sun.shadow.blurSamples=8;
Object.assign(sun.shadow.camera,{left:-8,right:8,top:8,bottom:-8});
sun.shadow.bias = -.0006;
sun.shadow.normalBias = .016;
scene.add(sun);
const {dog,mail,ears,carried,parcel,rest,glider}=buildCloudPostArt(THREE,scene);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let yaw=-.16,pitch=.21,rollStart=0,state='idle',previous=0;
let cameraYaw=yaw,cameraPitch=pitch,cameraZoom=1;
const target=new THREE.Vector3(0,.8,0);
const destination=new THREE.Vector3();
const ray=new THREE.Raycaster();
const pointer=new THREE.Vector2();
let drag=null, stamp=0, viewScale=1;
const lighting=createCloudLighting(THREE,renderer,scene,camera);
function changeScale(delta){
  viewScale=THREE.MathUtils.clamp(viewScale+delta,.8,1.8);
}
byId('closer').onclick=()=>changeScale(.2);
byId('wider').onclick=()=>changeScale(-.2);
byId('restore').onclick=()=>{yaw=-.16;pitch=.21;viewScale=1;};
const home=byId('home'),editor=byId('editor'),status=byId('status');
const stamps=[...document.querySelectorAll('.stamps button')];
function resize(){
  renderer.setSize(innerWidth,innerHeight,false);
  const aspect=innerWidth/innerHeight;
  const half=Math.max(3.64,6.00/aspect);
  Object.assign(camera,{left:-half*aspect,right:half*aspect,top:half,bottom:-half,near:.1,far:70});
  camera.updateProjectionMatrix();lighting.resize();
}
addEventListener('resize',resize);resize();
function updateCamera(dt){
  const editing=state==='writing';
  const narrow=innerWidth<600;
  destination.set(editing?-1.42:0,editing?(narrow?-.40:.73):1.12,editing?.3:0);
  const k=reduced.matches?1:1-Math.exp(-5*dt);
  target.lerp(destination,k);
  cameraYaw+=((editing||state==='flying'?-.16:yaw)-cameraYaw)*k;
  cameraPitch+=((editing||state==='flying'?.21:pitch)-cameraPitch)*k;
  cameraZoom+=((editing?1.45:state==='flying'?1:viewScale)-cameraZoom)*k;
  camera.zoom=cameraZoom;camera.updateProjectionMatrix();
  camera.position.set(Math.sin(cameraYaw)*15*Math.cos(cameraPitch),15*Math.sin(cameraPitch),Math.cos(cameraYaw)*15*Math.cos(cameraPitch)).add(target);
  camera.lookAt(target);
}
function setStatus(message){
  status.textContent=message;status.hidden=!message;
}
function write(){
  if(state!=='idle')return;
  state='writing';home.hidden=true;editor.hidden=false;
  setStatus('');stamps[stamp].focus({preventScroll:true});
}
function closeEditor(){
  if(state!=='writing')return;
  state='idle';editor.hidden=true;home.hidden=false;byId('start').focus();
}
byId('start').onclick=write;byId('cancel').onclick=closeEditor;
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeEditor();});
stamps.forEach((b,i)=>{b.onclick=()=>{stamp=i;stamps.forEach((item,j)=>item.setAttribute('aria-pressed',String(i===j)));};});
byId('post').onclick=()=>{
  if(state!=='writing')return;
  state='flying';rollStart=performance.now();editor.hidden=true;
  setStatus('信封正在滑进邮筒…');
  parcel.visible=true;
};
function hitMail(e){
  const rect=canvas.getBoundingClientRect();
  pointer.set((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2);
  ray.setFromCamera(pointer,camera);
  const first=ray.intersectObjects(scene.children,true).find(hit=>{
    for(let node=hit.object;node;node=node.parent)if(!node.visible)return false;
    return true;
  });
  for(let m=first?.object;m;m=m.parent)if(m===mail)return true;
  return false;
}
canvas.addEventListener('pointerdown',e=>{
  if(state!=='idle'||drag||e.button!==0)return;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch,moved:false};
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(Math.hypot(dx,dy)>5)drag.moved=true;
  if(drag.moved){yaw=drag.yaw-dx*.009;pitch=THREE.MathUtils.clamp(drag.pitch+dy*.006,.13,1.05);}
});
canvas.addEventListener('pointerup',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const click=!drag.moved;drag=null;
  if(click&&hitMail(e))write();
});
canvas.addEventListener('lostpointercapture',()=>{drag=null;});

const route=new THREE.CatmullRomCurve3([rest,new THREE.Vector3(2.25,1.15,1.55),new THREE.Vector3(2.95,2.4,2.1),new THREE.Vector3(3.95,3.35,.1),new THREE.Vector3(5.85,4.35,-2.2)]);
function finish(){
  state='idle';renderer.shadowMap.needsUpdate=true;dog.position.copy(rest);dog.rotation.set(0,0,0);dog.scale.setScalar(1);
  ears.forEach((ear,i)=>ear.rotation.z=0);
  carried.visible=parcel.visible=false;
  const note=byId('note').value.trim();
  setStatus(stamps[stamp].textContent+' · 已送达'+(note?'「'+note+'」':''));
  byId('note').value='';home.hidden=false;byId('start').textContent='再寄一封';byId('start').focus({preventScroll:true});
}
function deliver(now){
  const t=(now-rollStart)/(reduced.matches?1800:6200);
  if(t>=1){finish();return;}
  if(t<.22){
    const p=t/.22;
    parcel.position.set(-.17*(1-p),2.6-1.1*p,2.65-.42*p);
    parcel.rotation.z=.18*(1-p);parcel.scale.setScalar(.82*(1-Math.pow(p,3)));
  }else{
    if(parcel.visible)setStatus('大耳狗带着你的信出发了…');
    parcel.visible=false;carried.visible=true;
    const p=Math.min(1,(t-.22)/.71);
    dog.position.copy(route.getPointAt(reduced.matches?(p>.5?.70:0):p));
    dog.scale.setScalar(1-.98*THREE.MathUtils.smoothstep(p,.68,1));
    dog.rotation.z=reduced.matches?0:.1*Math.sin(p*2*Math.PI);
    ears.forEach((ear,i)=>ear.rotation.z=(i?1:-1)*(reduced.matches?.07:.34*Math.sin(p*33)));
  }
}
function frame(now){
  const dt=Math.min(.1,(now-previous)/1000);previous=now;
  if(state==='flying'){renderer.shadowMap.needsUpdate=true;deliver(now);}
  else if(!reduced.matches)dog.position.y=rest.y+.026*Math.sin(now*.0021);
  if(!reduced.matches)glider.position.y=3.45+.055*Math.sin(now*.0014);
  updateCamera(dt);lighting.draw();
  requestAnimationFrame(frame);
}
updateCamera(1);requestAnimationFrame(frame);
})();
