import * as T from 'three';
import { STATIONS } from './voyage-data.js';
import {createTideBridge} from './tide-bridge.js';
const TAU = Math.PI*2;
const mat = (c, glow=false) => glow ? new T.MeshBasicMaterial({color:c,side:T.DoubleSide}) : new T.MeshStandardMaterial({color:c, emissive:c, emissiveIntensity:.29, roughness:.85, flatShading:true});
const wood=mat('#68462e'), black=mat('#364744'), stone=mat('#a99c86'), roof=mat('#285563'), brass=mat('#c48d48'), sail=mat('#f4d39a'), leaf=mat('#82ab55');
function mesh(g, geo, material, x,y,z) {const o=new T.Mesh(geo,material); o.position.set(x,y,z);g.add(o);return o;}
const box=(g,m,x,y,z,w,h,d)=>mesh(g,new T.BoxGeometry(w,h,d),m,x,y,z);
const cone=(g,m,x,y,z,top,base,h,n=8)=>mesh(g,new T.CylinderGeometry(top,base,h,n),m,x,y,z);
function spar(g,m,a,b,r) {
  const p=new T.Vector3(...a), q=new T.Vector3(...b), d=q.clone().sub(p), mid=p.addScaledVector(d,.5);
  const o=cone(g,m,mid.x,mid.y,mid.z,r,r,d.length(),6); o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return o;
}
function roofOf(g,y,r) {
  cone(g,roof,0,y,0,r*.38,r,.29,8);
  cone(g,roof,0,y+.26,0,.065,r*.43,.28,8);
  cone(g,brass,0,y+.52,0,.025,.075,.28,8);
}
function glowSprite() {
  const c=document.createElement('canvas');c.width=c.height=64;
  const ctx=c.getContext('2d'), gr=ctx.createRadialGradient(32,32,0,32,32,32);
  gr.addColorStop(0,'#fff2b9');gr.addColorStop(.2,'rgba(255,187,76,.85)');gr.addColorStop(1,'rgba(255,150,40,0)');ctx.fillStyle=gr;ctx.fillRect(0,0,64,64);
  return new T.CanvasTexture(c);
}
function beacon(scene, world, s,i, haloTexture) {
  const g=new T.Group();g.position.set(s.x,world.ground(s.x,s.z),s.z);scene.add(g);
  cone(g,stone,0,.13,0,1,1.3,.26,8);cone(g,black,0,.36,0,.76,.96,.2,8);
  cone(g,stone,0,.68,0,.5,.65,.54,8);cone(g,brass,0,1,0,.63,.57,.13);
  const lantern=new T.Group();g.add(lantern);lantern.position.y=1;
  cone(lantern,black,0,.2,0,.68,.61,.22);
  const core=mat('#735d4c',true);
  const crystal=mesh(lantern,new T.OctahedronGeometry(.36),core,0,.79,0);crystal.scale.y=1.47;
  for(let j=0;j<6;j++){const a=j*TAU/6;cone(lantern,wood,.53*Math.cos(a),.77,.53*Math.sin(a),.044,.056,1.12,5);}
  roofOf(lantern,1.44,.92);
  const glow=new T.Sprite(new T.SpriteMaterial({map:haloTexture,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));glow.position.y=.81;glow.scale.setScalar(2.7);lantern.add(glow);
  const reeds=new T.Group();g.add(reeds);
  for(let j=0;j<6;j++){
    const a=TAU*j/6, x=Math.cos(a),z=Math.sin(a);
    const tip=[x*.57,1.75+(j%2)*.3,z*.6];
    spar(reeds,wood,[x*.9,.17,z*.9],tip,.055);const bud=mesh(reeds,new T.OctahedronGeometry(.19),leaf,tip[0],tip[1],tip[2]);bud.scale.set(.65,1.8,.6);bud.rotation.z=x*.5;
  }
  const vane=new T.Group();g.add(vane);vane.position.set(0,2.9,0);
  for(let j=0;j<4;j++){const arm=new T.Group();vane.add(arm);arm.rotation.y=j*TAU/4;box(arm,brass,.56,0,0,1.12,.045,.045);cone(arm,brass,1.04,-.19,0,.07,.15,.32,8);}
  const emberGroup=new T.Group();g.add(emberGroup);
  for(let j=0;j<7;j++){let a=j*TAU/7;const o=mesh(emberGroup,new T.IcosahedronGeometry(.21,0),mat(j%2?'#a64222':'#ff8437',true),Math.cos(a)*.91,.22,Math.sin(a)*.91);o.scale.y=.43;}
  return {g,lantern,core,glow,crystal,reeds,vane,emberGroup,point:new T.Vector3(s.x,g.position.y+1.38,s.z),i};
}
function makeBoat(scene) {
  const g=new T.Group();scene.add(g);
  const hull=new T.Shape();hull.moveTo(-.2,-1.8);hull.quadraticCurveTo(-.95,-.6,-.72,.95);hull.quadraticCurveTo(-.61,1.55,0,1.94);hull.quadraticCurveTo(.8,1.13,.78,0);hull.quadraticCurveTo(.7,-1.5,-.2,-1.8);
  const geo=new T.ExtrudeGeometry(hull,{depth:.36,bevelEnabled:true,bevelSize:.11,bevelThickness:.1,bevelSegments:1});geo.rotateX(-Math.PI/2);mesh(g,geo,wood,0,.01,0);
  for(let j=0;j<5;j++)box(g,brass,0,.43,-1.1+j*.46,1.19,.055,.12);
  cone(g,wood,0,1.65,0,.04,.072,2.55);
  const cloth=new T.BufferGeometry();cloth.setAttribute('position',new T.Float32BufferAttribute([-.78,1.07,-.05,.84,1.17,.05,.62,2.85,-.05,-.78,1.07,-.05,.62,2.85,-.05,-.55,2.58,-.12],3));cloth.computeVertexNormals();
  const fabric=sail.clone();fabric.side=T.DoubleSide;mesh(g,cloth,fabric,0,0,0);
  for(const h of [1.32,1.78,2.2,2.61])spar(g,wood,[-.58,h,-.12],[.67,h+.12,-.06],.027);
  cone(g,mat('#ffca72',true),0,.9,1.2,.1,.15,.3);return g;
}
function buildQuayside(scene,world) {
  const plaster=mat('#e5cfa8'), tile=mat('#425c64'), frame=mat('#705344'), pane=mat('#ffcd7e',true);
  for(const [x,z,r,s] of [[-3,19,.25,.85],[2,14,-.32,.7],[9.2,8.5,-.69,.78],[13.8,-3,.22,.95],[20,-5,.4,1.06]]) {
    const g=new T.Group();g.position.set(x,world.ground(x,z),z);g.rotation.y=r;g.scale.setScalar(s);scene.add(g);
    box(g,stone,0,.25,0,3.9,.5,2.95);box(g,plaster,0,1.17,0,3.5,1.7,2.6);
    for(const xx of [-1.7,0,1.7])for(const zz of [-1.31,1.31])box(g,frame,xx,1.18,zz,.12,1.72,.12);
    for(const side of [-1,1]){const slope=box(g,tile,0,2.35,side*.83,4.2,.16,2.1);slope.rotation.x=side*.42;
      box(g,frame,0,1.92,side*1.34,3.65,.12,.12);
      for(const wx of [-1,.87]){box(g,frame,wx,1.21,side*1.34,.78,.65,.07);box(g,pane,wx,1.21,side*1.39,.60,.49,.045);box(g,frame,wx,1.21,side*1.43,.055,.52,.03);}}
    spar(g,tile,[-2.16,2.85,0],[2.16,2.85,0],.12);
    world.colliders.push({x,z,r:1.52*s});
  }
}
export function createHarbour({scene,world,fx,fire}) {
  buildQuayside(scene,world);
  const bridge=createTideBridge(scene,world);
  const tex=glowSprite(), stations=STATIONS.map((s,i)=>beacon(scene,world,s,i,tex)),boat=makeBoat(scene);
  const curve=new T.CatmullRomCurve3([[34,1],[28,2.5],[23,4],[19.5,6.2],[17.6,9.7]].map(([x,z])=>new T.Vector3(x,world.water+.08,z)));
  const dock=new T.Group();scene.add(dock);dock.position.set(17.8,world.water+.12,11.4);
  for(let j=0;j<9;j++)box(dock,wood,0,.2,j*.34-1.3,1.94,.14,.28);
  for(const x of [-.9,.9])for(const z of [-1.2,1])cone(dock,black,x,-.15,z,.07,.1,1.4);
  let t=0, clock=0, stage=0, glowClock=0;
  function repairState(n){stage=n;stations.forEach((b,i)=>{
    const lit=i<n; b.core.color.set(lit?'#ffdb81':['#f75b31','#a4bd82','#a0c5c2'][i]);b.glow.visible=lit;b.reeds.visible=i===1;b.vane.visible=i===2;b.emberGroup.visible=i===0&&!lit;
    b.lantern.rotation.z=i===1&&!lit?.39:0;b.reeds.scale.y=lit?1:.34;
  });}
  function burst(point) { for(let j=0;j<45;j++){const a=j*2.399;fx.spawn({kind:1,x:point.x+Math.cos(a)*.6,y:point.y,z:point.z+Math.sin(a)*.6,vx:Math.cos(a)*2,vy:1+j%7*.42,vz:Math.sin(a)*2,life:1.3,size:[.085,.012],colour:[1,.66,.22],grav:-1.3});} }
  function init(n){bridge.clear();repairState(n);t=n>=4?1:0; if(n===0) fire.ignite(STATIONS[0].x+.8,STATIONS[0].z,1.6,.35);}
  function repair(i) {const b=stations[i],s=STATIONS[i];burst(b.point);if(i===0){fire.quench(s.x,s.z,8);world.mark(s.x,s.z,3,1,.6);} if(i===1){fire.regrow(s.x,s.z,5,1);world.mark(s.x,s.z,5,3,1);} repairState(i+1);}
  function update(dt,charge,calling){bridge.update(dt);clock+=dt;glowClock+=dt;for(const [i,b] of stations.entries()){
    b.crystal.rotation.y=clock*.6;b.glow.scale.setScalar(2.7+.22*Math.sin(clock*2+i));
    if(i===1 && stage===1){b.reeds.scale.y=.34+.66*charge;b.lantern.rotation.z=.39*(1-charge);}
    if(i===2)b.vane.rotation.y+=dt*(stage>2?1.3:.18+charge*5);
    if(i===0 && stage===0 && glowClock>.15){const p=b.point;fx.spawn({kind:0,x:p.x+fx.rnd(.72),y:p.y-.95,z:p.z+fx.rnd(.72),vx:.12,vy:.9,vz:0,life:.7,size:[.28,.1],colour:[1,.51,.15]});glowClock=0;}
  }
  if(calling)t=Math.min(1,t+dt/4.8);
  const pos=curve.getPointAt(t),dir=curve.getTangentAt(t);boat.position.copy(pos);boat.position.y+=Math.sin(clock*2)*.055;boat.rotation.set(0,Math.atan2(dir.x,dir.z),Math.sin(clock*1.6)*.032);
  return t>=1;}
  return {stations,boat,bridge,init,repair,update,burst,repairState};
}
