import {Vector3} from 'three';
import {outerLandmarks} from './outer-landmarks.js';
import chartStyles from './outer-voyage.css?inline';

const regions=[
  {name:'盐汊水车',place:'西汊',accent:'#e2ab79',total:2,complete:'冰已化开，水车正往盐田送水。'},
  {name:'雾杉苗圃',place:'北岸',accent:'#afcd8c',total:6,complete:'三畦幼苗都已绽放，北岸的花期回来了。'},
  {name:'子午星台',place:'东岭',accent:'#b6cce9',total:3,complete:'双环锁定了航向。星台正为外海校时。'},
];
const store='stormward-outer-v1';
const $=id=>document.getElementById(id);
const label=(id,value)=>{const el=$(id);if(el.textContent!==value)el.textContent=value;};
const fresh=()=>({v:1,zone:0,steps:[0,0,0]});
const furthest=state=>state.steps[0]<2?0:state.steps[1]<6?1:2;
function restore(){
  const state=fresh();
  try{
    const data=JSON.parse(localStorage.getItem(store));
    if(data?.v!==1||!Array.isArray(data.steps))return state;
    for(let i=0;i<3;i++){
      if(i>furthest(state))break;
      const n=data.steps[i];
      if(Number.isInteger(n)&&n>=0&&n<=regions[i].total)state.steps[i]=n;
    }
    state.zone=Number.isInteger(data.zone)?Math.min(Math.max(0,data.zone),furthest(state)):furthest(state);
  }catch{}
  return state;
}
function task(zone,step){
  if(step===regions[zone].total)return [regions[zone].name+'已复航',regions[zone].complete,'展开外湾航图，可前往已开放的区域'];
  if(zone===0)return step===0?['融开冰封的轮轴','1 焰火 · 朝水轮中心蓄力，松手融冰。','焰火蓄过三成后松手']:
    ['让盐汊水车转动','3 风息 · 对准轮轴，蓄出半格风力后松手。','风息蓄过半格后松手'];
  if(zone===1){
    const bed=['南畦','东畦','北畦'][Math.floor(step/2)];
    return step%2===0?['引水入'+bed,'X 水涌 · 对准'+bed+'的幼苗，让水铺满土床。','持续施放水涌灌满苗床']:
      ['催开'+bed+'的幼苗','4 新芽 · 对准湿润的苗床，催开这一畦的花。','持续施放新芽，直到开花'];
  }
  return step===2?['唤醒星台','C 引雷 · 两环已锁定，向星盘中央的铜芯引一道雷。','选中引雷，对准铜芯施法']:
    [step===0?'锁定赤道环':'锁定子午环','2 霜流 · 按住减慢星针，刻度进入金框时松手。','按住霜流减速，金框内松手'];
}

