import {createComboGuide} from './combo-guide.js';
import {showSeaChart} from './sea-chart.js';
import {appendLookSetting,appendFpsSetting,appendComfortSetting} from './look-settings.js';
import {Vector3} from 'three';
import {STATIONS,SLOT_NAMES,readStage,saveStage} from './voyage-data.js';
const $=id=>document.getElementById(id);
const successText=['余火熄灭，渡口亮起了第一盏灯。','新藤合拢，灯芯重新升起。','风铃响了，三座航标已经连成航线。'];
export function bindVoyage({harbour,spells,walker,camera,world,input,sound,canvas,resetMeadow,mode,pause,capture,trial,school,outer,battle,stars}) {
  const story=mode==='story', dialog=$('panel'), hud=$('task'), lead=$('lead'), marker=$('marker'), fill=$('meter-fill'), toast=$('toast');
  const controller=school||outer||battle||trial||stars;
  const canChart=!!(story||outer||stars||mode==='free');
  $('chart-btn').hidden=!canChart;
  $('chart-btn').onclick=()=>openPanel('chart');
  let panelType='';
  dialog.addEventListener('cancel',event=>{if(panelType==='seal')event.preventDefault();});
  const travelTo=mode=>window.harbourTravel(mode);
  let stage=story?readStage():0, charge=0, lastWind=0, lastHeld=false, calling=false, panelOpen=false, toastTimer, active=false, holdingPad=null, markerFrame=0;
  const forward=new Vector3(),to=new Vector3(),screen=new Vector3(),touch={x:0,y:0};
  const reticle=$('aim'), veil=$('travel-veil'), coarse=matchMedia('(pointer:coarse)');
  let travelTimer=null;
  const waypoint=()=>harbour.stations[Math.min(stage,2)].point;
  const validAim=()=>{camera.getWorldDirection(forward);to.copy(waypoint()).sub(camera.position);const distance=to.length();return distance<=16&&forward.dot(to.normalize())>Math.cos(Math.min(.32,.11+1.1/Math.max(2,distance)));};
  function message(text){toast.textContent=text;toast.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove('show'),2800);}
  function refresh(){
    const s=STATIONS[stage];charge=lastWind=0;lastHeld=false;fill.style.width='0%';
    $('counter').textContent=story?Math.min(stage,3)+' / 3':SLOT_NAMES.length+' 道法术';
    $('task-title').textContent=story?(s?s.title:stage===3?'召回最后一班渡船':'渡船已归港'):'自由试法';
    $('task-body').textContent=story?(s?s.instruction:stage===3?'抵达听风石岬，用引渡术召船入港。':'渡船愿载你出航，去外湾的三个新地点。也可以留下自由试法。'):'试试用霜流冻住水面，再用焰火融冰。点纹章切换法术。';
    $('task-label').textContent=story?(s?s.name:'雾湾航线'):'草甸沙盒';
    hud.style.setProperty('--station',s&&story?s.colour:'#f7ca80');
    reticle.classList.remove('ready','focused');
    hud.dataset.wind=String(story&&stage===2);$('meter').hidden=!story||stage>=3;
    $('outer-btn').hidden=!story||stage!==4;
    $('way-btn').hidden=!story||stage>=4;$('summon').hidden=!story||stage!==3;
    $('lamps').innerHTML=story?STATIONS.map((obj,i)=>'<i class="'+(i<stage?'lit':'')+'" title="'+obj.name+'"></i>').join(''):'';
    if(!story||stage>=4){marker.hidden=true;lead.textContent='';}
    document.body.dataset.stage=String(stage);
  }
  function cancelTravel(){
    if(travelTimer!==null)clearTimeout(travelTimer);
    travelTimer=null;
    veil.classList.remove('closed');
  }
  function focusLight({instant=false,onArrival}={}){
    if(!active||panelOpen||travelTimer!==null||calling||(!controller&&(!story||stage>=4)))return;
    function arrive(){
      cancelTravel();
      if(panelOpen)return;
      if(controller){controller.focus();return;}
      const s=STATIONS[Math.min(stage,2)],x=s.x+(stage===3?4:0),z=s.z+(stage===3?5:7);
      const p=stage===3?new Vector3(20,world.water+1.1,6):waypoint();
      walker.place(x,z,Math.atan2(p.x-x,p.z-z));
      walker.pitch=Math.atan2(walker.feet.y+1.66-p.y,Math.hypot(p.x-x,p.z-z));
      walker.look(camera);camera.updateMatrixWorld();
      if(!instant)message(stage===3?'已抵达听风石岬，可施放引渡术。':'已抵达'+s.name+'，法杖已朝向灯座。');
      onArrival?.();
    }
    if(instant||stars){arrive();return;}
    // Change location only while the world is completely obscured.
    const fade=walker.steady?350:battle?195:255;
    veil.style.transitionDuration=fade+'ms';
    veil.classList.add('closed');
    travelTimer=setTimeout(arrive,fade+24);
  }
  function advance(){
    harbour.repair(stage);message(successText[stage]);stage++;saveStage(stage);refresh();
  }
  function weave(){if(!active||panelOpen)return;if(school){school.bridge();return;}harbour.bridge.cast(walker);message('潮桥已经织成，沿桥前行。桥面会在十六秒后消散。');}
  function summon(){
    if(!active||panelOpen)return;
    if(school){school.summon();return;}
    if(!story||stage!==3||calling)return;
    const p=waypoint();if(Math.hypot(walker.feet.x-p.x,walker.feet.z-p.z)>16){message('先走近听风石岬，或按 Q 循灯。');return;}
    focusLight({onArrival(){
      calling=true;harbour.burst(p);$('summon').disabled=true;
      lead.textContent='渡船正沿灯光进港';message('渡船听见了，朝水面看。');
    }});
  }
  function closePanel(){if(!dialog.open)return;dialog.close();panelOpen=false;input.keys.clear();pause(false);}
  function stampEnd(){
    stage=4;saveStage(stage);refresh();openPanel('end');
  }
  function openPanel(which='pause'){
    if(!active||panelOpen)return;
    panelType=which;dialog.dataset.panel=which;cancelTravel();panelOpen=true;lastHeld=false;lastWind=0;controller?.suspend?.();spells.release();input.keys.clear();touch.x=touch.y=0;pause(true);document.exitPointerLock?.();
    const wrap=$('panel-content');wrap.replaceChildren();
    const heading=document.createElement('h2');heading.id='panel-heading';heading.textContent=which==='end'?'灯火接住了归船':which==='reset'?(school?'重练本课？':'重新开始？'):'守灯手记';wrap.append(heading);
    if(which==='chart'||which==='seal'){
      heading.textContent=which==='chart'?'雾湾航图':'潮歇 · 选择灯印';
      if(which==='chart')showSeaChart(wrap,{world,walker,stars,outer,stage,close:closePanel});
      else battle.choose(wrap,closePanel);
      dialog.showModal();dialog.scrollTop=0;
      return;
    }
    const p=document.createElement('p');wrap.append(p);
    if(which==='end'){
      p.textContent='渡船靠上了码头，三座航灯都已点亮。现在可以出航外湾，巡访三处新地点，随时从手记回到雾湾。';
    } else if(which==='reset'){
      p.textContent=stars?'重新点亮五颗星，当前拾星记录会被清除。':
        battle?.training?'恢复训练靶，已掌握的招式会保留。':
        story?'主线将回到风暴后的第一夜，三座灯需要重新修复。':
        school?'回到本课起点，已经学过的课仍可选。':outer?'清除这次外湾巡航进度，重新从外湾启航。主线航灯进度保留。':
        battle?'从第一波夜雾重新开始守灯夜战。主线航灯进度保留。':
        trial?'本轮雾潮试炼将从头开始。':'还原草地、航标和法术效果。';
    } else {
      p.textContent=stars?'按 G 选星位，Q 望向星盘。距离十二步内对准晶石，按提示依次施法。按 B 铺桥跨过水面。':
        battle?.training?'在静止的雾灵身上练习连招。先用水涌，接着按提示切换法术。可以在左上角自由选招。':
        school?'在课程栏选课，跟随提示练习。想再试一次，可按「重练」。学堂使用独立练习场，随时可以回主线。':
        outer?'打开任务卡中的航图查看三个地点。点击寻路键或按 Q 前往，跟随当地的线索施法。可以随时回到已点亮的雾湾。':
        battle?'Q 回灯位。前两波结束各选一道灯印。潮王蓄力时用冰牢或水雷打断，守住三波。':
        trial?'按 Q 寻核，依照左上方的顺序施放两道元素法术。第一道破开外壳后，在八秒内完成第二道。按住左键、E 或触屏施法键出招。':
        story?'WASD 移动，空格跳跃，Shift 疾行。鼠标转向，左键或 E 施法。Q 循灯，B 架桥，F 引渡。触屏可拖动视野和左侧圆盘。':
        'WASD 移动，空格跳跃，Shift 疾行。1–9、X、C、V 或下方纹章换法，按住左键、E 或触屏施法键出招。B 在面前织出一道潮桥。';
    }
    if(which==='pause'){
      if(battle)wrap.append(createComboGuide());
      appendLookSetting(wrap);appendComfortSetting(wrap);appendFpsSetting(wrap);
    }
    const actions=document.createElement('div');actions.className='panel-actions';wrap.append(actions);
    function button(label,fn,primary=false){let b=document.createElement('button');b.textContent=label;b.className=primary?'primary':'quiet';b.onclick=fn;actions.append(b);}
    if(which==='reset'){
      button(school?'重练本课':'重新开始',()=>{
        closePanel();resetMeadow();calling=false;$('summon').disabled=false;
        if(school){school.retry();return;}
        if(outer||battle||stars){controller.reset();return;}
        if(trial){trial.start();return;}
        stage=0;if(story)saveStage(0);
        harbour.init(0);walker.place(world.start.x,world.start.z,world.start.yaw);
        spells.select(story?1:0);refresh();message('新的值夜开始了。');
      },true);
      button('保留进度',closePanel);
    } else {
      if(which==='end')button('出航外湾',()=>travelTo('outer'),true);
      button(which==='end'?'留在雾湾':'继续游戏',closePanel,which!=='end');
      if(which==='pause')button('保存风景照',()=>{
        try{
          const picture=document.createElement('a');
          picture.download='雾湾守灯人-'+Date.now()+'.png';
          picture.href=capture();
          if(!picture.href.startsWith('data:image/png'))throw new Error('Empty canvas');
          picture.click();
        }catch{
          p.textContent='风景照未能导出，请检查浏览器的下载权限或重试。';
        }
      });
      if(story&&stage===4&&which!=='end')button('出航外湾',()=>travelTo('outer'));
      if(battle?.training)button('进入夜战',()=>travelTo('battle'));
      if(school)button('连招研习',()=>travelTo('drill'));
      if(school||outer)button('回到雾湾主线',()=>travelTo('story'));
      button(school?'重练本课':'重开本局',()=>{dialog.close();panelOpen=false;openPanel('reset');});
      button('返回封面',()=>location.reload());
    }
    dialog.showModal();actions.querySelector('button').focus();
  }
  dialog.addEventListener('close',()=>{if(dialog.open)return;panelOpen=false;input.keys.clear();pause(false);});
  function update(dt){
    if(!active||panelOpen)return;
    const current=STATIONS[stage],aiming=story&&stage<3&&validAim(),cast=spells.cast;
    if(story){reticle.classList.toggle('focused',!!aiming);reticle.classList.toggle('ready',!!aiming&&stage===2&&cast.holding&&cast.key==='wind'&&cast.charge>=.43&&cast.charge<=.88);}
    if(story&&current){
      if(stage===2){
        const held=cast.key==='wind'&&cast.holding;
        if(lastHeld&&!held&&aiming&&spells.selected===2){
          if(lastWind>=.43&&lastWind<=.88){advance();}
          else message(lastWind<.43?'风太轻。让刻度进入金色区域再松手。':'风太急。下一次稍早松手。');
        }
        if(stage===2){charge=held?cast.charge:0;lastWind=charge;lastHeld=held;}
      } else {
        if(aiming&&(cast.pour===current.key||(stage===0&&cast.pour==='water')))charge=Math.min(1,charge+dt/current.seconds);
        else charge=Math.max(0,charge-dt*.24);
        if(charge>=1)advance();
      }
      fill.style.width=(charge*100)+'%';
    }
    if(!school&&harbour.update(dt,charge,calling)&&calling){calling=false;stampEnd();}
    if(story&&stage<4&&!calling){
      const p=waypoint(),dist=Math.round(Math.hypot(walker.feet.x-p.x,walker.feet.z-p.z));screen.copy(p);screen.y+=2.1;screen.project(camera);
      marker.hidden=screen.z<0||screen.z>1||Math.abs(screen.x)>.94||Math.abs(screen.y)>.89;
      if(!marker.hidden){marker.style.left=((screen.x+1)*50)+'%';marker.style.top=((1-screen.y)*50)+'%';}
      if(++markerFrame%5===0||markerFrame===1){
        marker.textContent=STATIONS[Math.min(stage,2)].name+' · '+dist+' 步';
        const s=STATIONS[stage];
        lead.textContent=s?(dist>16?(coarse.matches?'前往光标，或轻触「循灯」':'前往光标，或按 Q 循灯'):!aiming?(coarse.matches?'将准星对准灯座，或轻触「循灯」':'将准星对准灯座，或按 Q 校准'):spells.selected!==s.spell&&!(stage===0&&spells.selected===9)?'切换 '+orbs[s.spell].querySelector('i').textContent+' · '+SLOT_NAMES[s.spell]:s.cue):'按 F 或点「引渡」召船';
      }
    }
    if(calling)marker.hidden=true;
    controller?.update(dt);
    if(battle?.choosing)openPanel('seal');
  }
  function fireDown(){if(active&&!panelOpen){spells.press();sound?.wake();}}
  const fireUp=()=>spells.release();
  const castButton=$('cast-btn');castButton.addEventListener('pointerdown',e=>{e.preventDefault();castButton.setPointerCapture(e.pointerId);fireDown();});
  for(const key of ['pointerup','pointercancel','lostpointercapture'])castButton.addEventListener(key,fireUp);
  const orbs=[...document.querySelectorAll('#spells .spell')];
  orbs.forEach((button,i)=>{button.onclick=()=>spells.select(i);});
  $('outer-btn').onclick=()=>travelTo('outer');
  $('bridge-btn').onclick=weave;$('way-btn').onclick=focusLight;$('summon').onclick=summon;$('pause-btn').onclick=()=>openPanel();
  const joystick=$('joystick');
  function moveStick(e){const r=joystick.getBoundingClientRect();let x=(e.clientX-r.left-r.width/2)/(r.width*.42),y=(r.top+r.height/2-e.clientY)/(r.height*.42);const d=Math.max(1,Math.hypot(x,y));touch.x=x/d;touch.y=y/d;joystick.style.setProperty('--x',(touch.x*20)+'px');joystick.style.setProperty('--y',(-touch.y*20)+'px');}
  joystick.onpointerdown=e=>{e.preventDefault();holdingPad=e.pointerId;joystick.setPointerCapture(e.pointerId);moveStick(e);};joystick.onpointermove=e=>{if(e.pointerId===holdingPad)moveStick(e);};
  joystick.onlostpointercapture=()=>{holdingPad=null;touch.x=touch.y=0;joystick.style.setProperty('--x','0px');joystick.style.setProperty('--y','0px');};
  let finger=null;
  canvas.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'){finger={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);}else if(e.button===0){fireDown();}});
  canvas.addEventListener('pointermove',e=>{if(finger?.id===e.pointerId){input.mouse.x+=(e.clientX-finger.x)*1.6;input.mouse.y+=(e.clientY-finger.y)*1.6;finger.x=e.clientX;finger.y=e.clientY;}});
  canvas.addEventListener('lostpointercapture',()=>{finger=null;});
  addEventListener('pointerup',e=>{if(e.pointerType==='mouse'&&e.button===0)fireUp();});
  addEventListener('keydown',e=>{
    if(!active||e.repeat||e.metaKey||e.ctrlKey||e.altKey)return;
    if(panelOpen){
      if(panelType!=='seal'&&(e.code==='KeyP'||panelType==='chart'&&e.code==='KeyG'))closePanel();
      return;
    }
    if(e.code==='KeyG'&&canChart){openPanel('chart');return;}
    switch(e.code){case 'KeyP':openPanel();break;case 'KeyE':fireDown();break;case 'KeyQ':focusLight();break;case 'KeyF':summon();break;case 'KeyB':weave();break;case 'KeyR':openPanel('reset');break;}
  });
  addEventListener('keyup',e=>{if(e.code==='KeyE')fireUp();});
  addEventListener('blur',()=>{if(active&&!panelOpen){fireUp();openPanel();}});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&active&&!panelOpen)openPanel();});
  let wasLocked=false;document.addEventListener('pointerlockchange',()=>{let locked=document.pointerLockElement===canvas;if(wasLocked&&!locked&&!panelOpen)openPanel();wasLocked=locked;});
  function intersect(hit,direction) {
    if(!story||stage>=3) return false;
    to.copy(waypoint()).sub(camera.position);
    const along=to.dot(direction), radius=1.35, side=to.lengthSq()-along*along;
    if(along<=0||side>radius*radius) return false;
    const distance=Math.max(.1,along-Math.sqrt(radius*radius-side));
    if(distance>16||distance>=hit.dist) return false;
    hit.dist=distance;hit.point.copy(camera.position).addScaledVector(direction,distance);
    hit.none=hit.ground=hit.water=false;hit.tree=null;return true;
  }
  return {intersect,start(){active=true;if(!controller)harbour.init(stage);refresh();spells.select(story?(STATIONS[stage]?.spell??0):0);if(story&&stage<4)focusLight({instant:true});if(story&&stage===4)message('渡船已经停靠，可以出航外湾。');controller?.start();
      if(battle&&!battle.training)message(coarse.matches?'点右上角「手记」可查看元素连招。':'按 P 打开手记，可查看元素连招。');
    },
    update,amendInput(inp,dt){if(touch.x||touch.y)inp.move={x:touch.x,y:touch.y};
      inp.look.x+=((input.keys.has('KeyL')?1:0)-(input.keys.has('KeyJ')?1:0))*dt*1.8;
      inp.look.y+=((input.keys.has('KeyK')?1:0)-(input.keys.has('KeyI')?1:0))*dt*1.5;
      stars?.steer(inp,dt);}};
}
