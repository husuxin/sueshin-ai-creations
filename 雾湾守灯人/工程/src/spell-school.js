import {Vector3} from 'three';

const COURSES = [
  ['fire','焰火','让火球落在靶心','对准练习地，按住施法让晶石蓄亮，再松开投出火球。'],
  ['frost','霜流','在余烬上结霜','对准练习地上的余烬，持续施法，直到寒霜铺开。'],
  ['wind','风息','送出一道有力的风','对准练习地，按住施法。进度过半后松手，把聚起的风推出去。'],
  ['growth','新芽','唤醒焦黑的土地','对准焦土，持续施法，让草芽从地面生长。'],
  ['explosion','爆裂','唤下陨火','看向远处的练习地，持续施法约三秒。法阵合拢后，等陨火落地。'],
  ['singularity','奇点','打开并收拢引力场','按住施法，等黑色漩涡张开，再松手让它塌缩。'],
  ['tornado','龙卷','牵引一道落地的龙卷','按住施法直到漏斗触地。继续按住，稍稍转动视角，将风柱带离原位。'],
  ['time','回溯','让时间倒退并恢复','等霜痕出现，按住施法让时间停下并倒退。松手后，再轻点一次恢复流动。'],
  ['cleave','斩切','在视野中画出切线','轻点施法进入瞄准。再次按住，向一侧拖动画面或按 J / L 划线，再松手。'],
  ['water','水涌','把练习地浸湿','对准练习地，持续施法，看到水流抵达后再保持片刻。'],
  ['lightning','引雷','让雷电沿水迹跳跃','先用水涌浸湿靶心，再切到引雷，对同一片水迹施法。'],
  ['stone','岩阶','从地面升起石阶','对准脚前的练习地，轻点施法，观察岩石拔地而起。'],
  ['bridge','潮桥','踏上自己织成的桥','按 B 或点「潮桥」。等桥板铺开，沿桥直走三步。'],
  ['summon','引渡','接回练习渡船','练习港的三盏灯已点亮。按 F 或点「引渡」，看着渡船沿灯线靠岸。'],
];
const STORAGE = 'stormward-school-v1';
const $ = id => document.getElementById(id);
const coarse = () => matchMedia('(pointer:coarse)').matches;
function readBook(){
  try {
    const data=JSON.parse(localStorage.getItem(STORAGE));
    const known=new Set(COURSES.map(row=>row[0]));
    return {done:new Set((Array.isArray(data?.done)?data.done:[]).filter(k=>known.has(k))),last:Math.max(0,COURSES.findIndex(row=>row[0]===data?.last))};
  } catch { return {done:new Set(),last:0}; }
}

