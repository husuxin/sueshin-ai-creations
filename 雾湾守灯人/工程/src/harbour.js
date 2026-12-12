import * as T from 'three';
import { STATIONS } from './voyage-data.js';
import { createTideBridge } from './tide-bridge.js';
import { craft, gulls } from './harbour-craft.js';
import { beacon, glowTexture } from './harbour-beacons.js';

const wood='#6b4832', iron='#3c4947', stone='#9d9586', brass='#c99859', rope='#bda282';

function makeBoat(scene) {
  const boat=new T.Group(), p=craft();
  scene.add(boat);
  // Build the stem, bilge and gunwale from the same stations as a clinker-built launch.
  const stations=[[-1.8,.14],[-1.35,.57],[-.6,.74],[.3,.77],[1.07,.57],[1.66,.26],[1.97,.03]];
  for(const side of [-1,1]){
    for(let row=0;row<4;row++){
      const points=[];
      const vertex=(index,k)=>{
        const [z,w]=stations[index];
        return [side*w*(.48+.13*k),.018+.109*k+.162*(z/1.98)**4,z];
      };
      for(let j=0;j<stations.length-1;j++) points.push(...vertex(j,row),...vertex(j+1,row),...vertex(j+1,row+1),
        ...vertex(j,row),...vertex(j+1,row+1),...vertex(j,row+1));
      const face=new T.BufferGeometry();face.setAttribute('position',new T.Float32BufferAttribute(points,3));
      face.computeVertexNormals();p.add(face,['#435b58','#914e35','#ab714b','#365d59'][row]);
    }
    p.cord(brass,stations.map(([z,w])=>[side*w,.463+.162*(z/1.98)**4,z]),.035,24);
  }
  for(const [z,w] of stations.slice(1,-1))p.box('#9e7652',0,.35,z,w*1.77,.065,.22);
  p.spar(wood,[0,.1,-.12],[0,3.14,-.12],.075,.037);
  p.spar(wood,[-.74,2.72,-.10],[.79,3.03,-.09],.045);
  for(const z of [-1.48,1.64])p.cord(rope,[[0,2.94,-.12],[.033,1.72,z*.55],[0,.47,z]],.017);
  // The sail bellies between its battens. A madder-red stripe makes it legible across the water.
  for(let r=0;r<7;r++){
    const panel=[];
    const vertex=(col,row)=>{
      const u=col/5, v=row/7;
      return [(-.88+1.69*u)*(1-.15*v),1.05+v*1.75+u*(.09+.20*v),
        -.10+.31*Math.sin(Math.PI*u)*Math.sin(Math.PI*(v*.8+.1))];
    };
    for(let col=0;col<5;col++)panel.push(...vertex(col,r),...vertex(col+1,r),...vertex(col+1,r+1),
      ...vertex(col,r),...vertex(col+1,r+1),...vertex(col,r+1));
    const fabric=new T.BufferGeometry();fabric.setAttribute('position',new T.Float32BufferAttribute(panel,3));
    fabric.computeVertexNormals();p.add(fabric,r===2?'#bf7151':r%2?'#e3c390':'#efd6a3');
  }
  p.spar(iron,[0,.43,1.27],[0,.98,1.27],.035);
  p.lathe('#ffd58f',0,.77,1.27,[[.1,0],[.14,.03],[.13,.21],[.09,.25]]);
  p.lathe(iron,0,.77,1.27,[[.16,.21],[.09,.30],[.03,.32]]);
  p.build(boat);
  return boat;
}

function buildQuayside(scene,world) {
  const houses=[[-3,19,.25,.85],[2,14,-.32,.7],[9.2,8.5,-.69,.78],[13.8,-3,.22,.95],[20,-5,.4,1.06]];
  const panes=[];
  houses.forEach(([x,z,angle,s],i)=>{
    const g=new T.Group();g.position.set(x,world.ground(x,z),z);g.rotation.y=angle;g.scale.setScalar(s);scene.add(g);
    const p=craft(), glass=craft(), frame='#745440',tile=['#465f68','#456966','#6c6460'][i%3];
    const plaster=['#ddc7a6','#c6c4ab','#e1c6a3'][i%3];
    p.box(stone,0,.23,0,3.85,.48,2.99);p.box(plaster,0,1.20,0,3.51,1.67,2.61);
    for(const xx of [-1.69,1.69]){
      for(const zz of [-1.31,1.31])p.box(frame,xx,1.18,zz,.13,1.76,.13);
      const face=new T.BufferGeometry();face.setAttribute('position',new T.Float32BufferAttribute([xx,2,-1.3,xx,2,1.3,xx,2.9,0],3));
      face.computeVertexNormals();p.add(face,plaster);
      p.spar(frame,[xx,1.98,0],[xx,2.82,0],.06);
    }
    for(const side of [-1,1]){
      const pitch=side*.46;
      p.box(tile,0,2.44,side*.80,4.16,.14,1.95,[pitch,0,0]);
      for(let r=0;r<4;r++){
        const zOff=.21+r*.41;
        p.box(r%2?'#577574':tile,0,2.91-zOff*.50,side*zOff,4.22,.105,.24,[pitch,0,0]);
      }
      // Purlins and bracketed eaves, baked into the house's existing mesh.
      for(const xx of [-1.82,-1.42,-.56,.56,1.42,1.82]){
        p.spar(frame,[xx,1.69,side*1.3],[xx,2.08,side*1.87],.048);
        p.spar(tile,[xx,2.95,0],[xx,2.02,side*1.8],.058);
      }
      for(const xx of [-1.5,1.5]){
        p.spar(iron,[xx,2.1,side*1.73],[xx,1.67,side*1.73],.014);
        glass.lathe('#ffbc59',xx,1.51,side*1.73,[[.055,0],[.101,.06],[.101,.24],[.055,.3]],8);
        for(const dy of [1.51,1.81])p.lathe(iron,xx,dy,side*1.73,[[.096,0],[.096,.035]],8);
      }
      p.box(frame,0,1.96,side*1.36,3.66,.12,.13);
      p.box(frame,-.12,1.05,side*1.34,.62,1.2,.09);
      p.box('#55716c',-.12,1.05,side*1.40,.47,1.05,.05);
      p.box(brass,.03,1.06,side*1.44,.04,.06,.035);
      for(const wx of [-1.10,.96]){
        p.box(frame,wx,1.27,side*1.35,.70,.77,.08);
        glass.box('#fff2ce',wx,1.27,side*1.40,.54,.57,.04);
        p.box(frame,wx,1.27,side*1.43,.044,.60,.03);
        p.box(frame,wx,1.30,side*1.43,.58,.042,.03);
        p.box('#9b8269',wx,.87,side*1.4,.83,.09,.22);
      }
    }
    p.spar('#687b7a',[-2.16,2.92,0],[2.16,2.92,0],.10);
    p.box('#958378',1.1,2.73,-.31,.43,.92,.45);p.box('#7b6e64',1.1,3.19,-.31,.53,.10,.55);
    p.build(g);
    const windows=glass.build(g);
    windows.material=new T.MeshBasicMaterial({color:'#52615a'});
    panes.push(windows.material);
    world.colliders.push({x,z,r:1.52*s});
  });
  return stage=>panes.forEach((pane,i)=>pane.color.set(stage>Math.floor(i*3/houses.length)?'#ffd090':'#596965'));
}

