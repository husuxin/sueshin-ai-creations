import * as T from 'three';
import {createWispFlight,createChainLight,createReactionFX} from './night-watch-sprites.js';

import {soakWisp,freezeWisp,prepareBurst,traceLightning,pushWisp,driftWisp} from './night-reactions.js';

import {createDrills,createBattleHUD,offerSeal} from './night-log.js';

const WAVES=[
  {count:14,cap:14,interval:.46,speed:.97,title:'芦岸来雾'},
  {count:24,cap:19,interval:.30,speed:1.05,title:'潮翼掠海'},
  {count:36,cap:24,interval:.22,speed:1.13,title:'紫冠夜潮'},
];
const BEST='stormward-night-watch-best-v1';
const $=id=>document.getElementById(id);
const set=(id,v)=>{if($(id).textContent!==v)$(id).textContent=v;};
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const readBest=()=>{try{const x=Number(localStorage.getItem(BEST));return Number.isSafeInteger(x)&&x>0?x:0;}catch{return 0;}};

export function createNightWatch({training=false,scene,world,walker,camera,spells,fx,harbour,sound,time,resetMeadow}){
  const render=createWispFlight(scene,24),chains=createChainLight(scene);
  const reactionFx=createReactionFX(scene,fx);
  const log=createBattleHUD(),seals=new Set();
  const drills=training?createDrills(reset):null;
  let boss=null;
  const lamp=harbour.stations[2].point, enemies=[], stones=[];
  const look=new T.Vector3(), delta=new T.Vector3(), temp=new T.Vector3(), target=new T.Vector3();
  const offset=new T.Vector3();
  const major=[spells.blast,spells.hole,spells.twister], base=major.map(s=>s.memory());
  const ring=new T.Mesh(new T.RingGeometry(1.72,1.89,72),new T.MeshBasicMaterial({color:0xffcb79,side:T.DoubleSide,transparent:true,opacity:.63,depthWrite:false}));
  ring.rotation.x=-Math.PI/2;ring.position.set(lamp.x,Math.max(world.ground(lamp.x,lamp.z),world.water)+.10,lamp.z);scene.add(ring);
  let phase='ready',wave=0,spawned=0,serial=0,nextIn=0,clock=0,breath=0,health=100,killCount=0,combo=0,longest=0,score=0,comboLife=0;
  let sequence=0,patchTick=0,wardBudget=0,info='',infoLife=0, hudClock=0,aimEnemy=null,best=readBest(),previousBlast='',previousHole='',cutApplied=false,historyTick=0;
  let reactionSeq=0,frostCount=0;
  const reactionLabels={chain:'水雷连锁',freeze:'凝霜冰牢',steam:'蒸汽冲击',shatter:'碎冰风暴'};
  function reaction(key,count,point,continuing=false){
    if(!continuing){
      reactionSeq++;
      sound?.cue('reaction',{key});
      world.ripple(point);
      if(key!=='chain')reactionFx.burst(key,point);
    }
    log.reaction(key,reactionLabels[key],count);
    drills?.reaction(key,count);
    document.body.dataset.reaction=key;
    document.body.dataset.reactionCount=String(count);
    document.body.dataset.reactionSeq=String(reactionSeq);
    const follow=key==='freeze'?' · 松开霜流，接风息击碎':'';
    hint(reactionLabels[key]+' · '+count+' 只雾灵'+follow,1.65);
  }
  function hint(msg,sec=1.8){info=msg;infoLife=sec;hudClock=0;}
  function sparks(p,colour,count,velocity=1.5){
    for(let i=0;i<count;i++){const a=i*2.399+clock,up=.2+(i%4)*.29;
      fx.spawn({kind:i%3?3:1,x:p.x,y:p.y,z:p.z,vx:Math.cos(a)*velocity,vy:up*velocity,vz:Math.sin(a)*velocity,
        life:.35+(i%4)*.08,size:[.10,.018],colour});}
  }
  function living(){return enemies.filter(e=>!e.dead);}
  function spawn(){
    const i=spawned++,rank=Math.floor(i/5),side=((i*3+rank*2)%7)-3;
    const a=side*.12+.04*Math.sin(rank*2+wave),d=15.4+(i%3)*1.15;
    const kind=wave===2&&i%7===6?2:wave>0&&i%3===1?1:0;
    const hp=[1.0,.69,2.5][kind],x=lamp.x+2+Math.sin(a)*d,z=lamp.z-Math.cos(a)*d;
    const king=!training&&wave===2&&i===WAVES[wave].count-1;
    const e={id:++serial,seed:serial*2.39,kind,x,z,y:0,vx:0,vz:0,heading:0,size:[.9,.68,1.32][kind],hp,
      speed:WAVES[wave].speed*[1,1.55,.74][kind],wet:0,frozen:0,slow:0,flash:0,dead:false,history:[]};
    if(training){
      e.x=lamp.x+.7+(i-2)*1.66;
      e.z=lamp.z-9-Math.abs(i-2)*.38;
    }else if(king){
      boss=e;
      Object.assign(e,{king:true,hp:12,maxHp:12,pulse:6,size:2.03,speed:.62,x:lamp.x+1.7,z:lamp.z-16});
      hint('潮王从湾口现身，水雷或冰牢可以打断蓄力。',3);
      sound?.cue('tideWarning',{});
    }
    e.y=Math.max(world.water,world.ground(e.x,e.z))+.82*e.size;e.heading=Math.atan2(lamp.x-e.x,lamp.z-e.z);
    enemies.push(e);sparks(e,[.56,.38,.86],3,.66);
  }
  function damage(e,amount){
    if(training||e.dead||amount<=0)return;
    e.hp-=amount;if(amount>.25)e.flash=.12;
    if(e.hp>0)return;
    e.dead=true;killCount++;combo=comboLife>0?combo+1:1;comboLife=2.45;longest=Math.max(longest,combo);
    score+=(e.king?600:e.kind===2?175:e.kind===1?95:100)+Math.min(combo-1,12)*12;
    sparks(e,e.wet>0?[.32,1,.89]:[.85,.56,1],7,2.8);hudClock=0;
    if(combo===4||combo===8||combo===12){hint(combo+' 连消 · '+(combo>=8?'雾群溃散':'乘势追击'),1.1);sound?.cue('mistChime',{step:combo>=8?2:0});}
  }
  function zone(p,r,effect){for(const e of enemies){if(!e.dead){const d=distance(e,p);if(d<r)effect(e,d);}}}
  function push(e,x,z,length){
    if(!training)pushWisp(e,x,z,length);
  }
  function show(){
    const cfg=WAVES[wave];const live=enemies.reduce((n,e)=>n+Number(!e.dead),0);
    const remaining=cfg.count-spawned+live;document.body.dataset.liveWisps=String(live);
    if(training){
      document.body.dataset.battle='practice';
      document.body.dataset.aimState=aimEnemy?.frozen>0?'frozen':aimEnemy?.wet>0?'wet':'';
      drills.show(aimEnemy,infoLife>0?info:'');
      return;
    }
    $('task').dataset.wind='false';$('task-label').textContent='守灯夜战';$('meter').hidden=false;
    $('meter-fill').style.width=Math.round(health)+'%';$('meter-fill').style.background=health>45?'#9adcc8':'#ff9b72';
    $('task').style.setProperty('--station',health>45?'#e8c580':'#ff9b72');
    set('counter',(wave+1)+' / 3');$('summon').hidden=true;
    document.body.dataset.battle=phase;document.body.dataset.wave=String(wave+1);
    if(phase==='lost'||phase==='won'){
      set('task-title',phase==='won'?'天亮，航灯仍在':'航灯熄灭');
      set('task-body','驱散 '+killCount+' 只 · 最高 '+longest+' 连消 · '+reactionSeq+' 次反应 · '+score+' 分。历次最佳 '+best+' 分。');
      set('lead','按 Q 或点「再战」重新守灯。');return;
    }
    set('task-title',cfg.title);
    set('task-body','灯阵 '+Math.ceil(health)+' / 100　·　余敌 '+remaining+'　·　'+(comboLife>0?combo+' 连消':'已驱散 '+killCount));
    const aimed=aimEnemy&&!aimEnemy.dead?aimEnemy:null;
    const state=aimed?.frozen>0?'frozen':aimed?.wet>0?'wet':'';
    document.body.dataset.aimState=state;
    const option=state==='frozen'?' · 冰牢，接风息碎冰':state==='wet'?' · 浸湿，可接雷、霜或火':'';
    const aimText=aimed?'已瞄准'+(aimed.king?'潮王':['灰雾灵','潮翼','紫冠灵'][aimed.kind])+option:'先用水涌浸湿，再接引雷、霜流或焰火。Q 回灯位瞄准。';
    set('lead',infoLife>0?info:phase==='break'?'上一波已清，航灯正在回暖。':aimText);
  }
  function finish(won){
    phase=won?'won':'lost';if(won)score+=Math.ceil(health)*12;
    boss=aimEnemy=null;
    best=Math.max(readBest(),score);try{localStorage.setItem(BEST,String(best));}catch{}
    if(won){harbour.burst(lamp);sound?.cue('mistChime',{step:2});}else {sparks(lamp,[1,.35,.17],15);harbour.repairState(2);}
    enemies.length=stones.length=0;chains.clear();reactionFx.clear();document.body.dataset.aimState='';render(enemies,clock);$('aim').classList.remove('focused','ready');
    $('way-btn').innerHTML='再战 <kbd>Q</kbd>';$('marker').hidden=true;show();
  }
  function focus(){
    if(phase==='lost'||phase==='won'){reset();return;}
    const x=lamp.x+.7,z=lamp.z-.4;
    const nearest=living().sort((a,b)=>distance(a,lamp)-distance(b,lamp))[0];
    if(nearest)target.set(nearest.x,nearest.y+.1,nearest.z);else target.set(lamp.x+2,world.water+1.0,lamp.z-15.5);
    walker.place(x,z,Math.atan2(target.x-x,target.z-z));walker.pitch=Math.atan2(walker.feet.y+1.66-target.y,Math.hypot(target.x-x,target.z-z));
    walker.look(camera);camera.updateMatrixWorld();
  }
  function reset(){
    phase='fight';wave=spawned=serial=clock=breath=killCount=combo=longest=score=comboLife=nextIn=historyTick=patchTick=0;
    health=100;wardBudget=18;aimEnemy=null;enemies.length=stones.length=0;previousBlast=previousHole='';cutApplied=false;
    reactionSeq=frostCount=0;boss=null;seals.clear();log.clear();
    Object.assign(document.body.dataset,{reaction:'',reactionCount:'0',reactionSeq:'0',aimState:''});
    reactionFx.clear();
    spells.release();resetMeadow();major.forEach((s,i)=>s.recall(base[i]));time.forget(0);
    harbour.init(3);spells.select(9);sequence=spells.cast.lastElement?.seq??0;
    chains.clear();$('way-btn').hidden=false;$('way-btn').innerHTML='回灯位 <kbd>Q</kbd>';$('way-btn').title='回到灯位，瞄准最靠近航灯的雾灵';
    $('lamps').replaceChildren();$('marker').hidden=true;
    for(let i=0;i<(training?5:1);i++)spawn();
    focus();render(enemies,clock);
    infoLife=0;
    if(training)drills.reset();
    else hint('先用水涌浸湿，再换引雷清群。',3);
    show();
  }
  function intersect(hit,dir){
    aimEnemy=null;if(phase!=='fight'||spells.selected===11)return false;
    let nearest=hit.dist+.45;
    for(const e of enemies){
      if(e.dead)continue;
      offset.set(e.x,e.y+.1,e.z).sub(camera.position);
      const along=offset.dot(dir),r=.70*e.size+.13;
      if(along<=0||along>nearest+r)continue;
      const d2=offset.lengthSq()-along*along;if(d2>r*r)continue;
      const dist=Math.max(.1,along-Math.sqrt(Math.max(0,r*r-d2)));
      if(dist<nearest){nearest=dist;aimEnemy=e;}
    }
    if(!aimEnemy)return false;
    hit.dist=nearest;hit.point.copy(camera.position).addScaledVector(dir,nearest);hit.none=hit.water=hit.ground=false;hit.tree=null;return true;
  }
  function projectileContact(p){
    if(phase!=='fight')return false;
    return enemies.some(e=>!e.dead&&Math.hypot(e.x-p.x,e.y-p.y,e.z-p.z)<.9*e.size+.38);
  }
  function castBurst(key,direct,baseDamage,basePush,origin){
    const {carriers,splash}=prepareBurst(key,direct,enemies,seals.has(key==='steam'?'ember':'ice'));
    // The effect belongs to the point of contact, before the knockback.
    if(carriers.length)temp.set(carriers[0].x,carriers[0].y,carriers[0].z);
    for(const e of enemies){
      if(e.dead)continue;
      const hit=direct.includes(e),burst=splash.get(e);
      if(!hit&&!burst)continue;
      if(burst){
        const source=distance(e,burst)>.05?burst:distance(e,origin)>.05?origin:lamp;
        push(e,source.x,source.z,burst.push);
      }
      if(hit&&basePush)push(e,origin.x,origin.z,basePush);
      damage(e,(hit?baseDamage:0)+(burst?.damage??0));
    }
    if(carriers.length){
      if(key==='steam'&&seals.has('ember'))health=Math.min(100,health+4);
      reaction(key,splash.size,temp);
    }
  }
  function hear(what,o){
    if(phase!=='fight')return;
    if(what==='fireBurst'&&o.p){
      const direct=living().filter(e=>distance(o.p,e)<3.1+o.big*3.2);
      castBurst('steam',direct,1.08+o.big*.95,0,o.p);
    }
    if(what==='windThrow'){
      camera.getWorldDirection(look);
      const direct=living().filter(e=>{
        delta.set(e.x-camera.position.x,0,e.z-camera.position.z);
        const range=delta.length(),factor=delta.normalize().dot(look);
        return range<13+o.charge*10&&factor>.70-.12*o.charge;
      });
      castBurst('shatter',direct,.39+.69*o.charge,2.8+o.charge*3.2,walker.feet);
    }
  }
  function interrupt(e){
    if(e.king&&e.pulse<=2.8){
      e.pulse=6.5;
      sparks(e,[.38,.95,1],24,3);
      sound?.cue('mistChime',{step:2,complete:true});
      damage(e,1.5);
      e.interrupted=.95;
    }
  }
  function lightning(p){
    const {targets,conducting}=traceLightning(p,enemies,seals.has('storm')?13:9);
    for(let i=0;i<targets.length;i++){
      if(i)chains.add(targets[i-1],targets[i]);
      if(conducting)interrupt(targets[i]);
      damage(targets[i],conducting?(2.15-.07*i)*(seals.has('storm')?1.5:1):1.15);
    }
    if(conducting)reaction('chain',targets.length,p);
  }
  function magic(dt){
    const c=spells.cast,p=c.target,last=c.lastElement;
    if(last&&last.seq!==sequence){
      sequence=last.seq;
      if(last.key==='lightning')lightning(last.point);
      if(last.key==='stone'){
        if(stones.length===5)stones.shift();
        stones.push({x:last.point.x,z:last.point.z,t:7});
        zone(last.point,2.6,e=>{push(e,last.point.x,last.point.z,1.8);damage(e,1.12);});
      }
    }
    if(c.pour!=='frost')frostCount=0;
    if(p&&c.pour==='frost'){
      let first=null,count=0;
      zone(p,3.6,e=>{
        if(freezeWisp(e,seals.has('ice'))){interrupt(e);count++;first??=e;}
        e.slow=2.6;
        // A cage leaves a short window for the wind finisher.
        damage(e,dt*(e.frozen>0?.16:.94));
      });
      if(count){reaction('freeze',frostCount+count,first,frostCount>0);frostCount+=count;}
    }
    if(p&&c.pour==='water')zone(p,seals.has('tide')?7:4.8,e=>{soakWisp(e);damage(e,dt*.20);});
    if(p&&c.pour==='growth'){
      zone(p,2.7,e=>{e.slow=1.4;damage(e,dt*.45);});
      if(distance(p,lamp)<4&&wardBudget>0&&health<100){const gain=Math.min(dt*4,wardBudget,100-health);health+=gain;wardBudget-=gain;}
    }
    if(spells.blast.phase==='boom'&&previousBlast!=='boom'){zone(spells.blast.centre,17,e=>damage(e,4));}
    if(spells.hole.open)zone(spells.hole.centre,10,(e,d)=>{if(d>1)push(e,spells.hole.centre.x,spells.hole.centre.z,-dt*2.8);damage(e,dt*1.18);});
    if(spells.hole.phase==='burst'&&previousHole!=='burst')zone(spells.hole.centre,9,e=>damage(e,2.8));
    if(spells.twister.down)zone(spells.twister.base,8,(e,d)=>{if(d>1.5)push(e,spells.twister.base.x,spells.twister.base.z,-dt*1.8);damage(e,dt*1.48);});
    if(spells.cleave.phase!=='strike')cutApplied=false;
    if(spells.cleave.phase==='strike'&&spells.cleave.post.mode>=2&&!cutApplied){
      cutApplied=true;
      camera.getWorldDirection(look);
      // The stroke crosses a plane through the eye. Restrict it to the forward field.
      const {N}=spells.cleave.post;
      for(const e of enemies){
        if(e.dead)continue;delta.set(e.x,e.y,e.z).sub(camera.position);
        if(delta.length()<38&&delta.dot(look)>0&&Math.abs(delta.dot(N))<3.8)damage(e,3);
      }
    }
    previousBlast=spells.blast.phase;previousHole=spells.hole.phase;
  }
  function advance(dt){
    const cfg=WAVES[wave];nextIn-=dt;
    if(!training&&nextIn<=0&&spawned<cfg.count&&enemies.length<cfg.cap){spawn();nextIn=cfg.interval;}
    historyTick+=dt;const record=historyTick>=.12;if(record)historyTick=0;
    for(let i=stones.length-1;i>=0;i--){stones[i].t-=dt;if(stones[i].t<=0)stones.splice(i,1);}
    for(const e of enemies){
      if(e.dead)continue;
      e.slow=Math.max(0,e.slow-dt);e.wet=Math.max(0,e.wet-dt);e.flash=Math.max(0,e.flash-dt);
      if(!training||!drills.holdIce)e.frozen=Math.max(0,e.frozen-dt);
      if(training)continue;
      if(e.king){
        e.interrupted=Math.max(0,(e.interrupted||0)-dt);
        if(e.frozen<=0){
          const before=e.pulse;
          e.pulse-=dt;
          if(before>2.8&&e.pulse<=2.8)sound?.cue('tideWarning',{});
          if(e.pulse<=0){
            e.pulse=6.5;health=Math.max(0,health-18);
            sparks(lamp,[1,.37,.24],28,3);
            chains.add(e,lamp);
            hint('潮汐击中航灯，损失 18 点灯火。',1.8);
            if(!health)break;
          }
        }
      }
      if(record){if(e.history.length>=34)e.history.shift();e.history.push([e.x,e.z]);}
      driftWisp(e,dt);
      if(e.frozen>0)continue;
      const d=distance(e,lamp);
      if(e.king&&d<=3.2)continue;
      if(d<=1.75){health=Math.max(0,health-[8,6,17][e.kind]);e.dead=true;sparks(lamp,[1,.43,.19],6);hint('航灯受冲击，风息可推开近敌。',1.35);if(!health)break;continue;}
      e.heading=Math.atan2(lamp.x-e.x,lamp.z-e.z);
      const step=dt*e.speed*(e.slow>0?.27:1)*(stones.some(s=>distance(s,e)<2.4)?.24:1);
      const spread=Math.sin(clock*1.25+e.seed)*.12;
      e.x+=step*Math.sin(e.heading+spread);e.z+=step*Math.cos(e.heading+spread);
      e.y=Math.max(world.ground(e.x,e.z),world.water)+.82*e.size;
    }
    for(let i=enemies.length-1;i>=0;i--)if(enemies[i].dead)enemies.splice(i,1);
    if(training)return;
    if(!health){finish(false);return;}
    // The wake scars the ground periodically. These changes give the time spell a real history.
    patchTick+=dt;if(patchTick>.40&&enemies.length){patchTick=0;const e=enemies[0];world.mark(e.x,e.z,.85,0,.05);}
    if(spawned===cfg.count&&!enemies.length){
      if(wave===WAVES.length-1){finish(true);return;}
      phase='choose';aimEnemy=null;health=Math.min(100,health+12);harbour.burst(lamp);
      hudClock=0;comboLife=0;
    }
  }
  function update(dt){
    clock+=dt;chains.update(dt);reactionFx.update(dt);
    if(phase==='fight'){
      // Freeze the attackers with world time; rewinding walks the surviving flock back along its recorded path.
      if(time.phase==='idle'){
        magic(dt);advance(dt);comboLife=Math.max(0,comboLife-dt);
      }else if(time.went>0){
        historyTick+=time.went;if(historyTick>=.12){
          const steps=Math.floor(historyTick/.12);historyTick%=.12;
          for(const e of enemies)for(let i=0;i<steps&&e.history.length;i++){e.vx=e.vz=0;[e.x,e.z]=e.history.pop();e.y=Math.max(world.ground(e.x,e.z),world.water)+.82*e.size;}
        }
      }
    }else if(phase==='break'){
      breath-=dt;if(breath<=0){wave++;phase='fight';spawned=0;nextIn=0;wardBudget=18;hint('第 '+(wave+1)+' 波贴近水面，准备迎击。',2);}
    }
    ring.visible=phase!=='lost';ring.material.opacity=.45+.16*Math.sin(clock*2.7);
    ring.material.color.setHex(health<=45?0xff9876:0xffcf87);
    log.update(dt,aimEnemy,boss,drills?.holdIce);
    render(enemies,clock);infoLife-=dt;hudClock-=dt;
    if(hudClock<=0){show();hudClock=.14;}
    $('aim').classList.toggle('focused',phase==='fight'&&!!aimEnemy);
    $('aim').classList.toggle('ready',!!aimEnemy&&!aimEnemy.dead&&(aimEnemy.wet>0||aimEnemy.frozen>0)&&phase==='fight');
  }
  return {start:reset,reset,focus,update,hear,intersect,projectileContact,training,
    get choosing(){return phase==='choose';},
    choose(container,close){
      const p=document.createElement('p');
      p.textContent='第 '+(wave+1)+' 波结束 · 灯火 '+Math.ceil(health)+' / 100。选一道灯印，效果持续到本局结束。';
      container.append(p);
      offerSeal(container,seals,key=>{
        if(phase!=='choose'||seals.has(key))return;
        seals.add(key);log.addSeal(key);
        phase='break';breath=1.1;
        hint('灯印已亮，准备迎接下一波。',1);
        sound?.cue('mistChime',{step:wave+1,complete:true});
        close();
      });
    }
  };
}
