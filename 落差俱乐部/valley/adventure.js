// Situated sports use the same valley and renderer, with a local starting point per activity.
(() => {
  'use strict';
  const locations={horse:ValleyRanch,surf:ValleySurf,climb:ValleyCrag},ids=Object.keys(locations);
  const tours={
    horse:{name:'林间骑马',place:'西麓牧场',label:'六道越障',keys:'按住 W 策马，A / D 控方向，S 收缰，X 冲刺。长按空格，距栏 6–9 米松开起跳。'},
    surf:{name:'高山冲浪',place:'东麓冰湖',label:'260 米站板',keys:'按住 W 划水追浪，起身后 A / D 转向，配合 X 斜切。空格蓄力松开腾跃，S 减速。'},
    climb:{name:'岩壁攀登',place:'云隙岩壁',label:'垂直 21.6 米',keys:'W 上攀，S 下撤，A / D 切入橙线加分，空格飞跃。松手或按 Shift 休息，脱手由保护绳接住。'}
  };
  function create(actions){
    const byId=id=>document.getElementById(id),dialog=byId('adventure-book'),hud=byId('field-hud');
    const [title,hint,meter]=hud.children;
    const key='sueshin.valley.field.v1';
    const best={},labels={};
    function read(){
      try{
        const scores=JSON.parse(localStorage.getItem(key));
        for(const id of ids)if(Number.isFinite(scores?.[id]))best[id]=Math.max(scores[id],best[id]||0);
      }catch{}
    }
    const mobile={
      horse:'上推摇杆策马，左右转向，下拉收缰。按冲刺提速，按住跃障，看距离提示松手。',
      surf:'上推摇杆划水迎浪。站稳后左右转向，按斜切回转，按住蓄力再松开腾跃。',
      climb:'上推攀爬，下拉回撤，左右换线。点飞跃可跨级。松开摇杆或按休息恢复体力。'
    };
    const touch=matchMedia('(any-pointer:coarse)');
    if(touch.matches)dialog.querySelector('footer').textContent='前往场地会重新出发。轻触暂停可重试、切换项目或回山顶。';
    ids.forEach((id,i)=>{
      const item=tours[id],b=document.createElement('button');
      b.type='button';b.dataset.trip=id;
      b.innerHTML='<span class="field-cover"><i>0'+(i+6)+'</i></span><small>'+item.place+'　/　'+item.label+'</small><strong>'+item.name+' ↗</strong><span>'+(touch.matches?mobile[id]:item.keys)+'</span><em></em>';
      const still=byId('trip-stills').content.children[i];
      b.querySelector('.field-cover').prepend(still.cloneNode(true));
      b.onclick=()=>{dialog.close();actions.start(id)};
      labels[id]=b.querySelector('em');byId('field-trips').append(b);
    });
    function open(){
      if(!actions.ready()||dialog.open)return;
      actions.pause();read();
      for(const id of ids)labels[id].textContent=best[id]?'个人最佳　'+best[id]+' 分':'前往场地 ↗';
      dialog.showModal();
    }
    function close(){dialog.close();actions.resume()}
    dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
    dialog.onkeydown=e=>{
      if(e.code==='KeyH'){e.preventDefault();e.stopPropagation();close()}
      if(/^Digit[6-8]$/.test(e.code)){
        e.preventDefault();e.stopPropagation();byId('field-trips').children[Number(e.code.slice(-1))-6].click();
      }
    };
    byId('field-close').onclick=close;byId('open-adventure').onclick=open;
    let finished=false,personal=false;
    function reset(){finished=personal=false;hud.hidden=true}
    function update(s){
      const a=s.activity;
      if(!a){if(!hud.hidden)reset();return}
      if(a.done&&!finished){
        finished=true;actions.chime();read();
        personal=a.points>(best[s.gear]||0);
        if(personal){best[s.gear]=a.points;try{localStorage.setItem(key,JSON.stringify(best))}catch{}}
      }
      if(hud.hidden)hud.hidden=false;
      let line=finished?((personal?'个人最佳':'完成')+' · '+a.points+' 分　'+(touch.matches?'暂停可重试':'R 重试 · M 山图')):a.hint;
      if(finished&&s.gear==='horse')line='净越 '+s.jumpsCleared+' / 6 · 罚时 '+(3*s.jumpsHit+6*s.ranch.miss)+' 秒 · '+line;
      if(touch.matches&&!finished)line=line.replaceAll('X 冲刺','点冲刺').replaceAll('W 加速','上推加速').replaceAll('按住 W','上推摇杆').replaceAll('X + A / D','按斜切并左右推杆').replaceAll('A / D','左右推杆').replaceAll('Shift','休息').replaceAll('W','上推').replaceAll('X',s.gear==='horse'?'冲刺':'斜切').replaceAll('空格',s.gear==='climb'?'飞跃':s.gear==='horse'?'跃障':'蓄力').replaceAll('蓄力蓄力','蓄力');
      if(touch.matches&&!finished&&s.gear==='climb')line=s.ascent.grip<24?'松开摇杆或按住休息恢复体力':'上推攀岩 · 左右换线 · 橙线加分 · 点飞跃跨级';
      if(title.textContent!==a.title)title.textContent=a.title;
      if(hint.textContent!==line)hint.textContent=line;
      meter.style.transform='scaleX('+a.progress.toFixed(3)+')';
    }
    return {open,update,reset,get browsing(){return dialog.open}};
  }
  globalThis.ValleyAdventure={locations,ids,tours,create};
})();