function pier(scene,world){
  const p=craft(), dock=new T.Group();
  dock.position.set(17.8,world.water+.12,11.4);scene.add(dock);
  for(let j=0;j<10;j++){
    p.box(j%3===1?'#956e50':wood,0,.18,-1.36+j*.3,1.94,.13,.285);
  }
  for(const x of [-.91,.91]){
    for(const z of [-1.24,1.22]){
      p.spar(iron,[x,-.81,z],[x,.89,z],.104,.079);
      p.lathe(rope,x,.82,z,[[.09,-.16],[.12,-.15],[.11,-.1],[.117,-.08],[.108,-.04],[.081,-.04]]);
    }
    p.cord(rope,[[x,.74,-1.24],[x,.55,0],[x,.74,1.22]],.028);
  }
  p.build(dock);
}

export function createHarbour({scene,world,fx,fire}) {
  const lightWindows=buildQuayside(scene,world);
  const bridge=createTideBridge(scene,world), texture=glowTexture();
  const stations=STATIONS.map((s,i)=>beacon(scene,world,s,i,texture));
  const boat=makeBoat(scene), birds=gulls(scene,world.water);
  const curve=new T.CatmullRomCurve3([[34,1],[28,2.5],[23,4],[19.5,6.2],[17.6,9.7]].map(([x,z])=>new T.Vector3(x,world.water+.08,z)));
  const pos=new T.Vector3(), dir=new T.Vector3();
  pier(scene,world);
  let t=0, clock=0, stage=0, glowClock=0;
  function repairState(n){
    stage=n;lightWindows(n);stations.forEach((b,i)=>b.setLit(i<n));
  }
  function burst(point) { for(let j=0;j<45;j++){const a=j*2.399;fx.spawn({kind:1,x:point.x+Math.cos(a)*.6,y:point.y,z:point.z+Math.sin(a)*.6,vx:Math.cos(a)*2,vy:1+j%7*.42,vz:Math.sin(a)*2,life:1.3,size:[.085,.012],colour:[1,.66,.22],grav:-1.3});} }
  function init(n){bridge.clear();repairState(n);t=n>=4?1:0; if(n===0)fire.ignite(STATIONS[0].x+.8,STATIONS[0].z,1.6,.35);}
  function repair(i) {
    const b=stations[i],s=STATIONS[i];burst(b.point);
    if(i===0){fire.quench(s.x,s.z,8);world.mark(s.x,s.z,3,1,.6);}
    if(i===1){fire.regrow(s.x,s.z,5,1);world.mark(s.x,s.z,5,3,1);}
    repairState(i+1);
  }
  function update(dt,charge,calling){
    bridge.update(dt);clock+=dt;glowClock+=dt;
    stations.forEach((b,i)=>b.update(clock,dt,i===stage?charge:0,i<stage));
    if(stage===0&&glowClock>.15){
      const p=stations[0].point;
      fx.spawn({kind:0,x:p.x+fx.rnd(.72),y:p.y-1.18,z:p.z+fx.rnd(.72),vx:.12,vy:.9,vz:0,life:.7,size:[.28,.1],colour:[1,.51,.15]});
      glowClock=0;
    }
    if(calling)t=Math.min(1,t+dt/4.8);
    curve.getPointAt(t,pos);curve.getTangentAt(t,dir);boat.position.copy(pos);
    boat.position.y+=Math.sin(clock*2)*.055;
    boat.rotation.set(0,Math.atan2(dir.x,dir.z),Math.sin(clock*1.6)*.032);
    birds(clock);
    return t>=1;
  }
  return {stations,boat,bridge,init,repair,update,burst,repairState};
}
