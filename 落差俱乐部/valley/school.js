// Lessons observe the same fixed-step rider as free riding. Only the wall clock
// slows while the player learns a chord, never the applied forces.
(() => {
  'use strict';
  const lessons=[
    {gear:'ski',name:'双板 · Indy 抓板',target:1,detail:'收膝，后手抓住脚边的板刃，落地前松手。'},
    {gear:'snowboard',name:'单板 · Melon 抓板',target:14,detail:'前手够向脚跟一侧的板刃，双脚随板一起抬起。'},
    {gear:'bike',name:'山地车 · Whip 甩尾',target:6,detail:'腾空甩出后轮，松手让车身回正。'},
    {gear:'skate',name:'滑板 · Kickflip 翻板',target:10,detail:'蹬地提速，跳起后让板翻满一圈，再踩回板面。'},
    {gear:'wingsuit',name:'翼装 · 拉起避险',detail:'从冰针峰出发，等待空速上升，再抬头减缓下降。'}
  ];
  const storageKey='sueshin.valley.lessons.v1';
  function create(terrain){
    let active=null,feedback=null,air=false,attempted=false,charged=false,elapsed=0,flareTime=0,fast=false;
    const completed=new Set();
    function load(){
      try{
        const saved=JSON.parse(localStorage.getItem(storageKey));
        if(Array.isArray(saved))for(const lesson of lessons)if(saved.includes(lesson.gear))completed.add(lesson.gear);
      }catch{}
    }
    load();
    const starts={ski:terrain.peaks[0],snowboard:{x:0,z:879,heading:0},bike:terrain.park.forestSpawn,
      skate:{x:14.5,z:-724,heading:0},wingsuit:terrain.peaks[1]};
    function stop(){
      active=feedback=null;
      air=attempted=charged=fast=false;elapsed=flareTime=0;
    }
    function begin(gear){
      stop();active=lessons.find(lesson=>lesson.gear===gear);
      return {...starts[gear],gear,lesson:gear};
    }
    function finish(pass,reason){
      feedback={pass,reason};
      if(pass){
        load();completed.add(active.gear);
        try{localStorage.setItem(storageKey,JSON.stringify([...completed]))}catch{}
      }
    }
    function observe(s,input,dt){
      if(!active||feedback)return;
      elapsed+=dt;
      if(s.gear!==active.gear){
        if(active.gear==='wingsuit'&&s.lastLanding==='crash')finish(false,'接近地面前就要拉起，给转向留出高度。');
        else stop();
        return;
      }
      if(active.gear==='wingsuit'){
        if(s.speed>=22)fast=true;
        if(fast&&input.fore<-.35)flareTime+=dt;
        if(flareTime>.32&&s.pitch>-.48&&s.clearance>1.5)finish(true,'机翼抬起，下降速度减缓。可以沿山谷继续飞行。');
      }else{
        if(s.charge>.60)charged=true;
        if(!s.grounded&&!s.grinding){
          air=true;
          if(input.grab)attempted=true;
        }else if(air){
          const success=s.lastLanding==='clean'&&s.trickKind==='air'&&
            s.trickName.includes(ValleyTricks.names[active.target]);
          if(success)finish(true,s.trickName+'  ·  稳稳落地');
          else if(!charged)finish(false,'蓄力再久一点，等提示松开后再起跳。');
          else if(!attempted)finish(false,'起跳后再按花式键，抓住空中的慢动作时间。');
          else if(s.lastLanding!=='clean')finish(false,'提前松开动作键和方向，留出时间收稳落地。');
          else finish(false,'这次没有完成目标动作。看准腾空提示，再按对应组合。');
        }
      }
      if(!feedback&&elapsed>=30)finish(false,'重新出发，跟着提示再试一次。');
    }
    function hint(s,input,touch){
      if(!active||feedback)return '';
      if(active.gear==='wingsuit'){
        if(!fast)return '先平稳滑翔，等空速升到 80 km/h';
        return touch?'左摇杆向下拉，抬起机翼':'按住 S 拉起，减缓下降';
      }
      if(s.grounded){
        if(s.speed<3&&!s.charge)return touch?'左摇杆向上推，加速出发':'按住 W 加速出发';
        if(!s.charge)return touch?'松开摇杆，按住「蓄力」':'松开 W，按住空格蓄力';
        if(s.charge<.92)return '继续按住，蓄满再跳';
        return touch?'松开「蓄力」起跳':'松开空格起跳';
      }
      if(s._style.bank===active.target)return '松开动作和方向，准备落地';
      if(active.gear==='snowboard')return touch?'按住「花式」同时向左推摇杆':'同时按住 X + A，前手抓脚跟刃';
      if(active.gear==='skate'&&s.trickId===active.target)return '板在翻转，等砂纸面朝上再落地';
      if(active.gear==='skate')return touch?'轻点「花式」，等板翻满一圈':'轻按 X，让板翻满一圈';
      if(active.gear==='bike')return touch?'按住「花式」甩出后轮':'按住 X，后轮向外甩';
      return touch?'按住「花式」，后手抓板':'只按住 X，后手抓住板刃';
    }
    return {begin,stop,observe,hint,completed,
      get active(){return active},get feedback(){return feedback},
      get next(){return lessons[lessons.indexOf(active)+1]},
      get rate(){
        if(!active||feedback)return 1;
        if(active.gear==='wingsuit')return fast?.55:1;
        return air?(active.gear==='bike'?.22:.34):1;
      }};
  }
  globalThis.ValleySchool={create,lessons};
})();
