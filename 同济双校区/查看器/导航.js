import * as T from 'three';
export function navigatorUI({canvas,camera,controls,renderer,data,redraw,onMode}){
 const ctx=canvas.getContext('2d'),back=document.createElement('canvas');
 back.width=480;back.height=336;canvas.width=480;canvas.height=336;
 const board=back.getContext('2d');let features=[],roads=[],blocks=[],water=[],bounds,field,scale=1,left=0,top=0;
 let walking=false,yaw=0,pitch=0,pan=null,pressed=new Set(),tick=0,previous=0,saved;
 const W=480,H=336;
 const poly=(p,ring)=>{let v=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const a=ring[i],b=ring[j];if((a[1]>p[1])!==(b[1]>p[1]) && p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])v=!v;
 }return v};
 function contains(f,x,z){const b=f.b;if(x<b[0]||z<b[1]||x>b[2]||z>b[3])return false;const r=f.g.coordinates;return poly([x,z],r[0])&&!r.slice(1).some(a=>poly([x,z],a))}
 function box(f){const coords=f.g.type==='Polygon'?f.g.coordinates[0]:f.g.coordinates;
  return [Math.min(...coords.map(p=>p[0])),Math.min(...coords.map(p=>p[1])),Math.max(...coords.map(p=>p[0])),Math.max(...coords.map(p=>p[1]))]}
 function drawShape(f){
  board.beginPath();const line=f.g.type==='LineString',rings=line?[f.g.coordinates]:f.g.coordinates;
  for(const r of rings){r.forEach(([x,z],i)=>{const xx=left+x*scale,yy=top+z*scale;if(!i)board.moveTo(xx,yy);else board.lineTo(xx,yy)});if(!line)board.closePath()}
  if(line){board.strokeStyle=f.k==='stream'?'#82aea5':'#f9f7ed';board.lineWidth=f.k==='stream'?2:1.5;board.stroke()}else{
   board.fillStyle=({base:'#c7d5bb',water:'#80aca5',building:'#9d9d8c',sport:'#bb9f82',green:'#a7bd97',plaza:'#e0d7bf'})[f.k]||'#d4d6c1';board.fill('evenodd');
  }
 }
 function setCampus(key){
  stopWalk(false);features=data[key].features.filter(f=>f.g);
  for(const f of features)f.b=box(f);
  field=features.filter(f=>f.k==='base');bounds=[0,1,2,3].map(i=>Math[i<2?'min':'max'](...field.map(f=>f.b[i])));roads=features.filter(f=>f.k==='road'&&f.g.type==='LineString');
  blocks=features.filter(f=>f.k==='building'&&!['7099861','1364682826','263926504','263926505'].includes(f.id));
  water=features.filter(f=>f.k==='water');scale=Math.min((W-20)/(bounds[2]-bounds[0]),(H-16)/(bounds[3]-bounds[1]));
  left=(W-(bounds[2]-bounds[0])*scale)/2-bounds[0]*scale;top=(H-(bounds[3]-bounds[1])*scale)/2-bounds[1]*scale;
  board.fillStyle='#eef0e7';board.fillRect(0,0,W,H);
  for(const k of ['base','green','water','stream','plaza','sport','road','building'])for(const f of features)if(f.k===k)drawShape(f);
 }
 function nearest(x,z,bridgeOnly=false){
  let best=Infinity,result=[x,z];
  for(const f of roads){if(bridgeOnly&&!f.t?.bridge)continue;
   const pts=f.g.coordinates;
   for(let i=1;i<pts.length;i++){
    const a=pts[i-1],b=pts[i],dx=b[0]-a[0],dz=b[1]-a[1];
    const t=T.MathUtils.clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1),0,1);
    const xx=a[0]+t*dx,zz=a[1]+t*dz,d=(xx-x)**2+(zz-z)**2;
    if(d<best){best=d;result=[xx,zz]}
   }
  }return {point:result,dist:Math.sqrt(best)};
 }
 function passable(x,z){
  return field.some(f=>contains(f,x,z))&&!blocks.some(f=>contains(f,x,z))&&(!water.some(f=>contains(f,x,z))||nearest(x,z,true).dist<5.5)
 }
 function paint(){
  if(!field)return;ctx.drawImage(back,0,0);
  const p=walking?camera.position:controls.target;const cx=T.MathUtils.clamp(left+p.x*scale,5,W-5),cy=T.MathUtils.clamp(top+p.z*scale,6,H-6);
  const dir=camera.getWorldDirection(new T.Vector3()),theta=Math.atan2(dir.z,dir.x);
  const radius=walking?36:Math.min(125,Math.max(15,camera.position.distanceTo(controls.target)*scale*.36));
  ctx.fillStyle='rgba(171,87,49,.21)';ctx.strokeStyle='#b35330';ctx.lineWidth=2;ctx.beginPath();
  ctx.moveTo(cx,cy);ctx.arc(cx,cy,radius,theta-.48,theta+.48);ctx.closePath();ctx.fill();ctx.stroke();
  ctx.beginPath();ctx.arc(cx,cy,6,0,Math.PI*2);ctx.fillStyle='#ad4c2f';ctx.fill();ctx.strokeStyle='#fff7dd';ctx.stroke();
  canvas.dataset.position=[p.x,p.z,dir.x,dir.z].map(v=>v.toFixed(2)).join(',');canvas.dataset.range=camera.position.distanceTo(controls.target).toFixed(2);
 }
 function face(){const f=new T.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));controls.target.copy(camera.position).addScaledVector(f,12);camera.lookAt(controls.target);paint();redraw()}
 function place(x,z){
  const q=nearest(x,z).point;
  if(walking){let [xx,zz]=passable(x,z)?[x,z]:q;if(!passable(xx,zz))return;camera.position.set(xx,1.92,zz);face()}
  else{const tx=T.MathUtils.clamp(x,bounds[0],bounds[2]),tz=T.MathUtils.clamp(z,bounds[1],bounds[3]);const d=new T.Vector3(tx-controls.target.x,0,tz-controls.target.z);controls.target.add(d);camera.position.add(d);controls.update();redraw()}
 }
 function seek(e){const rc=canvas.getBoundingClientRect();place(((e.clientX-rc.left)*W/rc.width-left)/scale,((e.clientY-rc.top)*H/rc.height-top)/scale)}
 canvas.addEventListener('pointerdown',e=>{if(!field)return;canvas.setPointerCapture(e.pointerId);seek(e)});
 canvas.addEventListener('pointermove',e=>{if(canvas.hasPointerCapture(e.pointerId))seek(e)});
 function zoom(f){
  if(walking){camera.fov=T.MathUtils.clamp(camera.fov*f,32,82);camera.updateProjectionMatrix();redraw();return}
  const v=camera.position.clone().sub(controls.target);v.setLength(T.MathUtils.clamp(v.length()*f,controls.minDistance,controls.maxDistance));camera.position.copy(controls.target).add(v);controls.update();redraw();
 }
 canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(e.deltaY>0?1.12:.89)},{passive:false});
 function stopWalk(restore=true){
  if(!walking)return;walking=false;controls.enabled=true;pressed.clear();cancelAnimationFrame(tick);tick=0;pan=null;camera.fov=38;camera.updateProjectionMatrix();
  if(restore&&saved){camera.position.copy(saved.pos);controls.target.copy(saved.target);controls.update()}
  onMode(false);redraw();
 }
 function toggle(){
  if(walking){stopWalk();return}if(!field)return;
  saved={pos:camera.position.clone(),target:controls.target.clone()};const d=camera.getWorldDirection(new T.Vector3());yaw=Math.atan2(d.x,-d.z);pitch=.035;
  const origin=nearest(controls.target.x,controls.target.z).point;
  walking=true;controls.enabled=false;camera.fov=64;camera.updateProjectionMatrix();camera.position.set(origin[0],1.92,origin[1]);face();onMode(true);
 }
 const dom=renderer.domElement;
 dom.addEventListener('pointerdown',e=>{if(!walking)return;pan={id:e.pointerId,x:e.clientX,y:e.clientY};dom.setPointerCapture(e.pointerId)});
 dom.addEventListener('pointermove',e=>{if(!walking||pan?.id!==e.pointerId)return;yaw+=(pan.x-e.clientX)*.004;pitch=T.MathUtils.clamp(pitch+(e.clientY-pan.y)*.004,-1.35,1.40);pan.x=e.clientX;pan.y=e.clientY;face()});
 dom.addEventListener('pointerup',()=>pan=null);dom.addEventListener('pointercancel',()=>pan=null);
 function move(time){
  tick=0;if(!walking||!pressed.size)return;const dt=Math.min(.09,(time-previous)/1000);previous=time;
  let forward=Number(pressed.has('w'))-Number(pressed.has('s')),side=Number(pressed.has('d'))-Number(pressed.has('a'));
  const norm=Math.hypot(forward,side)||1;forward/=norm;side/=norm;
  const dx=(Math.sin(yaw)*forward+Math.cos(yaw)*side)*dt*7,dz=(-Math.cos(yaw)*forward+Math.sin(yaw)*side)*dt*7;
  const p=camera.position;if(passable(p.x+dx,p.z))p.x+=dx;if(passable(p.x,p.z+dz))p.z+=dz;face();tick=requestAnimationFrame(move);
 }
 function hold(k){pressed.add(k);if(!tick){const now=performance.now();previous=now-42;move(now)}}
 const keys={w:'w',s:'s',a:'a',d:'d',ArrowUp:'w',ArrowDown:'s',ArrowLeft:'a',ArrowRight:'d'};
 window.addEventListener('keydown',e=>{const k=keys[e.key];if(!walking||!k||e.target.tagName==='SELECT')return;e.preventDefault();hold(k)});
 window.addEventListener('keyup',e=>pressed.delete(keys[e.key]));window.addEventListener('blur',()=>{pressed.clear();pan=null});
 for(const b of document.querySelectorAll('[data-move]')){
  b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);hold(b.dataset.move)};
  b.onlostpointercapture=()=>pressed.delete(b.dataset.move);
 }
 return {setCampus,paint,zoom,toggle,stopWalk,get walking(){return walking}};
}