export function createSpellSchool({spells,walker,camera,harbour,world,time,resetMeadow}){
  const book=readBook(), target=new Vector3(), projected=new Vector3(), forward=new Vector3(), bridgeAt=new Vector3();
  const major=[spells.blast,spells.hole,spells.twister], idleStates=major.map(engine=>engine.memory());
  let index=book.last, done=false, running=false, calling=false, progress=0, timer=0, prior='', armed=false, reversed=false;
  let bridgeTime=0, bridgeYaw=0, lastSeq=0, hinted='', wet=false;
  const windAt=new Vector3();
  const nav=document.createElement('div');nav.id='lesson-nav';
  const select=document.createElement('select');select.id='lesson-select';select.setAttribute('aria-label','选择课程');
  function button(id,label,fn){const b=document.createElement('button');b.type='button';b.id=id;b.textContent=label;b.onclick=fn;return b;}
  const prev=button('lesson-prev','上一课',()=>load(Math.max(0,index-1)));
  const retry=button('lesson-retry','重练',()=>load(index));
  const next=button('lesson-next','下一课',()=>{
    if(index<COURSES.length-1)load(index+1);
    else {const missing=COURSES.findIndex(row=>!book.done.has(row[0]));load(Math.max(0,missing));}
  });
  select.onchange=()=>load(Number(select.value));
  nav.append(select,prev,retry,next);
  function key(){return COURSES[index][0];}
  function save(){try{localStorage.setItem(STORAGE,JSON.stringify({done:[...book.done],last:key()}));}catch{}}
  function status(text){if(text!==hinted){$('lead').textContent=text;hinted=text;}}
  function meter(v){
    const ratio=Math.max(0,Math.min(1,v));
    if(progress!==ratio){progress=ratio;$('meter-fill').style.width=(100*ratio)+'%';}
  }
  function options(){
    select.replaceChildren(...COURSES.map(([k,name],i)=>new Option((i+1)+' · '+name+(book.done.has(k)?' ✓':''),i)));
    select.value=String(index);prev.disabled=index===0;
    next.textContent=index<COURSES.length-1?'下一课':book.done.size===COURSES.length?'从头复练':'去未习课';
    $('counter').textContent=book.done.size+' / '+COURSES.length;
  }
  function complete(){
    if(done)return;
    done=true;book.done.add(key());save();options();meter(1);document.body.dataset.lessonState='done';
    $('task-label').textContent=book.done.size===COURSES.length?'新手学堂 · 全课修毕':'新手学堂 · 本课已掌握';
    status(book.done.size===COURSES.length?'十四课修毕。可挑课复练，或从航线图前往下一站。':coarse()?'练习完成，点「下一课」继续。':'练习完成。点「下一课」或按 ] 继续，也可挑课复练。');
  }
  function focus(){
    const wide=['explosion','tornado','singularity','cleave'].includes(key());
    let x=-1.5,z=32, tx=-1.5,tz=wide?12:25.4;
    if(key()==='bridge'){x=11;z=14;tx=11;tz=7;}
    if(key()==='summon'){x=22;z=17.4;tx=20;tz=6;}
    target.set(tx, Math.max(world.water,world.ground(tx,tz))+.04,tz);
    walker.place(x,z,Math.atan2(tx-x,tz-z));
    walker.pitch=Math.atan2(walker.feet.y+1.66-target.y,Math.hypot(tx-x,tz-z));
    walker.look(camera);camera.updateMatrixWorld();
  }
  function load(i){
    index=i;done=armed=reversed=calling=wet=false;timer=bridgeTime=0;prior='';hinted='';progress=-1;
    spells.release();resetMeadow();
    major.forEach((engine,idx)=>engine.recall(idleStates[idx]));
    time.forget(0);
    harbour.init(key()==='summon'?3:key()==='time'||key()==='frost'?0:2);
    focus();
    if(key()==='growth')world.mark(target.x,target.z,2.1,0,1);
    if(key()==='frost')world.mark(target.x,target.z,1.8,0,.8);
    spells.select(key()==='lightning'?9:Math.min(index,11));
    lastSeq=spells.cast.lastElement?.seq??0;
    $('task-label').textContent='新手学堂 · 第 '+(index+1)+' 课';$('task-title').textContent=COURSES[i][1]+' · '+COURSES[i][2];
    $('task-body').textContent=COURSES[i][3];
    $('meter').hidden=false;$('lamps').replaceChildren();$('way-btn').hidden=false;$('bridge-btn').hidden=key()!=='bridge';
    $('summon').hidden=key()!=='summon';$('summon').disabled=false;
    document.body.dataset.lesson=key();document.body.dataset.lessonState='practice';
    options();meter(0);save();
    status(key()==='lightning'?'已备好水涌，先浸湿靶心。':key()==='summon'?'三灯已亮，发出引渡信号。':key()==='bridge'?'先朝前方织桥。':coarse()?'按右侧「施法」，拖动画面调整方向。':'按 E 或左键施法。Q 可重新对准练习地。');
  }
  function near(p,r=3.4){return p&&Math.hypot(p.x-target.x,p.z-target.z)<r;}
  function aimed(){
    camera.getWorldDirection(forward);
    projected.copy(target).sub(camera.position);
    return forward.dot(projected.normalize())>.96;
  }
  function mark(){
    const m=$('marker');projected.copy(target);projected.y+=.45;projected.project(camera);
    m.hidden=done||calling||['bridge','time','summon'].includes(key())||projected.z<0||projected.z>1||Math.abs(projected.x)>.93||Math.abs(projected.y)>.88;
    if(!m.hidden){m.style.left=(50+projected.x*50)+'%';m.style.top=(50-projected.y*50)+'%';m.textContent='练习地';}
  }
  function hear(what,o){
    if(!running||done)return;
    if(key()==='fire'&&what==='fireThrow'){armed=o.charge>=.27;status(armed?'火球已离杖，观察落点。':'再多蓄一点力，过半后松开。');}
    if(key()==='fire'&&what==='fireBurst'&&armed){
      if(near(o.p,4.8))complete();else status('火球偏离了练习地。按 Q 对准后再试。');armed=false;
    }
    if(key()==='wind'&&what==='windThrow'){
      if(o.charge>=.48&&aimed())complete();else status(o.charge<.48?'风力还弱，再蓄到过半后松手。':'风向偏了，按 Q 对准练习地。');
    }
  }
  function bridge(){
    if(key()!=='bridge'||done)return;
    harbour.bridge.cast(walker);bridgeAt.copy(walker.feet);bridgeYaw=walker.yaw;bridgeTime=.001;
    status(coarse()?'桥面已铺开，推动左侧圆盘向前走。':'桥面已铺开，按住 W 走上桥面。');meter(.25);
  }
  function summon(){
    if(key()!=='summon'||done||calling)return;
    focus();calling=true;timer=0;harbour.burst(harbour.stations[2].point);$('summon').disabled=true;status('渡船正在沿引航灯靠岸。');
  }
  function update(dt){
    const arrived=harbour.update(dt,0,calling);
    if(!running)return;
    mark();
    if(calling){timer+=dt;meter(timer/4.8);if(arrived){calling=false;complete();}return;}
    if(done)return;
    const k=key(),c=spells.cast;
    if(k==='bridge'){
      if(bridgeTime>0){
        bridgeTime+=dt;
        const dx=walker.feet.x-bridgeAt.x,dz=walker.feet.z-bridgeAt.z;
        const along=dx*Math.sin(bridgeYaw)+dz*Math.cos(bridgeYaw),across=dx*Math.cos(bridgeYaw)-dz*Math.sin(bridgeYaw);
        if(bridgeTime>16){bridgeTime=0;meter(0);status('桥已消散，可以再织一次。');}
        else if(Math.abs(across)<1.12&&walker.grounded){meter(.25+.75*Math.max(0,along)/2.3);if(along>=2.3)complete();}
      }return;
    }
    if(k==='summon')return;
    if(c.key!==k&&!(k==='lightning'&&c.key==='water')){
      status('先切回'+COURSES[index][1]+'，或点「重练」重新准备。');return;
    }
    const event=c.lastElement;
    if(event&&event.seq!==lastSeq){
      lastSeq=event.seq;
      if(k==='lightning'&&event.key==='water'&&near(event.point)){wet=true;meter(.5);status(coarse()?'水迹已形成，点闪电纹章，对同一位置施法。':'水迹已形成，切换 C 引雷，击中相同位置。');}
      if(k==='lightning'&&event.key==='lightning'){
        if(wet&&near(event.point)&&event.chains>0)complete();else {wet=false;meter(0);status('需要新鲜水迹，切换水涌浸湿，再用引雷命中。');}
      }
      if(k==='stone'&&event.key==='stone'){
        if(near(event.point))complete();else status('岩阶离靶心较远，按 Q 重新瞄准。');
      }
    }
    if(k==='fire'||k==='wind'){if(c.holding)meter(c.charge);return;}
    if(['frost','growth','water'].includes(k)){
      const on=c.pour===k&&near(c.target);timer=on?timer+dt:0;meter(timer/.85);
      if(timer>=.85)complete();else if(c.pour===k&&!on)status('移回练习地继续施法，Q 可以重新瞄准。');return;
    }
    if(k==='explosion'){
      const s=spells.blast;if(s.phase==='gather'){armed=true;meter(s.charge*.8);}
      if(armed&&s.phase==='fall'){meter(.90);status('蓄力完成，留意陨火的落点。');}
      if(armed&&s.phase==='boom')complete();
      if(armed&&s.phase==='fade'){armed=false;meter(0);status('这次松手太早，再按住直到陨火落下。');}return;
    }
    if(k==='singularity'){
      const s=spells.hole;if(s.phase==='open'){timer+=dt;meter(Math.min(.72,timer));if(timer>.5){armed=true;status('引力场已经稳定，松手使它塌缩。');}}
      if(s.phase==='shut'&&!armed){timer=0;meter(0);status('下次保持半秒，待引力场稳定后松开。');}
      if(armed&&s.phase==='burst')complete();return;
    }
    if(k==='tornado'){
      const s=spells.twister;if(s.phase==='gather')meter(.25);
      if(s.down){if(!armed){armed=true;windAt.copy(s.base);status('继续按住施法，横向转动视角或按 J / L 移动风柱。');}const moved=windAt.distanceTo(s.base);meter(.55+Math.min(.45,moved*.3));if(moved>1.2)complete();}
      if(s.phase==='lift'&&!done){armed=false;meter(0);status('风柱散去了。再次按住，等它落地后转向。');}return;
    }
    if(k==='time'){
      if(time.phase==='idle'&&!armed){
        timer+=dt;if(timer<1.8)world.mark(target.x,target.z,1+timer,1,dt);
        if(time.entries>0)status('霜痕已经留下。按住施法，等世界倒流。');
      }
      if(time.phase==='still'||time.phase==='back')armed=true;
      if(armed&&!reversed&&time.phase==='still'){meter(.3);status('时间已停止，按住施法开始倒流。若没有霜痕，可点重练。');}
      if(time.went>0||time.back>0){reversed=true;meter(.75);status('时间已经倒退，松手后再轻点施法，让世界恢复。');}
      if(reversed&&time.phase==='idle')complete();return;
    }
    if(k==='cleave'){
      const s=spells.cleave;if(s.phase==='aim'){
        meter(.23);
        if(prior!=='aim')status(prior==='draw'?'切线太短，再按住施法并划得更长。':coarse()?'已进入瞄准。按住施法，用另一指横向拖动画面。':'已进入瞄准。按住 E，用 J / L 或鼠标横向划线。');
      }
      if(s.phase==='draw'){meter(.30+.60*s.charge);status(s.charge>.15?'切线已成形，松手出斩。':'让笔锋向一侧移动，画出长线。');}
      if(s.phase==='strike')complete();prior=s.phase;
    }
  }
  return {
    start(){
      if(!nav.isConnected)$('task').append(nav);
      if(!running)addEventListener('keydown',e=>{
        if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||document.querySelector('dialog[open]')||e.target?.matches('select,input'))return;
        if(e.code==='BracketLeft'&&!prev.disabled)prev.click();if(e.code==='BracketRight')next.click();
      });
      running=true;load(index);
    },
    update,focus,bridge,summon,hear,retry:()=>load(index),
  };
}
