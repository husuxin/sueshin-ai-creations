import * as T from 'three';
import { createMistCore } from './mist-core.js';
import { SLOT_NAMES } from './voyage-data.js';

const SURGES = [
  { name:'余烬雾核', recipe:[1,2], actions:['冷却外壳','吹散灰烬'], x:22, z:3, tint:'#ff955c' },
  { name:'封冰灯种', recipe:[0,3], actions:['融开冰衣','催开灯花'], x:26, z:5.5, tint:'#8bcfe9' },
  { name:'沉雷雾核', recipe:[9,10], actions:['浸透铜壳','导电破核'], x:18.9, z:3.4, tint:'#b399ef' },
];
const KEYS = {0:'fire',1:'frost',2:'wind',3:'growth',9:'water',10:'lightning'};
const shortcut=i=>({9:'X',10:'C'})[i]??String(i+1);
const TINTS = {0:'#ff9b57',1:'#98e8ff',2:'#d5ffe7',3:'#c6ef83',9:'#5bddeb',10:'#c4acff'};
const BEST_KEY = 'stormward-trial-best-v1';
const WINDOW = 8;
const $ = id => document.getElementById(id);
function label(id,value) {
  const el=$(id);
  if(el.textContent!==value) el.textContent=value;
}

export function createMistTrial({scene, world, fx, walker, camera, spells, harbour, sound}) {
  const core = createMistCore(scene);
  const offset = new T.Vector3(), projected = new T.Vector3();
  const perch = {x:22, z:13.2};
  const way = $('way-btn');
  let round, phase, progress, elapsed, remaining, previousHold, previousCharge;
  let lastContact=0;
  const touch=matchMedia('(pointer:coarse)');
  let clearDelay, marks, clean, hint, hintFor, best;
  try { best = Math.min(3, Math.max(0, parseInt(localStorage.getItem(BEST_KEY),10)||0)); } catch { best = 0; }

  function feedback(text, seconds=1.7) { hint=text; hintFor=seconds; }
  function position() {
    const surge=SURGES[round];
    const x=surge.x + Math.sin(elapsed*.63+round)*(.18+round*.05);
    core.root.position.set(x,Math.max(world.ground(x,surge.z),world.water)+2.15+.1*Math.sin(elapsed*1.26),surge.z);
  }
  function focus() {
    if(round>=SURGES.length) { start(); return; }
    if(clearDelay>0) return;
    const p=core.root.position;
    walker.place(perch.x,perch.z,Math.atan2(p.x-perch.x,p.z-perch.z));
    walker.pitch=Math.atan2(walker.feet.y+1.66-p.y,Math.hypot(p.x-perch.x,p.z-perch.z));
    walker.look(camera);
    camera.updateMatrixWorld();
  }
  function showRound() {
    const surge=SURGES[round], next=surge.recipe[phase];
    $('task').dataset.wind='false';
    label('task-label','雾潮试炼');
    label('counter',(round+1)+' / 3');
    label('task-title',surge.name);
    label('task-body',surge.recipe.map((key,i)=>(i===phase?'▸ ':'')+shortcut(key)+' '+SLOT_NAMES[key]+' · '+surge.actions[i]).join('　→　'));
    core.tint(phase ? TINTS[next] : surge.tint);
    $('task').style.setProperty('--station',TINTS[next]);
    $('meter-fill').style.background=TINTS[next];
    $('meter-fill').style.width='0%';
    core.root.visible=true;
    position();
  }
  function start() {
    round=phase=marks=progress=elapsed=clearDelay=previousCharge=hintFor=0;
    lastContact=spells.cast.lastElement.seq;
    previousHold=false; clean=true; remaining=WINDOW;
    spells.release(); spells.select(SURGES[0].recipe[0]);
    harbour.init(3);
    $('meter').hidden=false;
    way.hidden=false;
    way.innerHTML='寻核 <kbd>Q</kbd>';
    way.title='移步石岸，面朝雾核 (Q)';
    $('marker').hidden=false;
    showRound(); focus();
    feedback('准星对准雾核，按住霜流冷却外壳。',2);
  }
  function finish() {
    best=Math.max(marks,best);
    try { localStorage.setItem(BEST_KEY,String(best)); } catch {}
    core.root.visible=false;
    $('aim').classList.remove('ready','focused');
    $('marker').hidden=$('meter').hidden=true;
    label('counter','3 / 3');
    label('task-title','雾潮已平');
    label('task-body','三枚雾核都已解开。一次破壳即完成的连携 '+marks+' / 3，个人最佳 '+best+' / 3。');
    label('lead',touch.matches?'轻触「再迎一潮」，或继续在湾中试法':'按 Q 再迎一潮，或继续在湾中试法');
    way.innerHTML='再迎一潮 <kbd>Q</kbd>'; way.title='重新开始试炼 (Q)';
  }
  function scatter(colour,count,success=false) {
    const p=core.root.position;
    for(let i=0;i<count;i++) {
      const angle=i*2.4, h=(i+.5)/count*2-1, r=Math.sqrt(1-h*h);
      fx.spawn({kind:success?7:3,x:p.x+Math.cos(angle)*r*.78,y:p.y+h*.78,z:p.z+Math.sin(angle)*r*.78,
        vx:Math.cos(angle)*r*2.1,vy:h*1.8+.4,vz:Math.sin(angle)*r*2.1,life:.65+.45*(i%3),size:[.18,.04],colour});
    }
  }
  function resolve() {
    progress=0; previousHold=false; previousCharge=0;
    if(phase===0) {
      phase=1;remaining=WINDOW;
      scatter([.6,.86,1],20);
      sound?.cue('mistChime',{step:round});
      showRound(); feedback('外壳已开，换第二道法术！',.9);
    } else {
      if(clean) marks++;
      scatter([1,.78,.36],42,true);
      sound?.cue('mistChime',{step:round,complete:true});
      core.root.visible=false;
      $('marker').hidden=true;
      $('meter-fill').style.width='100%';
      label('lead',clean?'一气呵成 · 雾核已散':'雾核已散');
      clearDelay=1.3;
    }
  }
  function update(dt) {
    if(round>=SURGES.length) return;
    elapsed+=dt;
    if(clearDelay>0) {
      clearDelay-=dt;
      if(clearDelay<=0) {
        round++;
        if(round===SURGES.length) { finish(); return; }
        phase=0; clean=true; hintFor=0; remaining=WINDOW; showRound();
      }
      return;
    }
    position();
    const surge=SURGES[round], index=surge.recipe[phase], key=KEYS[index];
    const c=spells.cast, held=c.key===key && c.holding;
    const charged=index===0 || index===2;
    if(phase===1) {
      remaining-=dt;
      if(remaining<=0) {
        phase=0; progress=0; clean=false; previousHold=false; previousCharge=0;
        showRound(); feedback('外壳重新合拢，再试一次第一道法术。'); return;
      }
    }
    $('aim').classList.toggle('focused',!!c.onObjective);
    $('aim').classList.toggle('ready',!!c.onObjective && ((charged && c.charge>=.32) || (index===10&&phase===1)));
    if(index===10) {
      if(c.lastElement.seq!==lastContact && c.onObjective && c.lastElement.key==='lightning' && c.lastElement.chains>0){resolve();return;}
      lastContact=c.lastElement.seq;
    } else if(charged) {
      progress=held?c.charge:0;
      if(previousHold&&!held&&c.onObjective&&c.key===key) {
        if(previousCharge>=.32) { resolve(); return; }
        feedback('蓄力稍短，再按住，过三分之一后松手。');
      }
      previousCharge=progress; previousHold=held;
    } else {
      progress=T.MathUtils.clamp(progress+dt*(c.onObjective&&c.pour===key?1.15:-.28),0,1);
      if(progress>=1) { resolve(); return; }
    }
    core.animate(elapsed,phase===1,progress);
    const marker=$('marker');
    projected.copy(core.root.position); projected.y+=1.44; projected.project(camera);
    marker.hidden=projected.z<0||projected.z>1||Math.abs(projected.x)>.94||Math.abs(projected.y)>.88;
    marker.style.left=(50+projected.x*50)+'%';marker.style.top=(50-projected.y*50)+'%';
    label('marker',phase?'外壳已开 · '+Math.ceil(remaining)+' 秒':surge.name);
    $('meter-fill').style.width=Math.round(progress*100)+'%';
    hintFor-=dt;
    const action=charged?(progress>=.32?'现在松手':'蓄力过三分之一再松手'):index===10?'轻点施法':'持续施法';
    label('lead',hintFor>0?hint:!c.onObjective?(touch.matches?'轻触「寻核」对准雾核':'对准雾核，或按 Q 寻核'):spells.selected!==index?'切换 '+shortcut(index)+' · '+SLOT_NAMES[index]:action+' · '+surge.actions[phase]);
  }
  function intersect(hit,direction) {
    if(!core.root.visible || round===undefined || clearDelay>0) return false;
    offset.copy(core.root.position).sub(camera.position);
    const along=offset.dot(direction), sideSq=offset.lengthSq()-along*along, radius=1.04;
    if(along<0||sideSq>radius*radius) return false;
    const distance=Math.max(.05,along-Math.sqrt(radius*radius-sideSq));
    if(distance>=hit.dist||distance>17) return false;
    hit.dist=distance; hit.point.copy(camera.position).addScaledVector(direction,distance);
    hit.none=hit.ground=hit.water=false; hit.tree=null;
    return true;
  }
  return {start,focus,update,intersect,suspend(){previousHold=false;previousCharge=0;}};
}