export function createOuterVoyage({scene,world,walker,camera,spells,harbour,sound}){
  const sites=outerLandmarks(scene,world),forward=new Vector3(),offset=new Vector3(),screen=new Vector3();
  let state=fresh(),active=false,progress=0,dial=.08,brake=0,held=false,prior=0,clock=0;
  let hint='',hintUntil=0,lastSeq=0,chart;
  const zone=()=>state.zone,step=()=>state.steps[zone()],region=()=>regions[zone()];
  const done=()=>step()>=region().total;
  const target=()=>sites[zone()].point(step());
  const save=()=>{try{localStorage.setItem(store,JSON.stringify(state));}catch{}};
  function phaseReset(){progress=0;held=false;prior=0;dial=.08;brake=0;lastSeq=spells.cast.lastElement?.seq??0;}
  function routed(index){
    if(index>furthest(state))return;
    state.zone=index;hint='';phaseReset();save();refresh();focus();chart.open=false;
  }
  function buildChart(){
    chart=document.createElement('details');chart.id='outer-chart';
    const style=document.createElement('style');style.textContent=chartStyles;chart.append(style);
    const summary=document.createElement('summary');summary.textContent='外湾航图';chart.append(summary);
    const nav=document.createElement('nav');nav.setAttribute('aria-label','外湾巡航区域');
    regions.forEach((r,i)=>{
      const b=document.createElement('button');b.type='button';b.dataset.zone=i;b.append(document.createTextNode(r.place+' · '+r.name));
      const status=document.createElement('span');b.append(status);b.onclick=()=>routed(i);nav.append(b);
    });
    chart.append(nav);$('task').append(chart);
  }
  function refresh(){
    if(!chart)buildChart();
    const z=zone(),s=step(),r=region(),[title,body]=task(z,s),count=state.steps.filter((n,i)=>n===regions[i].total).length;
    label('task-label',r.place+' · 外湾巡航');label('counter',count+' / 3 区');label('task-title',title);label('task-body',body);
    document.body.dataset.outerZone=z;document.body.dataset.outerStep=s;
    $('task').style.setProperty('--station',r.accent);
    $('task').dataset.wind=String(z===2&&s<2);
    $('meter').hidden=done()||(z===2&&s===2);$('meter-fill').style.width='0%';
    $('summon').hidden=true;$('way-btn').hidden=false;
    const way=$('way-btn');way.innerHTML='循标 <kbd>Q</kbd>';way.title='循标移步 (Q)';
    $('lamps').replaceChildren();
    [...chart.querySelectorAll('button')].forEach((b,i)=>{
      b.disabled=i>furthest(state);const complete=state.steps[i]===regions[i].total;
      if(i===z)b.setAttribute('aria-current','location');else b.removeAttribute('aria-current');
      b.lastElementChild.textContent=b.disabled?'待开航':complete?'可回访':i===z?'当前':'可前往';
    });
  }
  function focus(){
    if(!active)return;
    const p=target(),x=p.x,z=p.z+(zone()===2?7:6);
    walker.place(x,z,Math.atan2(p.x-x,p.z-z));
    walker.pitch=Math.atan2(walker.feet.y+1.66-p.y,Math.hypot(p.x-x,p.z-z));walker.look(camera);camera.updateMatrixWorld();
  }
  function begin(){
    active=true;harbour.init(4);chart?.remove();chart=null;phaseReset();hint='';refresh();focus();
    sites.forEach((site,i)=>site.pose(state.steps[i],0,clock));
  }
  function start(){state=restore();begin();}
  function reset(){state=fresh();save();begin();}
  function advance(){
    const z=zone(),p=target();
    harbour.burst(p);sound?.cue('windThrow',{charge:.35});
    state.steps[z]++;
    if(state.steps[z]===regions[z].total){
      if(z<2){state.zone=z+1;hint=regions[z].name+'修复完成 · '+region().name+'已开航，按 Q 循标前往';}
      else hint='外湾三地已复航 · 展开航图即可回访';
    }else hint=z===1&&state.steps[1]%2===0?'这一畦已开花 · 前往下一畦，或按 Q 循标':'';
    hintUntil=clock+3.3;phaseReset();save();refresh();
  }
  // Shorten the live spell ray at the foreground instrument, before any ground behind it.
  function intersect(hit,direction){
    if(!active||done())return false;
    offset.copy(target()).sub(camera.position);
    const r=zone()===1?.80:.92,along=offset.dot(direction),side=offset.lengthSq()-along*along;
    if(along<0||side>r*r)return false;
    const d=Math.max(.04,along-Math.sqrt(Math.max(0,r*r-side)));
    if(d>16||d>=hit.dist)return false;
    hit.point.copy(camera.position).addScaledVector(direction,d);hit.dist=d;hit.none=hit.ground=hit.water=false;hit.tree=null;return true;
  }
  function mechanics(dt,aiming){
    const z=zone(),s=step(),cast=spells.cast;
    if(done())return;
    if(z===0){
      const key=s===0?'fire':'wind',current=cast.key===key&&cast.holding;
      if(held&&!current&&aiming&&cast.key===key){
        if(prior>=(s===0?.30:.50)){advance();return;}
        hint='蓄力不足，等刻度再高一点后松手';hintUntil=clock+1.6;
      }
      held=current&&aiming;prior=held?cast.charge:0;progress=prior;
    }else if(z===1){
      const pouring=aiming&&cast.pour===(s%2?'growth':'water');
      progress=Math.max(0,Math.min(1,progress+dt*(pouring?1.05:-.20)));
      if(progress>=1)advance();
    }else if(s<2){
      const applying=cast.pour==='frost'&&aiming;
      dial=(dial+dt*(applying?.21:.54)*(s===0?1:1.16))%1;
      if(applying)brake+=dt;
      if(held&&!applying&&aiming&&cast.key==='frost'){
        if(brake>.10&&prior>=.43&&prior<=.88){advance();return;}
        hint='星针偏离了金框，下一圈再松手';hintUntil=clock+1.5;
      }
      if(!applying)brake=0;
      held=applying;prior=dial;progress=dial;
    }else if(cast.lastElement?.seq!==undefined&&lastSeq!==cast.lastElement.seq){
      lastSeq=cast.lastElement.seq;
      if(aiming&&cast.lastElement.key==='lightning')advance();
    }
  }
  function update(dt){
    if(!active)return;
    clock+=dt;
    const p=target();camera.getWorldDirection(forward);offset.copy(p).sub(camera.position);
    const distance=offset.length();
    const aiming=distance<=16&&offset.normalize().dot(forward)>Math.cos(Math.min(.26,.07+.72/Math.max(2,distance)));
    const oldZone=zone(),oldStep=step();
    mechanics(dt,aiming);
    sites.forEach((site,i)=>site.pose(state.steps[i],i===zone()?progress:0,clock));
    if(oldZone!==zone()||oldStep!==step())return;
    $('aim').classList.toggle('focused',!done()&&aiming);
    $('aim').classList.toggle('ready',zone()===2&&step()<2&&held&&progress>=.43&&progress<=.88);
    $('meter-fill').style.width=Math.round(progress*100)+'%';
    const mark=$('marker');screen.copy(p);screen.y+=zone()===1?1.0:2.35;screen.project(camera);
    mark.hidden=done()||screen.z<0||screen.z>1||Math.abs(screen.x)>.94||Math.abs(screen.y)>.89;
    if(!mark.hidden){
      mark.style.left=(50+50*screen.x)+'%';mark.style.top=(50-50*screen.y)+'%';
      label('marker',region().name+' · '+Math.round(distance)+' 步');
    }
    const cue=task(zone(),step())[2];
    label('lead',clock<hintUntil&&hint?hint:done()?cue:distance>16?'前往'+region().name+'，或按 Q 循标':!aiming?'对准光标，或按 Q 校准':cue);
  }
  function chartPins(){
    return sites.map((site,i)=>{
      const p=site.point(state.steps[i]);
      return {name:regions[i].name,x:p.x,z:p.z,lit:state.steps[i]===regions[i].total,active:i===zone()&&!done()};
    });
  }
  return {start,reset,update,focus,intersect,chartPins};
}
