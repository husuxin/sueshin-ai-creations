import * as T from 'three';
import { craft, TAU, sweeper } from './harbour-craft.js';

const iron='#34494b', copper='#ad7842', gold='#e3b368', patina='#518984', teak='#644936';
const palette = [
  {stone:'#887e71', roof:'#994d37', band:'#ad583e', core:'#f4713d'},
  {stone:'#89927e', roof:'#44756a', band:'#637c4c', core:'#a6c87b'},
  {stone:'#a5aaa3', roof:'#426983', band:'#507f8b', core:'#88c8d8'},
];
const polar = (radius, y, angle) => [radius*Math.cos(angle), y, radius*Math.sin(angle)];
export function glowTexture() {
  const c = document.createElement('canvas'); c.width=c.height=96;
  const ctx=c.getContext('2d'), g=ctx.createRadialGradient(48,48,0,48,48,48);
  g.addColorStop(0,'#fff8d2');g.addColorStop(.12,'rgba(255,213,129,.92)');
  g.addColorStop(.39,'rgba(255,173,60,.27)');g.addColorStop(1,'rgba(255,166,58,0)');
  ctx.fillStyle=g;ctx.fillRect(0,0,96,96);
  return new T.CanvasTexture(c);
}
function foundation(parent,i) {
  const p=craft(), {stone,band}=palette[i];
  p.lathe(stone,0,0,0,[[0,.02],[1.25,.02],[1.25,.13],[1.15,.22],[.99,.24],[.97,.34],[.81,.38],[.62,.96],[.63,1.02],[0,1.02]]);
  p.lathe(iron,0,0,0,[[.99,.24],[1.01,.25],[.99,.28]]);
  p.lathe(band,0,0,0,[[.77,.49],[.74,.59],[.71,.68]]);
  p.lathe(gold,0,0,0,[[.78,.49],[.776,.51],[.772,.512]]);
  for(let k=0;k<12;k++) {
    const a=k*TAU/12;
    p.box(k%3===0?gold:copper,...polar(1.105,.222,a),k%3===0?.18:.09,.025,.038,[0,-a,0]);
    if(k%3===0) {
      p.add(new T.OctahedronGeometry(1),patina,...polar(.725,.63,a),[0,-a,0],[.055,.15,.085]);
    }
  }
  p.lathe(iron,0,0,0,[[.58,.91],[.73,.96],[.76,1.04],[.65,1.13],[0,1.13]]);
  return p.build(parent);
}
function lensHouse(parent,i) {
  const p=craft(), c=palette[i];
  p.lathe(copper,0,0,0,[[.46,.12],[.68,.16],[.7,.22],[.53,.30],[0,.30]]);
  for(let j=0;j<6;j++) {
    const a=j*TAU/6;
    p.spar(iron,polar(.54,.24,a),polar(.51,1.39,a),.041,.039);
    p.lathe(gold,...polar(.54,0,a),[[.047,.26],[.063,.27],[.056,.39],[.042,.41]],8);
    p.spar(copper,polar(.54,.29,a),polar(.52,.49,a+.4),.019);
    p.spar(copper,polar(.54,1.35,a),polar(.52,1.14,a-.4),.019);
  }
  const broad=i===0?.99:.87, crown=i===1?1.98:1.84;
  p.lathe(c.roof,0,0,0,[[0,1.36],[broad,1.36],[broad,1.43],[.67,1.5],[.35,1.72],[.17,crown],[0,crown]],12);
  p.lathe(gold,0,0,0,[[broad,1.36],[broad+.016,1.375],[broad,1.401]]);
  for(let j=0;j<6;j++){
    const a=j*TAU/6;
    p.cord(copper,[polar(broad,1.43,a),polar(.67,1.51,a),polar(.35,1.73,a),polar(.17,crown,a)],.019,8);
  }
  p.lathe(copper,0,0,0,[[.18,crown],[.14,crown+.06],[.075,crown+.08],[.04,crown+.29],[0,crown+.31]]);
  p.build(parent);
  const lens=craft();
  // Concentric Fresnel prisms and the brass retainers around a glowing, faceted wick.
  for(let row=0;row<7;row++){
    const a=(row-3)/3;
    const r=.30+.135*(1-a*a), y=.81+a*.33;
    lens.lathe(row%3===0?'#9dc8b9':'#7fa39b',0,0,0,[[r-.035,y-.023],[r,y],[r-.025,y+.015]],20);
  }
  for(const y of [.43,1.19])lens.lathe(gold,0,0,0,[[.20,y-.026],[.31,y],[.30,y+.032]]);
  lens.build(parent);
}
function frostCairn(parent) {
  const coals=craft(), ice=craft();
  for(let j=0;j<14;j++){
    const a=j*2.399, r=.98+(j%3)*.15;
    coals.add(new T.IcosahedronGeometry(1),j%4?'#5c4437':'#df793c',...polar(r,.16,a),[0,a,.12],[.25,.12,.20]);
    const p=polar(r,.18,a);
    ice.add(new T.OctahedronGeometry(1),j%2?'#a1e1e8':'#70b5c9',...p,[.31*Math.sin(a),a,.39*Math.cos(a)],[.12,.24+j%3*.12,.11]);
  }
  const bed=coals.build(parent);
  // A final wash of ash cools the orange cracks as the shards take over.
  const aged=bed.material.clone();
  aged.onBeforeCompile=bed.material.onBeforeCompile;
  bed.material=aged;
  return {coals:bed, ice:ice.build(parent)};
}
function livingCradle(parent) {
  const p=craft();
  for(let j=0;j<5;j++){
    const a=TAU*j/5;
    const path=[polar(1.18,.13,a),polar(.88,.77,a+.3),polar(.87,1.32,a+.86),
      polar(.84,1.96,a+1.23),polar(.68,2.5,a+1.42),polar(.88,2.88,a+1.62)];
    p.cord(j%2?teak:'#756148',path,.067);
    p.cord('#97a260',[polar(1.16,.12,a+.13),polar(.9,.79,a+.4),polar(.86,1.3,a+.94),polar(.86,1.96,a+1.31)],.024);
    for(let q=2;q<6;q++){
      const side=q%2?-1:1, b=a+q*.29;
      const [x,y,z]=path[q], length=.27+(q%2)*.08;
      const center=[x+Math.cos(b)*.13,y+.12,z+Math.sin(b)*.13];
      p.add(new T.OctahedronGeometry(1),q%2?'#92b86e':'#6e9e68',...center,[.41*Math.sin(b),b,.68*side],[.115,length,.09]);
      if(q===5)p.add(new T.IcosahedronGeometry(1),'#ecbe82',x,y+.07,z,[0,b,0],[.074,.12,.074]);
    }
  }
  return p.build(parent);
}
function windInstrument(parent) {
  const p=craft();
  // Four graduating chimes hang from the compass yoke. Their flared lips are hollow.
  p.lathe(copper,0,0,0,[[.1,-.19],[.12,-.10],[.075,.10],[.05,.27],[0,.39]]);
  for(let j=0;j<4;j++){
    const a=j*TAU/4, end=polar(1.02,.02,a), x=end[0],z=end[2];
    p.spar(gold,[0,0,0],end,.039,.026);
    p.spar(teak,end,[x,-.18,z],.013);
    const h=.24+j*.076;
    p.lathe(j%2?copper:patina,x,-.18-h,z,[[.095,.01],[.125,.0],[.127,.035],[.085,.08],[.068,h],[.054,h+.018]],12);
    p.add(new T.IcosahedronGeometry(.047),gold,x,-.20-h,z);
  }
  return p.build(parent);
}
export function beacon(scene,world,s,i,texture) {
  const base=new T.Group();base.position.set(s.x,world.ground(s.x,s.z),s.z);scene.add(base);
  foundation(base,i);
  const lantern=new T.Group();base.add(lantern);lantern.position.y=1;
  lensHouse(lantern,i);
  const core=new T.MeshBasicMaterial({color:palette[i].core});
  const wick=new T.Mesh(new T.OctahedronGeometry(.27),core);
  wick.scale.set(.91,1.70,.91);wick.position.y=.81;lantern.add(wick);
  const glow=new T.Sprite(new T.SpriteMaterial({map:texture,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  glow.position.y=.81;lantern.add(glow);
  const beam=sweeper(lantern);
  const frost=i===0?frostCairn(base):null;
  const cradle=i===1?livingCradle(base):null;
  const vane=i===2?windInstrument(base):null;
  if(vane)vane.position.y=3.04;
  function update(time,dt,charge,lit) {
    wick.rotation.y=time*.63;
    glow.visible=lit;beam.visible=lit;
    if(lit){
      glow.scale.setScalar(2.48+.12*Math.sin(time*1.7+i));
      beam.rotation.y=time*.34+i*2.1;
    }
    if(frost){
      frost.ice.visible=lit||charge>.025;
      frost.ice.scale.y=lit?1:Math.max(.03,charge);
      frost.coals.scale.y=1-.58*(lit?1:charge);
    }
    if(cradle){
      const growth=lit?1:charge;
      cradle.scale.y=.32+.68*growth;
      lantern.rotation.z=.32*(1-growth);
      lantern.position.y=.69+.31*growth;
    }
    if(vane)vane.rotation.y+=dt*(lit?1.1:.18+charge*4.5);
  }
  function setLit(lit){
    core.color.set(lit?'#ffe3a1':palette[i].core);
    if(frost)frost.coals.material.color.set(lit?'#455865':'#ffffff');
    update(0,0,0,lit);
  }
  return {g:base, point:new T.Vector3(s.x,base.position.y+1.55,s.z),update,setLit};
}
