// A run can take two different seals. All effects are local to that watch.
const seals = [
  ['tide','潮生','水涌的浸湿半径从 4.8 步扩大到 7 步。','#73dfe8',9],
  ['storm','鸣雷','水雷多跳四次，每次电击额外造成 50% 伤害。','#cfb8ff',10],
  ['ice','长冬','冰牢延长到 4 秒，碎冰溅射半径扩大 40%。','#9fd2ff',1],
  ['ember','余烬','蒸汽冲击伤害翻倍，增强击退。每次触发恢复 4 点灯火。','#ffaf77',0],
];

export function offerSeal(container,owned,take) {
  const list=document.createElement('div');
  list.className='seal-list';
  for(const [key,name,description,colour,icon] of seals) {
    if(owned.has(key))continue;
    const button=document.createElement('button');
    button.type='button';
    button.dataset.seal=key;
    button.style.setProperty('--seal',colour);
    const emblem=document.querySelectorAll('#spells .spell')[icon].querySelector('img');
    if(emblem)button.append(emblem.cloneNode());
    const label=document.createElement('strong');
    label.textContent=name;
    const detail=document.createElement('span');
    detail.textContent=description;
    button.append(label,detail);
    button.onclick=()=>take(key);
    list.append(button);
  }
  container.append(list);
}

const drills=[
  ['chain','水雷连锁','向湿身雾灵施放 C 引雷，让电弧连到第二只。'],
  ['steam','蒸汽冲击','对准湿身雾灵，选 1 焰火，蓄力后松手。'],
  ['freeze','凝霜冰牢','换 2 霜流，对准湿身雾灵按住施法。'],
  ['shatter','碎冰风暴','先用 2 霜流冻住湿身雾灵。'],
];
const journal='stormward-drills-v1';
const node=id=>document.getElementById(id);
const write=(id,value)=>{if(node(id).textContent!==value)node(id).textContent=value;};

export function createDrills(reset) {
  let known=[];
  try {known=JSON.parse(localStorage.getItem(journal))?.done;} catch {}
  const done=new Set(drills.map(d=>d[0]).filter(k=>Array.isArray(known)&&known.includes(k)));
  let index=Math.max(0,drills.findIndex(d=>!done.has(d[0]))),passed=false;
  const nav=document.createElement('div');
  nav.id='practice-nav';
  const choose=document.createElement('select');
  choose.setAttribute('aria-label','选择连招');
  const next=document.createElement('button');
  function updateList(){
    choose.replaceChildren(...drills.map(([key,name],i)=>new Option((done.has(key)?'✓ ':'')+name,i)));
    choose.value=index;
    next.textContent=passed&&index===drills.length-1?'进入夜战':'下一招';
  }
  choose.onchange=()=>{index=Number(choose.value);choose.blur();reset();};
  next.onclick=()=>{
    if(passed&&index===drills.length-1){window.harbourTravel('battle');return;}
    index=(index+1)%drills.length;next.blur();reset();
  };
  nav.append(choose,next);
  node('task').append(nav);
  return {
    get holdIce(){return drills[index][0]==='shatter'&&!passed;},
    reset(){
      passed=false;
      updateList();
      node('meter').hidden=true;
      node('bridge-btn').hidden=true;
      write('task-label','连招研习');
      write('task-title',drills[index][1]);
      node('way-btn').innerHTML='对准 <kbd>Q</kbd>';
    },
    reaction(key,count){
      if(key!==drills[index][0]||passed||(key==='chain'&&count<2))return;
      passed=true;
      done.add(key);
      try{localStorage.setItem(journal,JSON.stringify({done:[...done]}));}catch{}
      updateList();
    },
    show(aimed,feedback){
      const [key,name,tip]=drills[index];
      const frozen=aimed?.frozen>0;
      let action='选 X 水涌，对准雾灵按住施法，让一群雾灵浸湿。';
      if(aimed?.wet>0)action=tip;
      if(frozen)action=key==='shatter'?'换 3 风息，蓄力后松手。练习中冰牢会等你出招。':'冰牢融化后可再次浇水。';
      if(passed)action=done.size===4?'四种连招都已掌握。随时可以前往夜战。':'已掌握。可继续练习或切换下一招。';
      write('counter',done.size+' / 4');
      write('task-title',name+(passed?' · 已掌握':''));
      write('task-body',action);
      write('lead',feedback||'靶子不会进攻，按 Q 重新瞄准');
      document.body.dataset.drill=key;
      document.body.dataset.mastered=String(passed);
    }
  };
}

export function createBattleHUD() {
  const hud=document.createElement('div');
  hud.id='watchline';
  hud.innerHTML='<div id="tide-king" hidden><b></b><div><i></i></div></div><div id="watch-reaction" hidden></div><div id="watch-target" hidden></div>';
  node('game-ui').append(hud);
  const king=node('tide-king'),bar=king.querySelector('i'),label=king.querySelector('b');
  const message=node('watch-reaction'),target=node('watch-target');
  const owned=document.createElement('div');
  owned.id='watch-seals';
  node('task').append(owned);
  let remaining=0;
  return {
    clear(){
      remaining=0;
      target.hidden=message.hidden=king.hidden=true;
      owned.replaceChildren();
    },
    addSeal(key){
      const [,name,description,colour]=seals.find(s=>s[0]===key);
      const token=document.createElement('span');
      token.textContent=name;
      token.style.color=colour;token.title=description;
      owned.append(token);
    },
    reaction(key,name,count){
      message.dataset.kind=key;
      message.textContent=name+'  × '+count;
      message.hidden=false;
      remaining=1.35;
    },
    update(dt,enemy,boss,holdIce){
      remaining-=dt;
      if(remaining<=0)message.hidden=true;
      const frozen=enemy?.frozen>0;
      target.hidden=!enemy||enemy.dead||(!frozen&&enemy.wet<=0);
      if(!target.hidden){
        const seconds=Math.ceil(frozen?enemy.frozen:enemy.wet);
        const text=frozen?(holdIce?'冰牢 · 3 风息':'冰牢 '+seconds+'s · 3 风息'):'浸湿 '+seconds+'s · C  /  2  /  1';
        if(text!==target.textContent)target.textContent=text;
      }
      king.hidden=!boss||boss.dead;
      if(!king.hidden){
        const imminent=boss.pulse<=2.8;
        const title=boss.interrupted>0?'潮汐已打断':imminent?'潮汐将至 '+boss.pulse.toFixed(1)+'s · 用冰牢或水雷打断':'潮王 · '+Math.ceil(boss.hp)+' / '+boss.maxHp;
        if(label.textContent!==title)label.textContent=title;
        king.classList.toggle('alert',imminent);
        const width=Math.max(0,boss.hp/boss.maxHp*100).toFixed(1)+'%';
        if(bar.dataset.value!==width){bar.dataset.value=width;bar.style.width=width;}
      }
    }
  };
}
