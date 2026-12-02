import {Vector3} from 'three';
import {STATIONS,SLOT_NAMES,readStage,saveStage} from './voyage-data.js';
const $=id=>document.getElementById(id);
const successText=['余火熄灭，渡口亮起了第一盏灯。','新藤合拢，灯芯重新升起。','风铃响了，三座航标已经连成航线。'];
export function bindVoyage({harbour,spells,walker,camera,world,input,sound,canvas,resetMeadow,mode,pause}) {
  const story=mode==='story', dialog=$('panel'), hud=$('task'), lead=$('lead'), marker=$('marker'), fill=$('meter-fill'), toast=$('toast');
  let stage=story?readStage():0, charge=0, lastWind=0, lastHeld=false, calling=false, panelOpen=false, toastTimer, active=false, holdingPad=null, markerFrame=0;
  const forward=new Vector3(),to=new Vector3(),screen=new Vector3(),touch={x:0,y:0};
  const waypoint=()=>harbour.stations[Math.min(stage,2)].point;
  const validAim=()=>{camera.getWorldDirection(forward);to.copy(waypoint()).sub(camera.position);const distance=to.length();return distance<=16&&forward.dot(to.normalize())>Math.cos(Math.min(.32,.11+1.1/Math.max(2,distance)));};
  function message(text){toast.textContent=text;toast.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove('show'),2800);}
  function refresh(){
    const s=STATIONS[stage];charge=lastWind=0;lastHeld=false;fill.style.width='0%';
    $('counter').textContent=story?Math.min(stage,3)+' / 3':'九种法术';
    $('task-title').textContent=story?(s?s.title:stage===3?'召回最后一班渡船':'渡船已归港'):'自由试法';
    $('task-body').textContent=story?(s?s.instruction:stage===3?'抵达听风石岬，用引渡术召船入港。':'你可以继续游历，九种法术都能自由使用。'):'数字键或下方纹章切换法术，试试让草地结霜，再用焰火将它点燃。';
    $('task-label').textContent=story?'守灯手记':'草甸沙盒';
    hud.dataset.wind=String(story&&stage===2);$('meter').hidden=!story||stage>=3;
    $('way-btn').hidden=!story||stage>=4;$('summon').hidden=!story||stage!==3;
    $('lamps').innerHTML=story?STATIONS.map((obj,i)=>'<i class="'+(i<stage?'lit':'')+'" title="'+obj.name+'"></i>').join(''):'';
    if(!story||stage>=4){marker.hidden=true;lead.textContent='';}
    document.body.dataset.stage=String(stage);
  }
  function focusLight(){
    if(!story||stage>=4||calling)return;
    const s=STATIONS[Math.min(stage,2)], x=s.x+(stage===3?4:0),z=s.z+(stage===3?5:7);
    const p=stage===3?new Vector3(20,world.water+1.1,6):waypoint();
    walker.place(x,z,Math.atan2(p.x-x,p.z-z));walker.pitch=Math.atan2(walker.feet.y+1.66-p.y,Math.hypot(p.x-x,p.z-z));walker.look(camera);camera.updateMatrixWorld();
    message(stage===3?'已抵达听风石岬，可施放引渡术。':'已抵达'+s.name+'，法杖已朝向灯座。');
  }
  function advance(){
    harbour.repair(stage);message(successText[stage]);stage++;saveStage(stage);refresh();
  }
  function weave(){if(!active||panelOpen)return;harbour.bridge.cast(walker);message('潮桥已经织成，沿桥前行。桥面会在十六秒后消散。');}
  function summon(){
    if(!story||stage!==3||calling)return;
    const p=waypoint();if(Math.hypot(walker.feet.x-p.x,walker.feet.z-p.z)>16){message('先走近听风石岬，或按 Q 循灯。');return;}
    focusLight();calling=true;harbour.burst(p);$('summon').disabled=true;lead.textContent='渡船正沿灯光进港';message('渡船听见了，朝水面看。');
  }
  function closePanel(){if(!dialog.open)return;dialog.close();panelOpen=false;input.keys.clear();pause(false);}
  function stampEnd(){
    stage=4;saveStage(stage);refresh();openPanel('end');
  }
  function openPanel(which='pause'){
    if(!active||panelOpen)return;
    panelOpen=true;spells.release();input.keys.clear();touch.x=touch.y=0;pause(true);document.exitPointerLock?.();
    const wrap=$('panel-content');wrap.replaceChildren();
    const heading=document.createElement('h2');heading.textContent=which==='end'?'灯火接住了归船':which==='reset'?'重新开始？':'守灯手记';wrap.append(heading);
    const p=document.createElement('p');wrap.append(p);
    p.textContent=which==='end'?'船靠上了渡口。三座灯旁都有了值夜人，今晚的雾湾有人等到了家人。':which==='reset'?(story?'将清除本次航标进度，三座灯会回到风暴后的状态。':'还原草地、航标和法术效果。'):'WASD 移动，空格跳跃，Shift 疾行。鼠标转向，左键或 E 施法，1–9 换法术。Q 循灯移步，B 凝潮成桥，F 召船，P 打开手记。触屏可拖动视野和左侧圆盘。';
    const actions=document.createElement('div');actions.className='panel-actions';wrap.append(actions);
    function button(label,fn,primary=false){let b=document.createElement('button');b.textContent=label;b.className=primary?'primary':'quiet';b.onclick=fn;actions.append(b);}
    if(which==='reset'){button('重新开始',()=>{closePanel();resetMeadow();if(story)saveStage(0);stage=0;calling=false;$('summon').disabled=false;harbour.init(0);walker.place(world.start.x,world.start.z,world.start.yaw);spells.select(story?1:0);refresh();message('新的值夜开始了。');},true);button('保留进度',closePanel);}
    else{button(which==='end'?'留下自由试法':'继续游戏',closePanel,true);button('重开本局',()=>{dialog.close();panelOpen=false;openPanel('reset');});button('返回封面',()=>location.reload());}
    dialog.showModal();actions.querySelector('button').focus();
  }
  dialog.addEventListener('close',()=>{if(dialog.open)return;panelOpen=false;input.keys.clear();pause(false);});
  function update(dt){
    if(!active||panelOpen)return;
    const current=STATIONS[stage],aiming=story&&stage<3&&validAim(),cast=spells.cast;
    if(story&&current){
      if(stage===2){
        const held=cast.key==='wind'&&cast.holding;
        if(lastHeld&&!held&&aiming&&spells.selected===2){
          if(lastWind>=.43&&lastWind<=.88){advance();}
          else message(lastWind<.43?'风太轻。让刻度进入金色区域再松手。':'风太急。下一次稍早松手。');
        }
        if(stage===2){charge=held?cast.charge:0;lastWind=charge;lastHeld=held;}
      } else {
        if(aiming&&cast.pour===current.key)charge=Math.min(1,charge+dt/current.seconds);
        else charge=Math.max(0,charge-dt*.24);
        if(charge>=1)advance();
      }
      fill.style.width=(charge*100)+'%';
    }
    if(harbour.update(dt,charge,calling)&&calling){calling=false;stampEnd();}
    if(story&&stage<4&&!calling){
      const p=waypoint(),dist=Math.round(Math.hypot(walker.feet.x-p.x,walker.feet.z-p.z));screen.copy(p);screen.y+=2.1;screen.project(camera);
      marker.hidden=screen.z<0||screen.z>1||Math.abs(screen.x)>.94||Math.abs(screen.y)>.89;
      if(!marker.hidden){marker.style.left=((screen.x+1)*50)+'%';marker.style.top=((1-screen.y)*50)+'%';}
      if(++markerFrame%5===0||markerFrame===1){
        marker.textContent=STATIONS[Math.min(stage,2)].name+' · '+dist+' 步';
        const s=STATIONS[stage];
        lead.textContent=s?(dist>16?'跟随光标前往灯台，或按 Q 循灯':!aiming?'将准星对准灯座，或按 Q 校准':spells.selected!==s.spell?'切换 '+(s.spell+1)+' · '+SLOT_NAMES[s.spell]:s.cue):'按 F 或点「引渡」召船';
      }
    }
    if(calling)marker.hidden=true;
  }
  function fireDown(){if(active&&!panelOpen){spells.press();sound?.wake();}}
  const fireUp=()=>spells.release();
  const castButton=$('cast-btn');castButton.addEventListener('pointerdown',e=>{e.preventDefault();castButton.setPointerCapture(e.pointerId);fireDown();});
  for(const key of ['pointerup','pointercancel','lostpointercapture'])castButton.addEventListener(key,fireUp);
  const orbs=[...document.querySelectorAll('#spells .spell')];orbs.forEach((b,i)=>{b.setAttribute('role','button');b.tabIndex=0;b.setAttribute('aria-label',(i+1)+' '+SLOT_NAMES[i]);b.title=(i+1)+' · '+SLOT_NAMES[i];b.onclick=()=>spells.select(i);b.onkeydown=e=>{if(e.key==='Enter'){spells.select(i);e.preventDefault();}};});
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
    if(panelOpen){if(e.code==='KeyP')closePanel();return;}
    switch(e.code){case 'KeyP':openPanel();break;case 'KeyE':fireDown();break;case 'KeyQ':focusLight();break;case 'KeyF':summon();break;case 'KeyB':weave();break;case 'KeyR':openPanel('reset');break;}
  });
  addEventListener('keyup',e=>{if(e.code==='KeyE')fireUp();});
  addEventListener('blur',()=>{if(active&&!panelOpen){fireUp();openPanel();}});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&active&&!panelOpen)openPanel();});
  let wasLocked=false;document.addEventListener('pointerlockchange',()=>{let locked=document.pointerLockElement===canvas;if(wasLocked&&!locked&&!panelOpen)openPanel();wasLocked=locked;});
  return {start(){active=true;harbour.init(stage);refresh();spells.select(story?(STATIONS[stage]?.spell??0):0);if(story&&stage<4)focusLight();if(story&&stage===4)message('归船已经停靠，雾湾向你开放。');},
    update,amendInput(inp,dt){if(touch.x||touch.y)inp.move={x:touch.x,y:touch.y};
      inp.look.x+=((input.keys.has('KeyL')?1:0)-(input.keys.has('KeyJ')?1:0))*dt*1.8;
      inp.look.y+=((input.keys.has('KeyK')?1:0)-(input.keys.has('KeyI')?1:0))*dt*1.5;}};
}
