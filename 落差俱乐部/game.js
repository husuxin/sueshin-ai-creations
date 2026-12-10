(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const {routes,create,step,prepare,release,trick} = FallLine;
  const art = RidgeArt, audio = RidgeAudio;
  const expeditions=window.ParkSports;
  const atlasDialog=$('atlas');
  let atlas;
  const stage=$('stage'), reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const held = new Set(), pointerHolds = new Map();
  const actions = {ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'fast',KeyW:'fast',ArrowDown:'brake',KeyS:'brake',KeyQ:'tip',KeyE:'tail'};
  const featureNames = {gate:'旗门',ramp:'跳台',rail:'栏杆',rock:'岩石'};
  const storageKey = 'fallline.club.records.1';
  const classic=['ski','mtb','skate'];
  let stages=classic,seriesName='三项连降',seriesKey='relay';
  let relay=null;
  function stored(key, fallback) {try{return JSON.parse(localStorage.getItem(key)) ?? fallback}catch(_){return fallback}}
  function save(key, value) {try{localStorage.setItem(key,JSON.stringify(value))}catch(_){}}
  let records=stored(storageKey,{}); if (!records || typeof records!=='object'||Array.isArray(records)) records={};
  let sound=stored('fallline.club.sound',true)!==false;
  const options={
    equipment:{skis:'双板',snowboard:'单板'},
    light:{day:'白昼',sunset:'落日',bluehour:'蓝调',night:'极光夜'},
    weather:{clear:'晴朗',flurry:'飘雪',snowfall:'大雪',inversion:'云海'},
    quality:{auto:'自动',smooth:'流畅',high:'精细',lite:'轻量'},
    camera:{chase:'跟随',wide:'远景',helmet:'头盔',side:'侧拍'}
  };
  const selection={equipment:'skis',light:'sunset',weather:'clear',camera:'chase',quality:'auto'};
  for(const name of Object.keys(options)){
    const value=stored('fallline.club.'+name,selection[name]);
    if(Object.hasOwn(options[name],value))selection[name]=value;
  }
  const conditions=$('conditions');
  let mapOpen=true;
  let s=create('ski'), renderer, dialog=null, focusBefore=null;
  let drag=null, yawTarget=0, pitchTarget=0;
  let last=0, debt=0, hudUpdate=0, cueUntil=0, previewTime=0, viewDirty=true;
  const fmtTime=t=>{const ds=Math.floor(t*10+.00001);return Math.floor(ds/600)+':'+String(Math.floor(ds/10)%60).padStart(2,'0')+'.'+ds%10};
  let glView=null,liteView=null,glCanvas=$('world'),liteCanvas=glCanvas.cloneNode(false),glUnavailable=false;
  const recentFrames=[];
  let windowMs=0,observedFPS=0,frameP95=0,headroom=0,adaptive=1;
  function resetSamples(){recentFrames.length=0;windowMs=0;headroom=0}
  function switchRenderer(){
    const wantsGL=selection.quality!=='lite'&&!glUnavailable;
    if(wantsGL&&!glView){
      try{
        glView=ParkEngine.create(glCanvas);
        glCanvas.addEventListener('webglcontextlost',e=>{
          e.preventDefault();glUnavailable=true;if(s.mode==='running')pause();switchRenderer();
        },{once:true});
      }catch(error){glUnavailable=true;console.info('启用轻量画面。',error.message)}
    }
    const useGL=wantsGL&&glView,canvas=useGL?glCanvas:liteCanvas;
    if($('world')!==canvas)$('world').replaceWith(canvas);
    if(!useGL&&!liteView)liteView=RidgeLite.create(canvas);
    renderer=useGL?glView:liteView;document.body.dataset.renderer=useGL?'three':'lite';
    const scale=selection.quality==='smooth'?.64:selection.quality==='auto'?adaptive:1;
    renderer.resize();renderer.setScale?.(scale);viewDirty=true;resetSamples();
  }
  function recordFrame(ms){
    if(ms<=0)return;
    recentFrames.push(ms);windowMs+=ms;if(windowMs<1400)return;
    const avg=windowMs/recentFrames.length;observedFPS=Math.round(1000/avg);
    recentFrames.sort((a,b)=>a-b);
    frameP95=recentFrames[Math.floor(recentFrames.length*.95)];
    if(selection.quality==='auto'&&renderer===glView){
      let next=adaptive;
      if(avg>21.5&&frameP95>21.5&&recentFrames.length>1){next=Math.max(.49,adaptive*(avg>31?.77:.9));headroom=0}
      else if(avg<17.4&&frameP95<18.5){headroom++;if(headroom>=4){next=Math.min(1,adaptive+.07);headroom=0}}
      else headroom=0;
      if(Math.abs(next-adaptive)>.009){adaptive=next;renderer.setScale(adaptive)}
    }
    recentFrames.length=0;windowMs=0;
  }
  switchRenderer();
  function clearInput() {
    held.clear();pointerHolds.clear();document.querySelectorAll('.touch button.active').forEach(el=>el.classList.remove('active'));
    resetLook();
    s.fast=false;s.charging=false;s.charge=0;
  }
  function resetLook(){
    drag=null;yawTarget=pitchTarget=s.lookYaw=s.lookPitch=0;
  }
  function changeMode(mode) {
    s.mode=mode;document.body.dataset.mode=mode;
    $('hero').hidden=$('dock').hidden=mode!=='preview';
    $('map-card').hidden=mode==='finished'||mode==='paused';
    $('ski-light').hidden=mode!=='preview';
    $('hud').hidden=mode==='preview';
    $('touch').hidden=mode!=='running';
    $('pause').hidden=$('camera').hidden=$('settings-live').hidden=mode!=='running';
    $('guide').hidden=mode==='running'||mode==='paused'||mode==='finished';
    viewDirty=true;renderer.resize();
  }
  function choose(sport) {
    if(!routes[sport])return;
    s=create(sport);previewTime=0;cueUntil=0;observedFPS=0;resetSamples();save('fallline.club.route',sport);
    const climate=stored('fallline.club.environment.'+sport,{});
    const defaultLight=sport==='ski'?stored('fallline.club.light','sunset'):sport==='wingsuit'?'sunset':'day';
    selection.light=Object.hasOwn(options.light,climate?.light)?climate.light:Object.hasOwn(options.light,defaultLight)?defaultLight:'day';
    selection.weather=Object.hasOwn(options.weather,climate?.weather)?climate.weather:'clear';
    if(sport==='ski'&&!climate?.weather){const prior=stored('fallline.club.weather','clear');if(Object.hasOwn(options.weather,prior))selection.weather=prior}
    for(const name of ['light','weather'])conditions.querySelector('input[name="'+name+'"][value="'+selection[name]+'"]').checked=true;
    const r=routes[sport];
    document.body.dataset.sport=sport;
    document.body.style.setProperty('--sport',r.color);document.body.style.setProperty('--edge',r.keyColor);
    $('route-title').textContent=r.title;$('route-en').textContent=r.english;$('discipline').textContent=r.discipline;
    $('route-id').textContent=r.id;$('map-id').textContent=r.id+' / '+Object.keys(routes).length;$('intro').textContent=r.intro;
    $('length').textContent=r.length<100?r.length:(r.length/1000).toFixed(2);
    $('length-unit').textContent=r.length<100?' 米':' 公里';
    const sample=!expeditions[sport]&&window.RidgeWorld?.sample;
    $('drop-stat').textContent=sample?'↘　落差 '+Math.round(sample(sport,0).y-sample(sport,r.length).y)+' 米':'';
    const count=(r.goalCount??r.layout.filter(f=>f[0]===r.feature).length);
    $('objective').textContent=expeditions[sport]?count+' 个'+r.goal+'目标':count+' '+({gate:'道旗门',ramp:'座跳台',rail:'根栏杆'}[r.feature]);
    atlas?.highlight(sport);
    const legName=classic.includes(sport)?'经典三项连降':ParkMap.regions[ParkMap.regionFor(sport)].name+'三项';
    $('relay').firstChild.textContent=legName+' ';$('relay').title='依次挑战三条线路，累计三段成绩';
    lighting();changeMode('preview');
  }
  function applyCamera(){
    s.cameraMode=selection.camera;
    $('camera').textContent=options.camera[s.cameraMode]+'视角';
    document.body.dataset.camera=s.cameraMode;
    viewDirty=true;
  }
  function toggleCamera(){
    const modes=Object.keys(options.camera);
    selectOption('camera',modes[(modes.indexOf(selection.camera)+1)%modes.length]);
  }
  $('camera').onclick=toggleCamera;
  function drawMap(){
    if(!mapOpen)return;
    if(expeditions[s.sport]){ParkLite.routeMap($('map'),s,routes[s.sport]);return}
    art.map($('map'),routes[s.sport],s.sport,s.mode==='preview'?null:s.distance,s.x,s.light==='night');
  }
  function weatherNames(){
    if(s.sport==='ski'||s.sport==='snowmobile')return options.weather;
    if(s.sport==='dive')return {clear:'平潮',flurry:'涌流',snowfall:'强流',inversion:'浑水'};
    return {clear:'晴朗',flurry:'阵风',snowfall:'风雨',inversion:'浓雾'};
  }
  function lighting(){
    const snow=s.sport==='ski';
    s.light=selection.light;s.weather=selection.weather;
    s.equipment=snow?selection.equipment:s.sport;
    Object.assign(document.body.dataset,{light:s.light,weather:s.weather,equipment:s.equipment});
    $('setup-title').textContent=snow?'雪场设置':s.sport==='dive'?'潜水设置':'环境与镜头';
    const sky=s.light==='night'&&!snow?'夜色':options.light[s.light];
    $('setup-summary').textContent=(snow?[options.equipment[s.equipment]]:[]).concat(sky,weatherNames()[s.weather]).join(' · ');
    applyCamera();drawMap();
  }
  function selectOption(name,value){
    if(!Object.hasOwn(options[name],value)||(name==='equipment'&&s.mode!=='preview'))return;
    selection[name]=value;
    if(name==='light'||name==='weather')save('fallline.club.environment.'+s.sport,{light:selection.light,weather:selection.weather});
    else save('fallline.club.'+name,value);
    if(name==='quality')switchRenderer();
    if(name==='camera')resetLook();
    lighting();
    const radio=conditions.querySelector('input[name="'+name+'"][value="'+value+'"]');
    radio.checked=true;
  }
  for(const grid of conditions.querySelectorAll('[data-choices]')){
    const name=grid.dataset.choices;
    for(const [value,title] of Object.entries(options[name])){
      const label=document.createElement('label'),input=document.createElement('input'),span=document.createElement('span');
      input.type='radio';input.name=name;input.value=value;input.checked=selection[name]===value;
      input.onchange=()=>selectOption(name,value);span.textContent=title;
      label.append(input,span);grid.append(label);
    }
  }
  function openSettings(){
    if(conditions.open || dialog)return;
    const snow=s.sport==='ski',racing=s.mode==='running';
    $('conditions-title').textContent=$('setup-title').textContent;
    const wx=weatherNames();
    conditions.querySelectorAll('[name="weather"]').forEach(el=>el.nextElementSibling.textContent=wx[el.value]);
    conditions.querySelector('[name="light"][value="night"]').nextElementSibling.textContent=snow?'极光夜':'夜色';
    $('performance-reading').textContent=observedFPS?'约 '+observedFPS+' FPS · P95 '+frameP95.toFixed(1)+' ms':'';
    if(glUnavailable)$('performance-reading').textContent='当前设备使用轻量画面';
    $('conditions-route').textContent=routes[s.sport].title;
    $('equipment-options').hidden=!snow;
    $('equipment-options').disabled=racing;
    $('equipment-options').querySelector('legend').textContent=racing?'雪具 · 在出发前更换':'雪具';
    $('settings-done').textContent=racing?'继续比赛':'完成';
    $('look-help').textContent=matchMedia('(pointer:coarse)').matches?'滑行时拖动画面空白处环顾，松开回正。':'滑行时右键拖动画面或按 I J K L 环顾，松开回正。';
    clearInput();audio.update(s,false);s.inspectView=true;viewDirty=true;debt=0;
    document.body.classList.add('settings-open');conditions.showModal();
  }
  $('settings-preview').onclick=$('settings-live').onclick=openSettings;
  function setImmersive(enabled){
    $('immersive-option').checked=enabled;document.body.classList.toggle('immersive',enabled);
    renderer.resize();viewDirty=true;
  }
  $('immersive-option').onchange=e=>setImmersive(e.target.checked);
  $('restore-hud').onclick=()=>{setImmersive(false);$('camera').focus({preventScroll:true})};
  $('settings-done').onclick=$('settings-close').onclick=()=>conditions.close();
  conditions.addEventListener('click',e=>{
    if(e.target!==conditions)return;
    const box=conditions.getBoundingClientRect();
    if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)conditions.close();
  });
  conditions.addEventListener('close',()=>{
    document.body.classList.remove('settings-open');s.inspectView=false;viewDirty=true;last=0;debt=0;
    if(s.mode==='running'&&document.hidden)pause();
  });
  $('map-toggle').onclick=()=>{mapOpen=!mapOpen;$('map').hidden=!mapOpen;$('map-toggle').setAttribute('aria-expanded',String(mapOpen));drawMap()};
  function say(text,seconds=1.45){$('cue').textContent=text;cueUntil=s.time+seconds}
  function raceEvent(kind,label,points) {
    audio.event(kind,s);
    if(kind==='score')say(label+'  +'+points+(s.chain>1?'  连击 ×'+(1+(s.chain-1)*.2).toFixed(1):''));
    if(kind==='cue'||kind==='action'||kind==='info'||kind==='miss'||kind==='hit'||kind==='rail'||((kind==='jump'||kind==='land')&&label))say(label);
    if(kind==='finish')finish();
  }
  function startLeg(sport) {
    closePanel(false);clearInput();if(s.sport!==sport)choose(sport);s=create(sport);$('tech').hidden=true;audio.unlock();audio.event('start');
    changeMode('running');lighting();
    const route=routes[s.sport];
    $('run-name').textContent=(relay?(relay.length+1)+'/3 · ':'')+route.title;$('finish-distance').textContent=s.length+' m';$('touch-fast').textContent=route.action;
    const controls=route.controls;
    $('touch-brake').textContent=controls?.brake||'刹车';$('touch-fast').textContent=controls?.fast||route.action;
    $('touch-primary').textContent=controls?.primary||'起跳';$('touch-primary').setAttribute('aria-label',controls?.primary||'按住蓄力，松开起跳');
    $('touch-secondary').textContent=controls?.secondary||'花式';
    $('key-hint').textContent=controls?'← → 移动　 ↑ '+controls.fast+'　 ↓ '+controls.brake+'　 空格 '+controls.primary+'　 X '+controls.secondary:'← → 转向　 ↑ 加速　 ↓ 刹车　 空格 按住蓄力 · 松开跳　 X 花式';
    debt=0;last=0;hudUpdate=0;resetSamples();say(route.startHint||{ski:'穿过前方两根旗杆',mtb:'对准木跳台，冲出坡唇',skate:'在栏杆前约 2–5 米起跳'}[s.sport],3.2);
    drawHud();if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
  }
  function start(){relay=null;startLeg(s.sport)}
  function startRelay(){
    const region=ParkMap.regionFor(s.sport);const traditional=classic.includes(s.sport);
    stages=traditional?classic:ParkMap.regions[region].sports;
    seriesName=traditional?'三项连降':ParkMap.regions[region].name+'三项';
    seriesKey=traditional?'relay':'series-'+region;relay=[];startLeg(stages[0]);
  }
  function returnMenu() {
    relay=null;closePanel(false);clearInput();choose(s.sport);$('start').focus({preventScroll:true});
  }
  function pause() {
    if(s.mode!=='running'||conditions.open)return;
    clearInput();changeMode('paused');audio.update(s,false);
    panel('pause','途中休息','已暂停',p(routes[s.sport].title+'　·　'+Math.floor(s.distance)+' / '+s.length+' 米'),[
      [expeditions[s.sport]?'继续比赛':'继续滑行',resume],['重跑',()=>startLeg(s.sport)],['选线路',returnMenu]]);
    if(s.sport==='mtb')$('panel-buttons').firstChild.textContent='继续骑行';
  }
  function resume() {
    closePanel(false);clearInput();last=0;debt=0;changeMode('running');
    if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
  }
  function rows(data, cls='result-row') {
    const box=document.createElement('div');
    for(const [label,value] of data){const row=document.createElement('div'),a=document.createElement('span'),b=document.createElement('b');
      row.className=cls;a.textContent=label;b.textContent=value;row.append(a,b);box.append(row);}
    return box;
  }
  function p(content,cls=''){const el=document.createElement('p');el.className=cls;el.textContent=content;return el}
  function group(...nodes){const box=document.createElement('div');box.append(...nodes);return box}
  function best(key,score,time){
    const previous=records[key]||{};
    const record={score:Math.max(Number(previous.score)||0,score),time:Math.min(Number(previous.time)||Infinity,time)};
    records[key]=record;save(storageKey,records);return record;
  }
  function scoreLine(value){
    const el=document.createElement('div'),unit=document.createElement('small');
    el.className='big-score';el.textContent=value.toLocaleString();unit.textContent='分';el.append(unit);return el;
  }
  function finish() {
    clearInput();changeMode('finished');audio.update(s,false);
    const r=routes[s.sport], count=(r.goalCount??r.layout.filter(f=>f[0]===r.feature).length);
    const record=best(s.equipment==='snowboard'?'ski-board':s.sport,s.score,s.time);
    const rank=s.score>=r.medals[1]&&s.goals>=Math.ceil(count*.7)?'金章':s.score>=r.medals[0]&&s.goals>=Math.ceil(count*.4)?'银章':'完赛铜章';
    const extra=expeditions[s.sport]?['路线长度',r.length+' 米']:['最长滞空',s.longestAir.toFixed(2)+' 秒'];
    const result=group(scoreLine(s.score),rows([['完赛用时',fmtTime(s.time)],[r.goal,s.goals+' / '+count],['最长连击',s.maxChain+' 次'],extra]),
      p('个人最佳　'+record.score.toLocaleString()+' 分　·　最快 '+fmtTime(record.time),'best'));
    if (!relay) {
      panel('finish',r.title+'  /  终点',rank,result,[['再跑一次',start],['换一条线路',returnMenu]]);
    } else {
      relay.push({sport:s.sport,equipment:s.equipment,score:s.score,time:s.time});
      if(relay.length<stages.length){
        const nextSport=stages[relay.length], next=routes[nextSport];
        result.append(p('下一段　'+next.title+' · '+next.discipline,'next-leg'));
        panel('finish',seriesName+'  /  '+relay.length+' OF 3',r.title+' · '+rank,result,
          [[(stages===classic?'换上':'进入')+next.sportName,()=>startLeg(nextSport)],['结束连降',returnMenu]]);
      }else{
        const total=relay.reduce((sum,leg)=>sum+leg.score,0),seconds=relay.reduce((sum,leg)=>sum+leg.time,0);
        const overall=best(seriesKey+(relay.some(leg=>leg.equipment==='snowboard')?'-board':''),total,seconds);
        panel('finish',seriesName+'  /  3 OF 3',seriesName+'完赛',group(scoreLine(total),rows([
          ['总用时',fmtTime(seconds)],...relay.map(leg=>[routes[leg.sport].title,leg.score+' 分　·　'+fmtTime(leg.time)])]),
          p('连降最佳　'+overall.score.toLocaleString()+' 分　·　最快 '+fmtTime(overall.time),'best')),
          [['再跑三项',()=>{relay=[];startLeg(stages[0])}],['选线路',returnMenu]]);
      }
    }
    drawHud();
  }
  function guide() {
    const r=routes[s.sport];
    const touch=matchMedia('(pointer:coarse),(max-width:680px)').matches;
    const ctl=r.controls;
    const keys=ctl?[
      ['左右移动', touch?'◀ / ▶':'← → 或 A D'],[ctl.fast,touch?'右侧动作键':'↑ 或 W'],[ctl.brake,touch?'右侧动作键':'↓ 或 S'],
      [ctl.primary,touch?'右侧动作键':'空格'],[ctl.secondary,touch?'右侧动作键':'X'],['切换视角',touch?'右上角镜头按钮':'C 或 V']
    ]:touch?[
      ['左手按住 ◀ 或 ▶','控制方向'],['右手按住'+r.action+'或刹车','控制速度'],['按住起跳蓄力，松手离地','空中点花式'],['拖动画面空白处','环顾，松开回正'],['点右上角视角按钮','切换四种镜头']
    ]:[
      ['左右转向','← →　或　A D'],[r.action+'加速','↑　或　W'],['刹车','↓　或　S'],['按住蓄力，松开起跳','空格'],['空中转体 360°','X'],['跟随 / 远景 / 头盔 / 侧拍','C 或 V'],['环顾，松开回正','右键拖动 / I J K L'],['打开设置','G'],['暂停 / 继续','P 或 Esc']
    ];
    if (s.equipment === 'skis') {
      keys.splice(1, 0, ['压板头 / 压板尾', touch ? '按住板头 / 板尾' : '按住 Q / E']);
    }
    keys.push(['沉浸画面',touch?'设置中开启，点「显示仪表」恢复':'H 切换']);
    const board=s.equipment==='snowboard';
    panel('guide',(board?'单板滑雪':r.sportName)+'  /  '+r.title,'操作指南',
      group(rows(keys,'help-row'),p(board?'用左右方向切换前后刃。换刃需要时间，进旗门前提前规划弧线。':r.detail,'tip'),p('获得金章需要完成 '+Math.ceil((r.goalCount??r.layout.filter(f=>f[0]===r.feature).length)*.7)+' 次'+r.goal+'，并达到 '+r.medals[1]+' 分。'+(ctl?'':'坡唇前松开蓄力能跳得更高，顺坡落地得分更多。'))),
      [['知道了',()=>closePanel(true)]]);
  }
  function panel(kind,label,title,body,buttons) {
    if(!dialog)focusBefore=document.activeElement;
    dialog=kind;$('panel-label').textContent=label;$('panel-title').textContent=title;$('panel-body').replaceChildren(body);
    $('panel-buttons').replaceChildren();
    for(const [text,action] of buttons){const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=action;$('panel-buttons').append(b)}
    $('overlay').hidden=false;
    for(const el of [document.querySelector('.mast'),$('hero'),$('dock'),$('map-card'),$('ski-light')]) el.inert=true;
    $('panel').focus({preventScroll:true});
  }
  function closePanel(restore){
    if(!dialog)return;
    dialog=null;$('overlay').hidden=true;
    for(const el of [document.querySelector('.mast'),$('hero'),$('dock'),$('map-card'),$('ski-light')])el.inert=false;
    if(restore&&focusBefore instanceof HTMLElement)focusBefore.focus({preventScroll:true});
    focusBefore=null;
  }
  function technique() {
    const el=$('tech'), label=$('tech-label'), value=$('tech-value'), meter=$('tech-meter');
    let strength=0;
    if(s.charging){
      label.textContent='起跳蓄力';value.textContent=Math.round(s.charge*100)+'% · 松开起跳';strength=s.charge;
    }else if(s.rail){
      label.textContent='磨杆';value.textContent=(s.distance-s.rail.d).toFixed(1)+' / 9 m';strength=(s.distance-s.rail.d)/9;
    }else if(!s.grounded){
      label.textContent='腾空';value.textContent=s.airTime.toFixed(1)+' s　↑ '+Math.max(0,s.air).toFixed(1)+' m';strength=Math.min(1,s.air/5);
    }else if(s.lastLanding && s.time-s.lastLanding.at<2.2){
      const land=s.lastLanding;
      label.textContent=land.grade;value.textContent='滞空 '+land.seconds.toFixed(1)+' s　最高 '+land.height.toFixed(1)+' m';strength=0;
    }else{el.hidden=true;return}
    meter.style.width=(strength*100)+'%';el.hidden=false;
  }
  function drawHud() {
    const r=routes[s.sport],f=s.features[s.next];
    if(!expeditions[s.sport])technique();drawMap();
    $('distance').textContent=Math.floor(s.distance)+' m';$('clock').textContent=fmtTime(s.time);
    $('progress').style.width=(100*s.distance/s.length)+'%';$('speed').textContent=Math.round(s.speed*3.6);
    $('score').textContent=s.score.toLocaleString();
    $('goal-count').textContent=r.goal+' '+s.goals+' / '+(r.goalCount??r.layout.filter(f=>f[0]===r.feature).length);
    if(expeditions[s.sport]){
      const stageInfo=expeditions[s.sport].status(s);
      $('move-label').textContent=stageInfo.motion||r.discipline;
      $('next-feature').textContent=stageInfo.next||r.goal;
      $('tech').hidden=!stageInfo.label;$('tech-label').textContent=stageInfo.label||'';
      $('tech-value').textContent=stageInfo.value??'';$('tech-meter').style.width=(100*Math.min(1,Math.max(0,stageInfo.meter||0)))+'%';
      if(s.time>=cueUntil)$('cue').textContent='';
      return;
    }
    const motion=s.rail?'磨杆中':!s.grounded?'腾空':s.fast?r.action+'中':s.equipment==='snowboard'?'单板滑雪':r.sportName;
    const sample=window.RidgeWorld?.sample;
    const grade=sample?Math.round((sample(s.sport,s.distance).y-sample(s.sport,s.distance+2).y)*50):null;
    const balance = s.skiLoad > .2 ? '压板头' : s.skiLoad < -.2 ? '压板尾' : motion;
    $('move-label').textContent=balance+(grade===null?'':'　·　下坡 '+grade+'%');
    if(s.time>=cueUntil)$('cue').textContent='';
    if(!f){$('next-feature').textContent='终点　'+Math.ceil(s.length-s.distance)+' m';return}
    const lead=Math.ceil(f.d-s.distance), side=Math.abs(f.x-s.x)<1.25?'正前方':f.x<s.x?'左侧':'右侧';
    const name=f.type==='rock'&&s.sport==='skate'?'路障':featureNames[f.type];
    $('next-feature').textContent=f.type==='rail'&&lead<=Math.max(5,s.speed*.5)&&s.grounded&&Math.abs(s.x-f.x)<=f.w?'现在起跳！':side+' · '+name+'　'+lead+' m';
  }
  function act(action){
    if(s.mode!=='running'||dialog||conditions.open)return;
    if(expeditions[s.sport])expeditions[s.sport].action(s,action==='jump'?'primary':'secondary',raceEvent);
    else if(action==='jump')prepare(s);else trick(s,raceEvent);
  }
  atlas=ParkMap.setup({routes,choose,current:()=>s.sport,prepare:(id,valid)=>{
    const preview=create(id),saved=stored('fallline.club.environment.'+id,{});
    preview.light=saved?.light||(id==='wingsuit'||id==='ski'?'sunset':'day');
    preview.weather=saved?.weather||'clear';preview.cameraMode=selection.camera;
    return renderer.prepare?.(preview,valid);
  },recordLine(id){
    const r=records[id==='ski'&&selection.equipment==='snowboard'?'ski-board':id];
    return r?.time?'　/　最佳 '+r.score+' 分 · '+fmtTime(r.time):'';
  }});
  atlasDialog.addEventListener('close',()=>{viewDirty=true;last=0});
  $('start').onclick=start;$('relay').onclick=startRelay;$('guide').onclick=guide;$('pause').onclick=pause;
  function soundLabel(){$('sound').setAttribute('aria-pressed',String(sound));$('sound').querySelector('span').textContent=sound?'声音开':'声音关'}
  if(!sound)audio.enable(false);soundLabel();
  $('sound').onclick=()=>{sound=!sound;audio.enable(sound);save('fallline.club.sound',sound);soundLabel()};
  document.addEventListener('keydown',e=>{
    if(conditions.open||atlasDialog.open)return;
    if(dialog) {
      if(e.code==='Tab'){
        const all=[...$('panel-buttons').children],first=all[0],end=all[all.length-1];
        if(e.shiftKey&&(document.activeElement===first||document.activeElement===$('panel'))){e.preventDefault();end.focus()}
        else if(!e.shiftKey&&document.activeElement===end){e.preventDefault();first.focus()}
      }
      if(e.code==='Escape' || (dialog==='pause'&&e.code==='KeyP')){e.preventDefault();if(e.repeat)return;if(dialog==='pause')resume();else if(dialog==='guide')closePanel(true);else returnMenu()}
      return;
    }
    if(e.code==='KeyG' && !e.repeat){e.preventDefault();openSettings();return}
    if(s.mode==='preview'){
      if(e.code==='Enter' && !(e.target instanceof HTMLButtonElement)){e.preventDefault();start()}
      return;
    }
    if(s.mode!=='running')return;
    if(e.code==='KeyH'){e.preventDefault();if(!e.repeat)setImmersive(!$('immersive-option').checked);return}
    if(e.code==='KeyC'||e.code==='KeyV'){e.preventDefault();if(!e.repeat)toggleCamera();return}
    if(['KeyJ','KeyL','KeyI','KeyK'].includes(e.code)){e.preventDefault();held.add(e.code);return}
    if(actions[e.code]){e.preventDefault();held.add(e.code);return}
    if(['Space','KeyX','KeyP','Escape'].includes(e.code)){e.preventDefault();if(e.repeat)return;if(e.code==='Space')act('jump');else if(e.code==='KeyX')act('trick');else pause()}
  });
  document.addEventListener('keyup',e=>{held.delete(e.code);if(e.code==='Space'&&s.mode==='running'&&!expeditions[s.sport]&&!dialog&&!conditions.open){e.preventDefault();release(s,raceEvent)}});
  const clamp=(value,lo,hi)=>Math.min(hi,Math.max(lo,value));
  stage.addEventListener('contextmenu',e=>{if(e.target===$('world')&&s.mode==='running')e.preventDefault()});
  stage.addEventListener('pointerdown',e=>{
    if(e.target!==$('world')||s.mode!=='running'||conditions.open||drag)return;
    if(e.pointerType==='mouse'&&e.button!==2)return;
    e.preventDefault();stage.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:s.lookYaw||0,pitch:s.lookPitch||0};
  });
  stage.addEventListener('pointermove',e=>{
    if(!drag||e.pointerId!==drag.id)return;
    yawTarget=clamp(drag.yaw+(e.clientX-drag.x)*.006,-1.35,1.35);
    pitchTarget=clamp(drag.pitch-(e.clientY-drag.y)*.005,-.52,.58);
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])
    stage.addEventListener(type,e=>{if(drag&&e.pointerId===drag.id)drag=null});
  function updateLook(dt){
    if(!drag){
      const pan=Number(held.has('KeyL'))-Number(held.has('KeyJ'));
      const tilt=Number(held.has('KeyI'))-Number(held.has('KeyK'));
      yawTarget=pan?clamp(yawTarget+pan*dt*1.9,-1.35,1.35):0;
      pitchTarget=tilt?clamp(pitchTarget+tilt*dt*1.3,-.52,.58):0;
    }
    const ease=1-Math.exp(-12*dt);
    s.lookYaw+=(yawTarget-s.lookYaw)*ease;s.lookPitch+=(pitchTarget-s.lookPitch)*ease;
    if(Math.abs(s.lookYaw)<.0002&&!yawTarget)s.lookYaw=0;
    if(Math.abs(s.lookPitch)<.0002&&!pitchTarget)s.lookPitch=0;
  }
  for(const b of $('touch').querySelectorAll('button')){
    const releasePointer=e=>{if(b.dataset.act==='jump'&&e.type==='pointerup'&&s.mode==='running'&&!expeditions[s.sport])release(s,raceEvent);else if(b.dataset.act==='jump'&&e.type==='pointercancel'){s.charging=false;s.charge=0}pointerHolds.delete(e.pointerId);if(![...pointerHolds.values()].includes(b.dataset.hold))b.classList.remove('active')};
    b.addEventListener('pointerdown',e=>{e.preventDefault();if(s.mode!=='running')return;b.setPointerCapture(e.pointerId);b.classList.add('active');if(b.dataset.hold)pointerHolds.set(e.pointerId,b.dataset.hold);else act(b.dataset.act)});
    for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,releasePointer);
    b.addEventListener('contextmenu',e=>e.preventDefault());
  }
  window.addEventListener('blur',()=>{if(s.mode==='running')pause();else clearInput()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden && s.mode==='running')pause();last=0;debt=0});
  new ResizeObserver(()=>{renderer.resize();viewDirty=true}).observe(stage);
  function frame(now) {
    const elapsed=last?Math.max(0,now-last):0,dt=Math.min(.22,elapsed/1000);last=now;
    if(atlasDialog.open||document.hidden){last=0;requestAnimationFrame(frame);return}
    if(!conditions.open&&!dialog&&(s.mode==='running'||s.mode==='preview'&&!reduced))recordFrame(elapsed);
    if(conditions.open){
      const animatedPreview=s.mode==='preview'&&!reduced;
      if(!document.hidden&&(viewDirty||animatedPreview)){
        if(animatedPreview){previewTime+=dt;s.time=previewTime}
        renderer.render(s);viewDirty=false;
      }
    } else if(s.mode==='running') {
      updateLook(dt);
      const active=new Set([...held].map(k=>actions[k]).concat([...pointerHolds.values()]));
      const input={left:active.has('left'),right:active.has('right'),fast:active.has('fast'),brake:active.has('brake'),tip:active.has('tip'),tail:active.has('tail')};
      s.fast=input.fast;debt+=dt;
      while(debt>=1/60 && s.mode==='running'){step(s,input,1/60,raceEvent);debt-=1/60}
      hudUpdate+=dt;if(hudUpdate>=.065){drawHud();audio.update(s,s.mode==='running');hudUpdate=0}
      renderer.render(s);viewDirty=false;
    } else if(s.mode==='preview' && !reduced && !document.hidden && !dialog){
      previewTime+=dt;s.time=previewTime;renderer.render(s);viewDirty=false;
    } else if(viewDirty){renderer.render(s);viewDirty=false}
    requestAnimationFrame(frame);
  }
  const initial=stored('fallline.club.route','wingsuit');
  choose(Object.hasOwn(routes,initial)?initial:'wingsuit');requestAnimationFrame(frame);
})();
