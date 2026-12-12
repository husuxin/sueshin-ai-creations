import * as T from 'three';
import {craft,TAU} from './harbour-craft.js';
import {glowTexture} from './harbour-beacons.js';

const route=[
  ['渡口星',-.9,25.3,'water','growth','溪畔的旧灯座里，还藏着一粒种子。'],
  ['镜湖星',-15,2.5,'water','frost','让奔流的溪水凝成一面镜子。'],
  ['石环星',5,-31,'frost','wind','让北风吹响石环里结霜的铃。'],
  ['崖顶星',43,-18,'water','lightning','将天上的电光引进铜制星盘。'],
  ['归帆星',33,1,'water','wind','送一阵海风，让停泊的船再度扬帆。'],
];
const spellsNeeded={
  water:['X 水涌',9],frost:['2 霜流',1],wind:['3 风息',2],lightning:['C 引雷',10],growth:['4 新芽',3]
};
const journal='stormward-stars-v1';
const $=id=>document.getElementById(id);
function write(id,text){if($(id).textContent!==text)$(id).textContent=text;}

function observatory(scene,world,texture,[name,x,z,first,second,story]) {
  const y=Math.max(world.water,world.ground(x,z)), frame=craft();
  const point=new T.Vector3(x,y+1.76,z);
  const post=new T.Group();post.position.set(x,y,z);scene.add(post);
  frame.lathe('#5d6865',0,0,0,[[0,-1],[1.12,-1],[1.12,.14],[.86,.26],[.73,.32],[.5,.66],[.82,.74],[0,.76]],12);
  frame.lathe('#cb9852',0,0,0,[[.91,.21],[.91,.25],[.59,.56],[.63,.59]],12);
  for(let i=0;i<8;i++){
    const a=i*TAU/8;
    frame.spar('#ab7d43',[Math.sin(a)*.46,.74,Math.cos(a)*.46],[Math.sin(a)*.88,1.32,Math.cos(a)*.88],.067,.026);
  }
  for(const turn of [0,Math.PI/2])frame.add(new T.TorusGeometry(.98,.036,6,48),'#dfb976',0,1.76,0,[0,turn,.19]);
  const disk=frame.build(post);
  const gem=new T.Mesh(new T.OctahedronGeometry(.45),new T.MeshStandardMaterial({color:0x5ec4bc,emissive:0x167b88,flatShading:true}));
  gem.position.copy(point);scene.add(gem);
  const aura=new T.Sprite(new T.SpriteMaterial({map:texture,blending:T.AdditiveBlending,depthWrite:false}));
  aura.position.copy(point);aura.scale.setScalar(3.5);scene.add(aura);
  const beacon=new T.Mesh(new T.CylinderGeometry(.026,.085,12,6),new T.MeshBasicMaterial({color:0xffc577,transparent:true,opacity:.46,depthWrite:false,blending:T.AdditiveBlending}));
  beacon.position.copy(point);beacon.position.y+=6;scene.add(beacon);
  world.colliders.push({x,z,r:.94});
  return {name,point,x,z,story,keys:[first,second],gem,disk,aura,beacon};
}

