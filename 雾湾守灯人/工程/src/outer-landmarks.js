// The three instruments are visible landmarks on the same terrain as the harbour.
import * as T from 'three';
import {craft,TAU} from './harbour-craft.js';
const wood='#895b3f', dark='#374c4e', brass='#d1a465', patina='#518e90', rock='#9c9786';
function site(scene,world,x,z){
  const root=new T.Group();root.position.set(x,world.ground(x,z),z);scene.add(root);
  return root;
}
function wheelSite(scene,world){
  const root=site(scene,world,-55,15), frame=craft(), wheel=craft(), ice=craft();
  for(const side of [-1,1]){
    frame.box(rock,side*2.55,.19,-.3,.99,.92,2.15);
    for(const dz of [-.85,.24])frame.spar(wood,[side*2.58,.48,dz],[side*2.42,3.14,-.25],.19,.14);
    frame.spar(brass,[side*2.42,3.14,-.25],[side*1.75,3.1,-.25],.13);
  }
  frame.box(wood,0,3.32,-.55,5.48,.24,.35);
  frame.spar(wood,[-2.5,2.9,-.5],[-1.15,3.91,-.55],.12);
  frame.spar(wood,[2.5,2.9,-.5],[1.15,3.91,-.55],.12);
  frame.box('#4e7774',0,3.94,-.55,3.15,.15,.77);
  for(let j=0;j<12;j++){
    const a=j*TAU/12, c=Math.cos(a),s=Math.sin(a);
    wheel.spar(wood,[0,0,0],[c*1.72,s*1.72,0],.085);
    wheel.box('#bd9168',c*1.75,s*1.75,0,.29,.66,.61,[0,0,a]);
    const b=(j+1)*TAU/12;
    for(const side of [-.27,.27])wheel.spar(patina,[c*1.62,s*1.62,side],[Math.cos(b)*1.62,Math.sin(b)*1.62,side],.088);
  }
  wheel.add(new T.CylinderGeometry(.34,.43,.73,12),brass,0,0,0,[Math.PI/2,0,0]);
  for(let j=0;j<9;j++){
    const a=j*2.4, r=.36+j%3*.15;
    ice.add(new T.OctahedronGeometry(1),j%2?'#a6e3e7':'#65a9bb',Math.cos(a)*r,Math.sin(a)*r,.47,[0,0,a],[.22,.56,.19]);
  }
  frame.build(root);const rotor=wheel.build(root), frost=ice.build(root);
  rotor.position.set(0,1.92,.06);frost.position.copy(rotor.position);
  const target=new T.Vector3(root.position.x,root.position.y+1.98,root.position.z+.47);
  world.colliders.push({x:root.position.x,z:root.position.z,r:1.72});
  return {point:()=>target,pose(steps,progress,time){frost.visible=steps===0;rotor.rotation.z=steps===2?time*.63:steps===1?progress*.52:0;}};
}
const bedOffsets=[[-2.8,1.2],[2.2,-.65],[.25,-5.0]];
function gardenSite(scene,world){
  const root=site(scene,world,-23,-47), arch=craft();
  for(const side of [-1,1]){
    arch.spar(wood,[side*3.9,-.53,-6.8],[side*3.5,3.5,-6.8],.16,.12);
    arch.spar(wood,[side*3.5,2.4,-6.8],[side*2.4,3.67,-6.8],.10);
    arch.cord('#73926a',[[side*3.87,-.2,-6.65],[side*3.42,1.5,-6.6],[side*3.55,2.65,-6.68],[side*2.78,3.6,-6.7]],.051);
  }
  arch.box(patina,0,3.62,-6.8,7.95,.23,.38);
  arch.cord(brass,[[-3.4,3.43,-6.7],[0,2.95,-6.68],[3.4,3.43,-6.7]],.034);
  arch.build(root);
  const beds=bedOffsets.map(([x,z],idx)=>{
    const bed=site(scene,world,root.position.x+x,root.position.z+z), box=craft(), plants=craft();
    box.box('#645347',0,.22,0,2.68,.54,1.63);
    for(const k of [-1,1]){
      box.box(wood,0,.53,k*.87,2.91,.29,.15);box.box('#a57850',k*1.39,.52,0,.16,.31,1.77);
    }
    box.build(bed);
    const water=new T.Mesh(new T.PlaneGeometry(2.64,1.64),new T.MeshBasicMaterial({color:'#6faeb5'}));
    water.rotation.x=-Math.PI/2;water.position.y=.55;bed.add(water);
    const sprigs=new T.Group();sprigs.position.y=.51;bed.add(sprigs);
    for(let j=0;j<7;j++){
      const xx=-1+(j%4)*.63,zz=j<4?-.37:.32,h=1.05+.58*Math.sin(j*3+idx);
      plants.spar('#6a8450',[xx,0,zz],[xx+.10,h,zz],.051,.022);
      for(let k=0;k<3;k++){
        plants.add(new T.OctahedronGeometry(1),['#92b274','#acc87d','#689c76'][k],xx+(k%2?.12:-.08),h*(.31+k*.17),zz,[0,j*.8,k%2?-.71:.66],[.12,.26,.11]);
      }
      plants.add(new T.IcosahedronGeometry(1),['#e2b96f','#d99e90','#c6b5d9'][idx],xx+.1,h,zz,[0,0,0],[.12,.15,.12]);
    }
    plants.build(sprigs);
    return {water,sprigs,point:new T.Vector3(bed.position.x,bed.position.y+1.02,bed.position.z)};
  });
  return {point:step=>beds[Math.min(2,Math.floor(step/2))].point,pose(steps,progress){
    beds.forEach((b,i)=>{
      const local=steps-i*2;b.water.visible=local>=1||local===0&&progress>.05;
      b.water.scale.x=local>=1?1:Math.max(.01,progress);
      b.sprigs.scale.y=local>=2?1:local===1?.15+progress*.85:.15;
    });
  }};
}
function observatory(scene,world){
  const root=site(scene,world,53,-23), mount=craft(), orbit=craft(), needle=craft();
  mount.lathe(rock,0,0,0,[[0,-.48],[2.56,-.48],[2.47,.23],[2.33,.34],[2.1,.41],[2.05,.56],[0,.56]],16);
  mount.lathe(dark,0,0,0,[[0,.55],[1.08,.56],[.89,.77],[.45,1.18],[.33,1.95],[0,2.07]]);
  for(const side of [-1,1]){
    mount.spar(patina,[side*.9,.68,0],[side*1.73,2.75,0],.125,.085);
    mount.add(new T.IcosahedronGeometry(.17),brass,side*1.73,2.75,0);
  }
  for(const [radius,angles,tint] of [[1.69,[0,0,0],brass],[1.51,[.58,.49,.14],patina],[1.21,[-.55,-.54,.2],brass]]){
    orbit.add(new T.TorusGeometry(radius,.065,7,54),tint,0,0,0,angles);
  }
  for(let j=0;j<24;j++){
    const a=TAU*j/24,r=1.64;
    orbit.box(j%6===0?'#fff2be':brass,r*Math.cos(a),r*Math.sin(a),.04,j%6===0?.31:.14,.046,.07,[0,0,a]);
  }
  needle.spar(brass,[0,-.26,.26],[0,1.28,.26],.054,.024);
  needle.add(new T.OctahedronGeometry(1),'#ffcd7c',0,1.40,.26,[0,0,0],[.16,.27,.10]);
  mount.build(root);
  const astrolabe=orbit.build(root),hand=needle.build(root);
  astrolabe.position.y=hand.position.y=2.70;
  const core=new T.Mesh(new T.IcosahedronGeometry(.43,1),new T.MeshBasicMaterial({color:'#86b9c9'}));
  core.position.set(0,2.70,.1);root.add(core);
  world.colliders.push({x:root.position.x,z:root.position.z,r:1.1});
  const point=new T.Vector3(root.position.x,root.position.y+2.70,root.position.z+.1);
  return {point:()=>point,pose(steps,progress,time){
    hand.rotation.z=-progress*TAU;astrolabe.rotation.y=steps===3?time*.40:steps===1?.24:0;
    core.rotation.y=time*.38;core.material.color.setHex(steps===3?0xffcc7e:steps===2?0xe4d7ba:0x86b9c9);
  }};
}
export function outerLandmarks(scene,world){return [wheelSite(scene,world),gardenSite(scene,world),observatory(scene,world)];}
