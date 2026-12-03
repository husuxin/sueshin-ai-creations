(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const canvas=$('world'),layer=$('modalLayer'),dialog=layer.querySelector('.dialog'),body=$('dialogBody'),audio=window.MelodyAudio;
  const time=n=>[Math.floor(n/60),Math.floor(n%60)].map(v=>String(v).padStart(2,'0')).join(':');
  const setText=(node,value)=>{value=value??'';if(node.textContent!==String(value))node.textContent=value};
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const active=p=>p==='playing'||p==='chase';
  const acts=['空着的茶席','走调的琴房','醒着的星星','最后一次上弦'];
  let state={phase:'title',elapsed:0,keys:[],clues:[]},panel='',dispose=null,lastFocus=null,previewTimer=0,toastTimer=0,previousPhase='';
  let muted=false,volume=.67,game;
  try{const s=JSON.parse(localStorage.getItem('melody.house.audio'));if(s){muted=!!s.muted;if(Number.isFinite(s.volume))volume=Math.max(0,Math.min(1,s.volume))}}catch{}
  function storeMix(){
    audio.setVolume(volume);audio.setMuted(muted);
    $('audioButton').querySelector('use').setAttribute('href',muted||volume===0?'#i-mute':'#i-vol');
    try{localStorage.setItem('melody.house.audio',JSON.stringify({volume,muted}))}catch{}
  }
  storeMix();
  function toast(msg){const node=$('toast');setText(node,msg);node.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>node.hidden=true,2800)}
  function clearPreview(){clearTimeout(previewTimer);previewTimer=0;if(panel==='sound')audio.setPaused(true)}
  function closeDialog(){
    if(!panel)return;
    clearPreview();dispose?.();dispose=null;panel='';layer.hidden=true;body.innerHTML='';
    if(lastFocus?.isConnected&&lastFocus.offsetParent!==null)lastFocus.focus({preventScroll:true});
    lastFocus=null;
  }
  function modal(name,title,kicker,html='',close=true){
    const oldFocus=document.activeElement;
    if(!panel)lastFocus=oldFocus;
    clearPreview();dispose?.();dispose=null;
    panel=name;dialog.dataset.panel=name;delete dialog.dataset.puzzle;layer.hidden=false;$('closeModal').hidden=!close;setText($('dialogTitle'),title);setText($('dialogKicker'),kicker);
    body.innerHTML=html;dialog.scrollTop=0;dialog.focus({preventScroll:true});
  }
  const action=(id,label,kind='primary')=>'<button class="'+kind+'" id="'+id+'">'+label+'</button>';
  function returnToGame(){closeDialog();game.resume();if(active(state.phase))canvas.focus({preventScroll:true})}
  function goHome(){closeDialog();game.home();syncTitle()}
  function safeBegin(fn){
    if(panel==='loading')return;
    closeDialog();
    audio.setPaused(true);
    audio.init().catch(()=>{});
    const needsScene=!game.scene;
    if(needsScene)modal('loading','正在推开宅门…','LOADING','<p>屋里传来八音盒上弦的声音。</p><div class="loadline" role="progressbar" aria-label="载入宅邸"></div>',false);
    const launch=()=>{
    try{fn();if(active(state.phase))canvas.focus({preventScroll:true})}
    catch(e){console.error(e);modal('error','宅邸未能载入','PLAYBACK ERROR','<p>3D 画面需要浏览器支持 WebGL。请用 Chrome、Edge 或 Safari 打开游戏，并启用图形加速。</p><div class="actions">'+action('errorBack','返回标题')+'</div>',false);$('errorBack').onclick=goHome;}
    };
    if(needsScene)requestAnimationFrame(()=>requestAnimationFrame(launch));else launch();
  }
  function fresh(){safeBegin(()=>game.start())}
  function syncTitle(){
    const saved=!!game?.hasSave();
    setText($('enter').querySelector('span'),saved?'继续守夜':'进入宅邸');
    $('newRun').hidden=!saved;
    $('archive').hidden=!game?.recordingUnlocked;
  }
  function pauseView(){
    modal('pause','录像已暂停','PAUSE  /  '+time(state.elapsed),
      '<p>'+esc(state.objective)+'</p><p><small>守夜时长、发条和手记已停在这一刻。</small></p><div class="actions">'+action('resume','继续守夜')+action('pauseGuide','玩法说明','secondary')+'</div><div class="actions">'+action('pauseJournal','调查手记','minor')+action('home','返回标题','minor')+'</div>',false);
    $('resume').onclick=returnToGame;$('pauseGuide').onclick=guide;$('pauseJournal').onclick=journal;$('home').onclick=goHome;
  }
  function beforeExtra(){if(active(state.phase)||state.phase==='puzzle')game.pause()}
  function guide(){
    beforeExtra();
    modal('guide','进屋之前','FIELD GUIDE',
      '<p>在玩偶屋里度过四幕，找回三枚发条。八音盒每五分钟醒来一处，二十分钟的钟响后才能推开玄关。</p><div class="help-row"><span>前进 / 后退 / 横移</span><span><kbd>W</kbd> <kbd>S</kbd> <kbd>A</kbd> <kbd>D</kbd></span></div><div class="help-row"><span>环顾</span><span>拖动，或双击空处自由转向</span></div><div class="help-row"><span>键盘转身 / 抬头低头</span><span><kbd>← →</kbd> / <kbd>PgUp PgDn</kbd></span></div><div class="help-row"><span>对准物件，调查或躲藏</span><span><kbd>E</kbd> 或点互动提示</span></div><div class="help-row"><span>手电 / 暂停</span><span><kbd>F</kbd> / <kbd>Esc</kbd></span></div><p><strong>听到三声敲门，先找衣柜。</strong> 脚步变近时心跳也会变快。也可以拐过门洞，关灯站定。若她已经看见你，先设法遮住视线。停电时，打开手电照找旧物上的检修标记。</p><p><small>触屏可用左下摇杆移动，拖右侧看向。守夜进度和摆到一半的机关会自动保存。回来时从玄关接续。</small></p><div class="actions">'+action('guideBack',state.phase==='title'?'返回标题':'返回暂停菜单')+'</div>');
    $('guideBack').onclick=back;
  }
  function soundSettings(){
    if(panel==='loading'||['scare','won','lost'].includes(state.phase))return;
    beforeExtra();
    modal('sound','声音设置','STEREO MONITOR',
      '<div class="setting-row"><label for="volume">总音量</label><input id="volume" type="range" min="0" max="100" value="'+Math.round(volume*100)+'"><output id="volNum"></output></div><div class="setting-row"><span>所有游戏声音</span><button id="mute" class="minor"></button></div><h3>耳机试听</h3><p>敲门声从选定的一侧传来。心跳是一重一轻的双拍。</p><div class="test-buttons">'+action('leftTest','左侧敲门','minor')+action('heartTest','双拍心跳','minor')+action('rightTest','右侧敲门','minor')+'</div><p id="soundResult" role="status"></p><div class="actions">'+action('soundBack','完成')+'</div>');
    function sync(){setText($('volNum'),Math.round(volume*100)+'%');setText($('mute'),muted?'已静音 · 打开':'已开启 · 静音');$('mute').setAttribute('aria-pressed',String(muted))}
    sync();$('volume').oninput=e=>{volume=Number(e.target.value)/100;storeMix();sync()};
    $('mute').onclick=()=>{muted=!muted;storeMix();sync()};
    const preview=async(name,pan,label)=>{
      clearTimeout(previewTimer);
      if(muted||!volume){setText($('soundResult'),'先开启声音并调高音量，即可试听。');return}
      try{await audio.init();if(panel!=='sound')return;audio.setPaused(false);audio.cue(name,pan);setText($('soundResult'),label);previewTimer=setTimeout(()=>{if(panel==='sound'){audio.setPaused(true);setText($('soundResult'),'试听结束。')}},1800)}catch{setText($('soundResult'),'浏览器暂未开启音频，请再次点试听。')}
    };
    $('leftTest').onclick=()=>preview('knock',-.95,'左侧 · 三声敲门');$('heartTest').onclick=()=>preview('heartbeat',0,'中央 · 双拍心跳');$('rightTest').onclick=()=>preview('knock',.95,'右侧 · 三声敲门');$('soundBack').onclick=back;
  }
  function foldedMap(){
    const rooms=[['nursery','星星育婴室','摇篮 · 镜子'],['hall','晚安长廊','北端挂钟'],['music','月影琴房','谱架 · 钢琴'],['tea','玫瑰茶室','座位簿 · 茶车']];
    const cells=rooms.map(([pos,name,things])=>'<div class="map-room map-'+pos+(state.room===name?' present':'')+'"><b>'+name+'</b><small>'+things+'</small></div>').join('');
    return '<details class="map-fold"><summary>打开宅邸平面图</summary><div class="house-map">'+cells+'<span class="map-exit">南 · 玄关大门</span></div><small>粉色框标出当前房间。玄关在入屋时的背后。</small></details>';
  }
  function journal(){
    beforeExtra();
    const entries=state.clues||[], task=state.investigation;
    const chapters=acts.map((name,i)=>{
      const list=entries.filter(e=>e.chapter===i+1);
      if(!list.length)return '';
      const rows=list.map(e=>'<details class="clue-entry"><summary>'+esc(e.title)+'</summary><p class="clue-body">'+esc(e.text)+'</p><small>'+esc(e.location)+'</small></details>').join('');
      return '<details class="chapter-notes" '+(i+1===task?.chapter?'open':'')+'><summary>'+name+' <small>'+list.length+' / 6</small></summary>'+rows+'</details>';
    }).join('');
    const clueLabel=task?.catchUp?'补录第'+['一','二','三','四'][task.chapter-1]+'幕':'本幕回声';
    modal('journal','调查手记','FIELD NOTES  /  '+String(entries.length).padStart(2,'0'),
      '<p class="puzzle-note">'+esc(task?.hint||'寻找宅邸里留下的物件。')+'<br><small>'+esc(task?.location||'')+'</small></p>'+
      ((state.powerStage||0)>=2?'<div class="puzzle-note"><strong>保险丝标记</strong><br>谱页上的三角刻痕，对应长廊挂钟旁的保险盒。</div>':'')+
      '<div class="help-row"><span>'+clueLabel+'</span><span>'+(task?.done||0)+' / 6</span></div><div class="help-row"><span>可抵挡追捕的回声</span><span>'+(state.wards||0)+'</span></div>'+
      (entries.length?'<h3>已记下的回声</h3>'+chapters:'<p>调查第一个物件后，可以在这里重读听见的往事。</p>')+
      (state.chapter===4&&entries.length<24?'<p><small>录完第四幕的六段回声后，可以沿着手记补找前三幕漏掉的声音。</small></p>':'')+
      foldedMap()+'<div class="actions">'+action('journalBack','返回暂停菜单')+'</div>');
    $('journalBack').onclick=back;
  }
  function puzzleView(){const id=state.puzzle?.id;if(!window.MelodyPuzzles.titles[id])return;modal('puzzle',window.MelodyPuzzles.titles[id],'MUSIC BOX  /  '+{rose:'ROSE',moon:'MOON',star:'STAR'}[id]);dialog.dataset.puzzle=id;dispose=window.MelodyPuzzles.mount(id,body,ok=>game.finishPuzzle(ok),()=>game.save())}
  function tapePlayer(){
    return '<div class="last-tape"><div class="cassette" aria-hidden="true"><span class="spool"></span><span class="magnetic-tape"></span><span class="spool"></span></div>'+action('listenEnd',muted||!volume?'开启声音并回放':'播放门后的录音','minor')+'<span class="track-time" aria-label="剩余时长">'+time(audio.recordingDuration)+'</span></div>';
  }
  function bindTape(){
    const player=body.querySelector('.last-tape'),button=$('listenEnd'),indicator=player.querySelector('.track-time');
    let timer=0,token=0,playing=false;
    function stop(){
      token++;clearTimeout(timer);
      if(playing)game.stopRecording();
      playing=false;player.classList.remove('turning');button.setAttribute('aria-pressed','false');
      setText(button,muted||!volume?'开启声音并回放':'播放门后的录音');setText(indicator,time(audio.recordingDuration));
    }
    button.onclick=async()=>{
      if(playing){stop();return}
      if(muted||!volume){muted=false;if(!volume)volume=.5;storeMix()}
      const request=++token;playing=true;
      if(!await audio.init()||request!==token){if(request===token){stop();toast('浏览器未开启音频。可以再点一次播放。')}return}
      const seconds=game.playRecording();
      if(!seconds){stop();return}
      player.classList.add('turning');button.setAttribute('aria-pressed','true');setText(button,'停止回放');
      const until=performance.now()+seconds*1000;
      function tick(){
        const left=until-performance.now();
        if(left<=0){stop();return}
        setText(indicator,time(left/1000));timer=setTimeout(tick,220);
      }
      tick();
    };
    const onVisibility=()=>{if(document.hidden)stop()};
    window.addEventListener('blur',stop);document.addEventListener('visibilitychange',onVisibility);
    dispose=()=>{stop();window.removeEventListener('blur',stop);document.removeEventListener('visibilitychange',onVisibility)};
  }
  function archiveRecording(){
    modal('archive','门后的摇篮曲','DOLLHOUSE TAPES  /  B',
      '<p class="puzzle-note">听到那一拍空白的时候，再等一等。屋里有谁学会了接着唱。</p>'+tapePlayer()+'<div class="actions">'+action('archiveBack','返回标题','secondary')+'</div>');
    bindTape();$('archiveBack').onclick=back;
  }
  function ending(won){
    const complete=won&&state.clues.length===24;
    const story=complete?'门开了。你留在门外听完最后一句。小兔接住了空着的那一拍，粉兜帽里的她终于也闭上了眼睛。':
      won?'你在天亮前推开了大门。身后，八音盒又唱到那一拍空白。这回你已经站在门外。':
      '柜门外传来两下轻轻的拍打。再睁眼时，你又站在玄关。';
    modal('ending',complete?'她把歌唱完了。':won?'天亮了。':'她找到你了。',complete?'END OF TAPE  /  B':won?'END OF TAPE  /  A':'SIGNAL LOST',
      '<p class="puzzle-note">'+story+'</p>'+(complete?tapePlayer():'')+
      '<div class="help-row"><span>守夜时长</span><span>'+time(state.elapsed)+'</span></div><div class="help-row"><span>找回的发条 / 调查回声</span><span>'+state.keys.length+' / 3　·　'+state.clues.length+' / 24</span></div>'+
      (!won?'<p><small>本夜进度已保留。听见三声敲门，先留意身边最近的门洞和衣柜。</small></p>':'')+
      '<div class="actions">'+action('again',won?'再开一夜':'从玄关醒来')+action('endHome','返回标题','secondary')+'</div>',false);
    if(complete)bindTape();
    $('again').onclick=won?fresh:()=>safeBegin(()=>game.retry());$('endHome').onclick=goHome;
  }
  function back(){
    if(panel==='puzzle'){game.finishPuzzle(false);return}
    if(panel==='pause'){returnToGame();return}
    if(panel==='ending'||panel==='loading')return;
    closeDialog();if(state.phase==='paused')pauseView();
  }
  function update(s){
    const prev=previousPhase;state=s;previousPhase=s.phase;
    document.body.dataset.phase=s.phase;$('title').hidden=s.phase!=='title';$('hud').hidden=['title','won','lost','scare'].includes(s.phase);
    $('pauseButton').disabled=!active(s.phase)&&s.phase!=='puzzle';$('audioButton').disabled=['scare','won','lost'].includes(s.phase);
    const danger= s.phase==='chase' || s.warning;
    $('controlHint').hidden=s.elapsed>48||s.hidden||s.phase!=='playing';
    setText($('elapsed'),time(s.elapsed));setText($('room'),s.room);
    setText($('chapter'),'第'+['一','二','三','四'][s.chapter-1]+'幕　'+(acts[s.chapter-1]||''));
    setText($('objective'),s.objective);setText($('secondaryObjective'),s.investigation?.id?(s.investigation.catchUp?'补录 · ':'回声 · ')+s.investigation.hint:'');
    setText($('heldKeys'),s.keys.length+' / 3');setText($('caption'),s.message||'');
    const target=s.target;const interact=$('interact');interact.hidden=!target||!active(s.phase);
    setText(interact.querySelector('span'),target?.label||'');$('hud').classList.toggle('can-use',!!target);$('hud').classList.toggle('hiding',s.hidden);
    $('hud').style.setProperty('--threat',danger?Math.min(.67,s.threat*.7):0);
    $('lightButton').classList.toggle('off',!s.flashlight);$('lightButton').setAttribute('aria-pressed',String(s.flashlight));setText($('lightButton').querySelector('span'),s.flashlight?'手电 · 亮':'手电 · 灭');
    const status={title:['待机','STANDBY'],playing:['录制中','RECORDING'],chase:['录制中','RECORDING'],paused:['暂停','PAUSE'],puzzle:['校准中','WINDING'],scare:['失真','SIGNAL LOST'],lost:['中断','STOP'],won:['结束','END OF TAPE']}[s.phase]||['录制中','RECORDING'];
    setText($('deckStatus'),status[0]);setText($('deckEn'),status[1]);$('tapeProgress').style.width=Math.min(100,s.elapsed/12)+'%';
    if(s.phase!==prev){
      if(s.phase==='paused')pauseView();
      else if(s.phase==='puzzle')puzzleView();
      else if(s.phase==='won'||s.phase==='lost')ending(s.phase==='won');
      else{closeDialog();if(s.phase==='title')syncTitle()}
    }
  }
  $('archive').onclick=archiveRecording;$('closeModal').onclick=back;$('guideButton').onclick=guide;$('audioButton').onclick=soundSettings;
  $('journalButton').onclick=journal;$('interact').onclick=()=>game.interact();$('lightButton').onclick=()=>game.toggleLight();$('pauseButton').onclick=()=>game.pause();
  $('enter').onclick=()=>{if(game.hasSave())safeBegin(()=>game.continueRun());else fresh()};
  $('newRun').onclick=()=>{
    modal('new','重新开始这一夜？','REWIND','<p>从第一幕回到玄关，本夜已经记录的守夜时长和发条会重新计算。</p><div class="actions">'+action('rewind','从头开始')+action('keep','保留进度','secondary')+'</div>');
    $('rewind').onclick=fresh;$('keep').onclick=back;
  };
  function foldMission(){
    const details=$('missionBody'),control=$('missionFold');details.hidden=!details.hidden;
    control.setAttribute('aria-expanded',String(!details.hidden));control.title=(details.hidden?'展开':'收起')+'任务提示（H）';
  }
  $('missionFold').onclick=foldMission;
  window.addEventListener('keydown',event=>{
    if(!event.repeat&&!event.ctrlKey&&!event.metaKey&&!event.altKey&&event.code==='KeyH'&&!panel&&active(state.phase)){
      event.preventDefault();foldMission();
    }
  });
  $('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else if(document.documentElement.webkitRequestFullscreen)document.documentElement.webkitRequestFullscreen();else toast('当前浏览器已使用可用的全部游戏区域。')}catch{toast('当前窗口未允许全屏，可直接在此游玩。')}};
  document.addEventListener('fullscreenchange',()=>{const name=document.fullscreenElement?'退出全屏':'全屏';setText($('fullscreen').querySelector('span'),name);$('fullscreen').setAttribute('aria-label',name)});
  window.addEventListener('keydown',e=>{
    if(!panel)return;
    if(e.key==='Escape'){
      e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)back();
    }else if(e.key==='Tab'){
      const nodes=[...dialog.querySelectorAll('button:not([disabled]),input,summary')].filter(n=>!n.hidden && n.offsetParent!==null);
      if(!nodes.length)return;const first=nodes[0],last=nodes[nodes.length-1];
      if(e.shiftKey&&(document.activeElement===first||document.activeElement===dialog)){last.focus();e.preventDefault()}
      if(!e.shiftKey&&document.activeElement===last){first.focus();e.preventDefault()}
    }
  },true);
  layer.addEventListener('click',e=>{if(e.target===layer && ['guide','sound','journal','new'].includes(panel))back()});
  const stick=$('joystick');let stickId=null,startX=0,startY=0;
  const touch=query=>{
    const enabled=query.matches||navigator.maxTouchPoints>0;
    document.body.classList.toggle('joystick-on',enabled);
    setText($('interact').querySelector('kbd'),enabled?'点按':'E');
  };
  const touchQuery=matchMedia('(pointer:coarse)');touch(touchQuery);touchQuery.addEventListener?.('change',()=>touch(touchQuery));
  function move(e){if(e.pointerId!==stickId)return;const r=stick.clientWidth*.38,dx=e.clientX-startX,dy=e.clientY-startY,scale=Math.max(1,Math.hypot(dx,dy)/r);game.setMove(-dy/(r*scale),dx/(r*scale));stick.firstElementChild.style.transform='translate(calc(-50% + '+dx/scale+'px),calc(-50% + '+dy/scale+'px))'}
  function release(){stickId=null;game?.setMove(0,0);stick.firstElementChild.style.transform='translate(-50%,-50%)'}
  stick.addEventListener('pointerdown',e=>{if(stickId!==null)return;stickId=e.pointerId;stick.setPointerCapture(e.pointerId);const b=stick.getBoundingClientRect();startX=b.left+b.width/2;startY=b.top+b.height/2;move(e)});
  stick.addEventListener('pointermove',move);['pointerup','pointercancel','lostpointercapture'].forEach(n=>stick.addEventListener(n,e=>{if(e.pointerId===stickId)release()}));window.addEventListener('blur',release);
  game=new window.MelodyGame(canvas,update);syncTitle();
})();