export function createStarJourney({scene,world,walker,camera,spells,harbour,sound}) {
  const texture=glowTexture(),sites=route.map(row=>observatory(scene,world,texture,row));
  const offset=new T.Vector3(),screen=new T.Vector3();
  let saved;
  try{saved=JSON.parse(localStorage.getItem(journal));}catch{}
  for(const site of sites)site.lit=Array.isArray(saved?.done)&&saved.done.includes(site.name);
  let selected=sites.find(site=>!site.lit&&site.name===saved?.selected)??sites.find(site=>!site.lit);
  let step=0,progress=0,turning=false,contact=false,lastSeq=0,clock=0,announce=0;
  const distance=site=>Math.hypot(site.x-walker.feet.x,site.z-walker.feet.z);
  function save(){
    try{localStorage.setItem(journal,JSON.stringify({
      selected:selected?.name,done:sites.filter(s=>s.lit).map(s=>s.name)
    }));}catch{}
  }
  function refresh(){
    const count=sites.filter(s=>s.lit).length;
    write('task-label','拾星远行');write('counter',count+' / 5');
    write('task-title',selected?.name??'星河归位');
    write('task-body',selected?selected.story+' '+selected.keys.map(k=>spellsNeeded[k][0]).join(' → '):'五座星盘都已亮起。抬头看，金色星线已经连起山海。');
    $('meter').hidden=$('way-btn').hidden=!selected;
    $('way-btn').innerHTML='望星 <kbd>Q</kbd>';
    $('way-btn').title='缓慢转向追踪的星盘';
    $('marker').hidden=!selected;
    document.body.dataset.stars=count;
    document.body.dataset.starTarget=selected?.name||'';
    document.body.dataset.starStep=step;
    for(const site of sites){
      site.beacon.visible=site===selected;
      site.gem.material.emissive.setHex(site.lit?0xffac3f:site===selected&&step?0x3ef8ed:0x167b88);
      site.aura.material.opacity=site.lit?.9:site===selected?.48:.16;
    }
    constellation.visible=!selected;
  }
  // Keep the arches in world space so the finished sky route has real parallax.
  const points=[];
  for(const [i,site] of sites.entries()){
    const next=sites[(i+1)%sites.length];
    for(let j=0;j<36;j++){
      const u=j/36,p=site.point.clone().lerp(next.point,u);
      p.y+=18*Math.sin(Math.PI*u);
      points.push(p);
    }
  }
  const constellation=new T.LineLoop(new T.BufferGeometry().setFromPoints(points),
    new T.LineBasicMaterial({color:0xffdc8a,transparent:true,opacity:.8,blending:T.AdditiveBlending}));
  scene.add(constellation);
  function track(site){
    if(site?.lit)return;
    if(selected!==site){step=progress=0;selected=site;}
    lastSeq=spells.cast.lastElement?.seq??0;
    if(site)spells.select(spellsNeeded[site.keys[step]][1]);
    turning=!!site;announce=0;
    contact=false;refresh();save();
  }
  function completeStep(){
    progress=0;
    if(!step){
      step=1;refresh();sound?.cue('mistChime',{step:1});
      return;
    }
    const lit=selected;
    lit.lit=true;
    harbour.burst(lit.point);sound?.cue('mistChime',{step:2,complete:true});
    const next=sites.filter(s=>!s.lit).sort((a,b)=>distance(a)-distance(b))[0];
    track(next);turning=false;announce=2.7;
    write('lead',next?lit.name+'已亮 · 打开航图选下一站，或按 Q 望星':'五颗星已连成航线');
  }
  function start(){
    harbour.init(4);
    walker.place(world.start.x,world.start.z,world.start.yaw);
    track(selected);
  }
  function intersect(hit,dir){
    contact=false;
    if(!selected||distance(selected)>12)return false;
    offset.copy(selected.point).sub(camera.position);
    const along=offset.dot(dir);
    if(along<=0||along>hit.dist+.63||offset.lengthSq()-along*along>1.12)return false;
    hit.dist=along;hit.point.copy(selected.point);
    hit.none=hit.ground=hit.water=false;hit.tree=null;
    contact=true;
    return true;
  }
  function hear(key,o){
    if(contact&&selected?.keys[step]==='wind'&&key==='windThrow'&&o.charge>=.32)completeStep();
  }
  function steer(inp,dt){
    if(Math.hypot(inp.look.x,inp.look.y)>.001)turning=false;
    if(!turning||!selected)return;
    const p=selected.point,feet=walker.feet;
    const delta=Math.atan2(p.x-feet.x,p.z-feet.z)-walker.yaw;
    const yaw=Math.atan2(Math.sin(delta),Math.cos(delta));
    const pitch=Math.atan2(feet.y+1.66-p.y,distance(selected))-walker.pitch;
    const rate=Math.min(1,dt*6);
    walker.yaw+=T.MathUtils.clamp(yaw*rate,-dt*1.65,dt*1.65);
    walker.pitch+=T.MathUtils.clamp(pitch*rate,-dt*.85,dt*.85);
    if(Math.abs(yaw)+Math.abs(pitch)<.006)turning=false;
  }
  function update(dt){
    clock+=dt;announce-=dt;
    for(const s of sites){
      s.gem.rotation.y=clock*.88;
      s.gem.position.y=s.point.y+Math.sin(clock*1.52+s.x)*.09;
      s.disk.rotation.y=clock*.106;
    }
    $('aim').classList.toggle('focused',contact);
    if(!selected)return;
    const c=spells.cast,key=selected.keys[step],last=c.lastElement;
    const fresh=last&&last.seq!==lastSeq;
    if(fresh)lastSeq=last.seq;
    if(contact&&key==='lightning'&&fresh&&last.key==='lightning'&&last.point.distanceTo(selected.point)<1.2){
      completeStep();return;
    }
    if(key==='wind')progress=contact&&c.holding&&c.key==='wind'?Math.min(1,c.charge/.32):0;
    else if(contact&&c.pour===key&&c.target)progress+=dt/.78;
    else progress=Math.max(0,progress-dt*.48);
    if(progress>=1&&key!=='wind'){completeStep();return;}
    $('meter-fill').style.width=((step+progress)*50).toFixed(1)+'%';
    const mark=$('marker'),d=distance(selected);
    screen.copy(selected.point);screen.y+=1.53;screen.project(camera);
    mark.hidden=screen.z<0||screen.z>1||Math.abs(screen.x)>.92||Math.abs(screen.y)>.88;
    if(!mark.hidden){
      mark.style.left=(50+screen.x*50)+'%';mark.style.top=(50-screen.y*50)+'%';
      write('marker',selected.name+' · '+Math.round(d)+' 步');
    }
    if(announce>0)return;
    const action=key==='wind'?'蓄到满格后松手':key==='lightning'?'点按施法':'持续施法';
    write('lead',d>12?'距'+selected.name+' '+Math.round(d)+' 步 · Q 望星，G 查看航图':
      !contact?'靠近并对准星盘中央的晶石，按 Q 校准':spellsNeeded[key][0]+' · '+action);
  }
  return {start,update,hear,intersect,steer,sites,track,
    get selected(){return selected;},
    focus(){turning=true;announce=0;},
    reset(){
      sites.forEach(s=>s.lit=false);
      step=progress=announce=0;selected=sites[0];start();
    }
  };
}
