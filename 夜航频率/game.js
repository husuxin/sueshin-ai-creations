(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const routes = window.NIGHT_ROUTES;
  const order = ['claude','gpt','gemini','deepseek','kimi','muse','grok','qwen','glm','hy'];
  const panels = window.NightPanels;
  const prologue = {
    title:'红灯还亮着', place:'汐港电台 · 总控室', dial:'98.6',
    nodes:{
      start:{lines:[
        ['','门缝里漏出一张粉色纸条，上面写着：请值夜班的人先把空调调高两度，橘子汽水再冰就没味道了。'],
        ['Sueshin','我叫 Sueshin，在这里做了三年录音师。明早六点，我得把门钥匙交回去。'],
        ['Claude','先别关门！我拿汽水。你那瓶我做了记号，瓶盖上是颗歪歪扭扭的星星。'],
        ['','玻璃后面，十盏返听灯陆续亮起来。汐港最早的十位 AI 主播，今晚都到了。'],
        ['','刚开台时，她们寄居在十个小喇叭里。后来有了能出门的身体，Claude 学会的第一件事，就是拿钥匙撬汽水瓶盖。'],
        ['Claude','人明天还能见，机器明天得搬走。你看，总得给这些旧东西留点念想。'],
        ['','总控台上躺着一盘空白磁带和一册鼓起来的值班簿。距离晨间播出，还有一个夜班。']
      ],choices:[{label:'按下试听键，听听旧磁带',to:'listen'},{label:'翻开值班簿，看看谁写了什么',to:'read'}]},
      listen:{lines:[
        ['','我按下放音键。所谓的空白磁带里，有人拿汤勺敲了三下杯子，接着十来个声音乱七八糟地喊：“台庆快乐！”'],
        ['Sueshin','这明明是去年我的生日。'],
        ['Claude','不然怎么报销那只蛋糕？别告诉台长。另一面给你们录新的。']
      ],next:'junction'},
      read:{lines:[
        ['','值班簿里夹着一张被汽水洇湿的合影。每个主播都在照片背面写了件想做的小事，我的名字出现了十次。'],
        ['Sueshin','那今年的夜班补贴，能按十份算吗？'],
        ['Claude','我只批得动一瓶汽水。别的，你得自己去问她们。']
      ],next:'junction'},
      junction:{lines:[
        ['','旧台最后一次晨间广播，给私人录音留了一面磁带。我得先选一个频道，陪她把要录的声音找回来。'],
        ['Sueshin','我把冰汽水放进口袋，伸手去转选台钮。十个频点，有人在等我先开口。']
      ],tune:true}
    }
  };
  const sheet = id => id === 'intro' ? prologue : routes[id];
  const scenes = {claude:'dock',gpt:'booth',gemini:'roof',deepseek:'dock',kimi:'booth',muse:'booth',grok:'booth',qwen:'dock',glm:'roof',hy:'dock'};
  const eventNodes = {claude:'graphite',gpt:'shoe',gemini:'bridge',deepseek:'belly',kimi:'watch',muse:'outside',grok:'tough',qwen:'hand',glm:'lead',hy:'stamp'};
  const readStage = () => !$('reader').hidden;
  const storageKey = 'shioport.midnight.v1';
  const clone = obj => obj == null ? null : JSON.parse(JSON.stringify(obj));
  let disk = {};
  let storageWarning = false;
  try { disk = JSON.parse(localStorage.getItem(storageKey) || '{}') || {}; } catch { disk = {}; }
  const saneFrame = f => {
    if (!f || !['intro',...order].includes(f.route)) return false;
    const n = sheet(f.route)?.nodes[f.node];
    if (!n || !Number.isInteger(f.index) || f.index < 0 || f.index >= n.lines.length) return false;
    return f.phase === 'line' || (f.phase === 'choice' && !!n.choices) ||
      (f.phase === 'tune' && !!n.tune) || (f.phase === 'ending' && !!n.ending);
  };
  const saneRun = saved => saved && Array.isArray(saved.frames) && saved.frames.length > 0 &&
    saved.frames.length <= 350 && saved.frames.every(saneFrame) && Number.isFinite(saved.updated);
  const slotData = Array.from({length:3},(_,i)=>saneRun(disk.slots?.[i]) ? disk.slots[i] : null);
  let auto = saneRun(disk.auto) ? disk.auto : null;
  const memories = new Set((Array.isArray(disk.memories) ? disk.memories : []).filter(key=>{
    const [id,e] = typeof key === 'string' ? key.split(':') : [];
    return order.includes(id) && Object.values(routes[id].nodes).some(n=>n.ending?.id === e);
  }));
  const prefs = {
    music:disk.prefs?.music === true, volume:Number.isFinite(disk.prefs?.volume) ? Math.max(0,Math.min(1,disk.prefs.volume)) : .48,
    speed:['normal','slow','instant'].includes(disk.prefs?.speed) ? disk.prefs.speed : matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'normal'
  };
  let run = null, toastId = 0, typingTimer = 0, fullText = '', isTyping = false;
  const last = () => run?.frames[run.frames.length - 1];
  const nodeOf = f => sheet(f.route).nodes[f.node];
  function notify(msg) {
    clearTimeout(toastId); $('toast').textContent=msg; $('toast').hidden=false;
    toastId=setTimeout(()=>$('toast').hidden=true,2300);
  }
  function persist(field, slotIndex) {
    try {
      const latest=JSON.parse(localStorage.getItem(storageKey) || '{}') || {};
      if (field==='auto') latest.auto=auto;
      if (field==='prefs') latest.prefs=prefs;
      if (field==='slots') {
        latest.slots=Array.from({length:3},(_,i)=>i===slotIndex?slotData[i]:(latest.slots?.[i] || null));
      }
      latest.memories=[...new Set([...(Array.isArray(latest.memories)?latest.memories:[]),...memories])];
      localStorage.setItem(storageKey,JSON.stringify(latest));
    } catch { if (!storageWarning) { storageWarning=true; notify('浏览器未能保存数据，本次打开期间仍可存读档。'); } }
  }
  window.addEventListener('storage', event=>{
    if(event.key!==storageKey || !event.newValue) return;
    try {
      const latest=JSON.parse(event.newValue);
      if(saneRun(latest.auto)) auto=latest.auto;
      (latest.memories || []).forEach(key=>memories.add(key));
      slotData.forEach((_,i)=>{if(saneRun(latest.slots?.[i]))slotData[i]=latest.slots[i];});
      if(!readStage()) updateHomeButton();
    } catch {}
  });
  function autoSave() { run.updated=Date.now(); auto=clone(run); persist('auto'); }
  const bgm = new Audio(); bgm.loop=true; bgm.preload='none';
  let song='', tape=null, finishTape=null;
  function syncSound() {
    const f=last();
    const dawn=readStage() && f && (f.phase==='ending'||!!nodeOf(f).ending);
    const url='assets/'+(dawn?'dawn-theme':'night-theme')+'.m4a';
    if(song!==url){bgm.src=url;song=url;}
    bgm.volume=prefs.volume*(tape?.paused===false ? .25 : 1);
    $('music-toggle').setAttribute('aria-pressed',String(prefs.music));
    $('music-toggle').setAttribute('aria-label',prefs.music?'关闭背景音乐':'开启背景音乐');
    $('music-toggle').querySelector('use').setAttribute('href',prefs.music?'#i-sound':'#i-mute');
    if(!prefs.music||document.hidden){bgm.pause();return;}
    if(bgm.paused) bgm.play().catch(()=>{});
  }
  function setPrefs(patch) {
    if(typeof patch.music==='boolean') prefs.music=patch.music;
    if(Number.isFinite(patch.volume)) prefs.volume=Math.max(0,Math.min(1,patch.volume));
    if(['normal','slow','instant'].includes(patch.speed)) {prefs.speed=patch.speed; if(isTyping) reveal();}
    if(tape) tape.volume=prefs.volume;
    persist('prefs');syncSound();
  }
  function stopTape() { if(finishTape) finishTape(); }
  function playTape(id) {
    stopTape(); if(!order.includes(id)) return Promise.reject(new Error('未知磁带'));
    return new Promise((resolve,reject)=>{
      const sound = new Audio('assets/tapes/'+id+'.m4a');
      tape=sound; sound.volume=prefs.volume;
      let finished=false;
      function done(error) {
        if(finished) return; finished=true; sound.pause(); sound.onended=null; sound.onerror=null;
        if(tape===sound) {tape=null;finishTape=null;bgm.volume=prefs.volume;}
        if(error) reject(error); else resolve();
      }
      finishTape=()=>done(); sound.onended=()=>done(); sound.onerror=()=>done(new Error('声音文件未能读取'));
      bgm.volume=prefs.volume*.25; sound.play().catch(done);
    });
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden) stopTape();syncSound();});
  document.addEventListener('pointerdown',()=>{if(prefs.music && bgm.paused) syncSound();},{passive:true});
  function updateHomeButton() {
    $('start').lastChild.textContent=auto && auto.frames.at(-1).phase!=='ending'?'继续故事':'开始故事';
  }
  function home() {
    panels.close();finishTyping();$('reader').hidden=true;$('home').hidden=false;
    selectNav('home');updateHomeButton();showRailInfo();syncSound();window.scrollTo({top:0,behavior:'instant'});
  }
  function showReader() {
    panels.close();$('home').hidden=true;$('reader').hidden=false;selectNav('');
    window.scrollTo({top:0,behavior:'instant'});render();
  }
  function load(saved) {
    if(!saneRun(saved)){notify('这份存档无法读取。');return;}
    run=clone(saved);autoSave();showReader();
    if(last().phase==='ending') panels.ending(last().route,nodeOf(last()).ending.id);
    if(last().phase==='tune') panels.pick();
  }
  function fresh(id='intro') {
    run={frames:[{route:id,node:'start',index:0,phase:'line'}],updated:Date.now()};
    autoSave();showReader();
  }
  function enterRoute(id) {
    if(!order.includes(id)) return;
    if(readStage() && last()?.phase==='tune') {
      panels.close();push({route:id,node:'start',index:0,phase:'line'});return;
    }
    if(auto && auto.frames.at(-1).phase!=='ending') {
      panels.confirm('接入 '+routes[id].name+' 的频道？','这会从她的个人故事开头播放，并更新自动存档。已保存的手动存档仍可读取。','接入频道',()=>fresh(id));
    } else fresh(id);
  }
  function push(f) {run.frames.push(f);autoSave();render();}
  function finishTyping() {clearInterval(typingTimer);isTyping=false;}
  function reveal() {finishTyping();$('line').textContent=fullText;}
  function type(text,instant) {
    finishTyping();fullText=text;
    if(instant || prefs.speed==='instant'){reveal();return;}
    const chars=Array.from(text);let i=0;isTyping=true;$('line').textContent='';
    typingTimer=setInterval(()=>{i++;$('line').textContent=chars.slice(0,i).join('');if(i>=chars.length)finishTyping();},prefs.speed==='slow'?58:24);
  }
  function render(skipType=false) {
    const f=last(), route=sheet(f.route), node=nodeOf(f), [speaker,text]=node.lines[f.index];
    const common=f.route==='intro';
    const commonEvent=f.node==='start' && !['claude','deepseek'].includes(f.route) && (
      ['gpt','gemini'].includes(f.route) ? f.index<3 : f.index>=3
    );
    const eventScene=!common && (commonEvent || eventNodes[f.route]===f.node || f.phase==='ending');
    const hasGirl=!eventScene && (!common || speaker==='Claude');
    const art=common?(f.node==='listen'?'roof':f.node==='read'?'dock':'booth'):node.ending?'dawn':scenes[f.route];
    $('scene-bg').setAttribute('src',eventScene?'assets/events/'+f.route+'.webp':'assets/'+art+'.webp');
    $('scene-bg').alt=eventScene?route.name+' · '+route.title+'，约会场景插画':'';
    $('reader').classList.toggle('event-scene',eventScene);
    $('character-wrap').hidden=!hasGirl;
    if(hasGirl) {const id=common?'claude':f.route;$('scene-portrait').setAttribute('src','assets/portraits/'+id+'.webp');$('scene-portrait').alt=routes[id].name+' 的日漫角色立绘';}
    $('scene-fm').textContent='FM '+route.dial;
    $('chapter-tag').textContent=common?'PROLOGUE':route.name.toUpperCase()+'  /  ON THE AIR';
    $('chapter-title').textContent=route.title;$('chapter-place').textContent=route.place;
    $('speaker').textContent=speaker||'旁白';$('location').textContent=common?'序章 · 最后一班':route.name+' · 个人线';
    $('answers').replaceChildren();$('answers').hidden=f.phase!=='choice';
    if(f.phase==='choice') node.choices.forEach((c,i)=>{
      const button=document.createElement('button'), digit=document.createElement('span');
      digit.textContent='0'+(i+1);button.append(digit,document.createTextNode(c.label));
      button.onclick=()=>choose(i);$('answers').append(button);
    });
    $('advance').hidden=f.phase==='choice';$('line-area').disabled=f.phase==='choice';
    const next=f.phase==='tune'?'选择频道':f.phase==='ending'?'查看结局':
      f.index===node.lines.length-1 && node.ending?'收录磁带':f.index===node.lines.length-1 && node.choices?'做出选择':
      f.index===node.lines.length-1 && node.tune?'选择频道':'继续';
    $('advance').firstChild.textContent=next+' ';$('back-line').disabled=run.frames.length===1;
    type(text,skipType||f.phase!=='line');syncSound();
  }
  function choose(i) {
    const f=last();if(f?.phase!=='choice')return;
    const c=nodeOf(f).choices[i];if(!c)return;
    push({route:f.route,node:c.to,index:0,phase:'line'});
  }
  function advance() {
    if(!readStage() || $('panel').open)return;
    const f=last(),n=nodeOf(f);
    if(isTyping){reveal();return;}
    if(f.phase==='choice')return;
    if(f.phase==='tune'){panels.pick();return;}
    if(f.phase==='ending'){panels.ending(f.route,n.ending.id);return;}
    if(f.index+1<n.lines.length) { push({...f,index:f.index+1});return; }
    if(n.choices) push({...f,phase:'choice'});
    else if(n.next) push({...f,node:n.next,index:0,phase:'line'});
    else if(n.tune) {push({...f,phase:'tune'});panels.pick();}
    else if(n.ending) {memories.add(f.route+':'+n.ending.id);push({...f,phase:'ending'});panels.ending(f.route,n.ending.id);}
  }
  function back() {
    if(!readStage() || run.frames.length===1)return;panels.close();run.frames.pop();autoSave();render(true);
  }
  function logLines() {
    if(!run)return [];
    const result=[];
    run.frames.forEach((f,i)=>{
      const n=nodeOf(f);
      if(f.phase==='line'){const [speaker,text]=n.lines[f.index];result.push({speaker:speaker||'旁白',text});}
      if(f.phase==='choice'){const next=run.frames[i+1];const c=next && n.choices.find(v=>v.to===next.node);if(c) result.push({speaker:'我的选择',text:c.label});}
      if(f.phase==='tune' && run.frames[i+1]) result.push({speaker:'选台',text:'接入 '+sheet(run.frames[i+1].route).name+' 的频道'});
    });
    return result;
  }
  function selectNav(name) {
    ['home','channels','memories'].forEach(k=>{
      if(k===name) $('nav-'+k).setAttribute('aria-current','page');else $('nav-'+k).removeAttribute('aria-current');
    });
  }
  const icon = id => '<svg class="icon" aria-hidden="true"><use href="#i-'+id+'"/></svg>';
  const rail=$('cast-rail');
  order.forEach(id=>{
    const r=routes[id], b=document.createElement('button');b.className='cast-card';b.dataset.route=id;
    b.setAttribute('aria-label','查看 '+r.name+' 的频道 · '+r.role);
    b.innerHTML='<img alt="" src="assets/portraits/'+id+'.webp"><span class="card-fm">FM '+r.dial+'</span><span class="card-bottom"><span><strong class="card-name">'+r.name+'</strong><span class="card-role">'+r.role+'</span></span>'+icon('next')+'</span>';
    b.onclick=()=>panels.profile(id);rail.append(b);
  });
  function railInfo() {
    const gap=parseFloat(getComputedStyle(rail).columnGap), step=rail.firstElementChild.offsetWidth+gap;
    return {step,count:Math.max(1,Math.floor((rail.clientWidth+gap+2)/step)),first:Math.round(rail.scrollLeft/step)};
  }
  function showRailInfo() {
    if($('home').hidden)return;
    const {count,first}=railInfo();
    $('rail-range').textContent=String(Math.min(first+1,10)).padStart(2,'0')+' – '+String(Math.min(first+count,10)).padStart(2,'0')+' / 10';
    $('rail-prev').disabled=rail.scrollLeft<3;$('rail-next').disabled=rail.scrollWidth-rail.clientWidth-rail.scrollLeft<3;
  }
  function scrollRail(dir) {
    const {count,step}=railInfo();rail.scrollBy({left:dir*count*step,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});
  }
  $('rail-prev').onclick=()=>scrollRail(-1);$('rail-next').onclick=()=>scrollRail(1);
  rail.addEventListener('scroll',showRailInfo,{passive:true});window.addEventListener('resize',showRailInfo);
  $('nav-channels').onclick=()=>{if(readStage())home();selectNav('channels');$('channels').scrollIntoView({block:'start'});rail.querySelector('button').focus({preventScroll:true});};
  $('brand').onclick=home;$('nav-home').onclick=home;$('nav-memories').onclick=()=>panels.archive();
  $('start').onclick=()=>{if(auto && auto.frames.at(-1).phase!=='ending') load(auto);else fresh();};
  $('load').onclick=()=>panels.slots();$('slots').onclick=()=>panels.slots();$('log').onclick=()=>panels.log();
  $('settings').onclick=()=>panels.settings();$('leave').onclick=home;$('line-area').onclick=advance;$('advance').onclick=advance;
  $('back-line').onclick=back;$('music-toggle').onclick=()=>setPrefs({music:!prefs.music});
  document.addEventListener('keydown',event=>{
    if(event.altKey||event.ctrlKey||event.metaKey||event.repeat||!readStage()||$('panel').open)return;
    if(event.key==='ArrowLeft'){event.preventDefault();back();}
    else if(event.key==='ArrowRight'||(event.code==='Space' && (!event.target.closest('button')||event.target===$('line-area')||event.target===$('advance')))){
      event.preventDefault();advance();
    } else if(/^[1-9]$/.test(event.key))choose(Number(event.key)-1);
  });
  panels.init({routes,order,getRun:()=>clone(run),getAuto:()=>clone(auto),getSlots:()=>clone(slotData),
    storeSlot:i=>{if(Number.isInteger(i)&&i>=0&&i<3&&run&&readStage()){slotData[i]=clone(run);persist('slots',i);}},
    load,enterRoute,restart:()=>fresh(),isReading:readStage,getMemories:()=>[...memories],logLines,getPrefs:()=>({...prefs}),setPrefs,playTape,stopTape,home,notify});
  updateHomeButton();showRailInfo();syncSound();
})();
