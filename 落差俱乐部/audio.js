/* All sounds are synthesised locally. The continuous mix and event tails have separate buses. */
(() => {
  'use strict';
  let ctx, master, beds, noise, enabled=true, rolling=false, blurred=false, lastState=null;
  let lastSeam=null, lastSport=null, seamOffset=0, lastBeat=-1;
  const voices={};
  const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
  const volume=.49;

  function sample(seconds, generator) {
    const buffer=ctx.createBuffer(1,Math.floor(ctx.sampleRate*seconds),ctx.sampleRate);
    const data=buffer.getChannelData(0);
    for(let i=0;i<data.length;i++)data[i]=generator(i/ctx.sampleRate);
    return buffer;
  }
  function materials() {
    let seed=170891;
    const random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296};
    const white=()=>2*random()-1;
    let smooth=0;
    const air=sample(3,t=>{
      smooth=.965*smooth+.035*white();
      return smooth*4*(.79+.15*Math.sin(2*Math.PI*t/3));
    });
    const grain=sample(2,white);
    const gritDecay=Math.exp(-120/ctx.sampleRate);
    let gravelPulse=0, previous=0;
    const gravel=sample(2,t=>{
      if(random()<64/ctx.sampleRate)gravelPulse=.32+.68*random();
      gravelPulse*=gritDecay;
      previous=.72*previous+.28*white();
      return (previous+gravelPulse*white())*(.86+.14*Math.sin(2*Math.PI*t));
    });
    const ratchet=sample(1,t=>{
      const tooth=t*24, a=tooth-Math.floor(tooth);
      const decay=Math.exp(-a*21);
      return decay*(.59*Math.sin(a*56)+.25*white())*(Math.floor(tooth)%3===0?1:.7);
    });
    const wheels=sample(2,t=>{
      const phase=2*Math.PI*t;
      const vibration=(1+.21*Math.sin(phase*23.5)+.12*Math.sin(phase*29))/1.33;
      return vibration*(.48*white()+.069*Math.sin(phase*84)+.046*Math.sin(phase*115.5));
    });
    const motor=sample(1,t=>{
      const cycle=2*Math.PI*t*37;
      return .30*Math.sin(cycle)+.17*Math.sin(cycle*2)+.11*Math.sin(cycle*3)+.075*white();
    });
    return {air,grain,gravel,ratchet,wheels,motor};
  }
  function addVoice(name, buffer, type, frequency, q) {
    const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),level=ctx.createGain();
    src.buffer=buffer;src.loop=true;filter.type=type;filter.frequency.value=frequency;filter.Q.value=q;
    level.gain.value=0;
    src.connect(filter);filter.connect(level);level.connect(beds);src.start();
    voices[name]={level:level.gain,frequency:filter.frequency,rate:src.playbackRate};
  }
  function unlock() {
    if(!enabled)return;
    try {
      if(!ctx){
        const Audio=window.AudioContext || window.webkitAudioContext;
        if(!Audio)return;
        ctx=new Audio();
        master=ctx.createGain();master.gain.value=volume;master.connect(ctx.destination);
        beds=ctx.createGain();beds.gain.value=0;beds.connect(master);
        noise=materials();
        addVoice('wind',noise.air,'lowpass',800,.48);
        addVoice('edge',noise.grain,'bandpass',2800,.68);
        addVoice('tyre',noise.gravel,'lowpass',1450,.60);
        addVoice('hub',noise.ratchet,'highpass',480,.58);
        addVoice('urethane',noise.wheels,'lowpass',1250,.62);
        addVoice('motor',noise.motor,'lowpass',450,.55);
        addVoice('water',noise.air,'bandpass',230,1.1);
        addVoice('steel',noise.grain,'bandpass',1640,1.7);
        addVoice('ring',noise.ratchet,'bandpass',2350,3.2);
      }
      if(ctx.state==='suspended')ctx.resume().catch(()=>{});
    } catch (_) {}
  }
  function fade(param,target,duration) {
    const t=ctx.currentTime;
    if(param.cancelAndHoldAtTime)param.cancelAndHoldAtTime(t);
    else{const value=param.value;param.cancelScheduledValues(t);param.setValueAtTime(value,t);}
    param.linearRampToValueAtTime(target,t+duration);
  }
  function stopBeds() {
    if(ctx && beds && rolling)fade(beds.gain,0,.022);
    rolling=false;lastSeam=null;
  }
  function mix(name,level,frequency,rate) {
    const voice=voices[name],t=ctx.currentTime;
    voice.level.setTargetAtTime(level,t,.056);
    if(frequency!==undefined)voice.frequency.setTargetAtTime(frequency,t,.1);
    if(rate!==undefined)voice.rate.setTargetAtTime(rate,t,.06);
  }
  function envelope(src,filter,seconds,loudness,delay=0,attack=.005) {
    const t=ctx.currentTime+delay,gain=ctx.createGain();
    gain.gain.setValueAtTime(.00001,t);
    gain.gain.exponentialRampToValueAtTime(Math.max(.00002,loudness),t+attack);
    gain.gain.exponentialRampToValueAtTime(.00001,t+seconds);
    src.connect(filter||gain);
    if(filter)filter.connect(gain);
    gain.connect(master);
    src.onended=()=>{src.disconnect();if(filter)filter.disconnect();gain.disconnect()};
    src.start(t);src.stop(t+seconds+.012);
  }
  function tone(from,to,seconds,amplitude,type='sine',delay=0) {
    const oscillator=ctx.createOscillator(),t=ctx.currentTime+delay;
    oscillator.type=type;
    oscillator.frequency.setValueAtTime(from,t);
    oscillator.frequency.exponentialRampToValueAtTime(to,t+seconds);
    envelope(oscillator,null,seconds,amplitude,delay);
  }
  function scuff(buffer,type,from,to,q,seconds,amplitude,delay=0,attack=.006) {
    const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),t=ctx.currentTime+delay;
    src.buffer=buffer;
    filter.type=type;filter.Q.value=q;filter.frequency.setValueAtTime(from,t);
    filter.frequency.exponentialRampToValueAtTime(to,t+seconds);
    envelope(src,filter,seconds,amplitude,delay,attack);
  }
  function takeoff(sport) {
    if(sport==='ski'){
      scuff(noise.grain,'bandpass',1500,4000,.75,.145,.24,0,.018);
      tone(285,190,.034,.038,'triangle');
    }else if(sport==='mtb'){
      tone(166,78,.088,.115,'triangle');
      scuff(noise.gravel,'highpass',900,1700,.6,.073,.27);
      tone(790,370,.037,.032,'triangle',.027);
    }else{
      tone(670,238,.054,.12,'triangle');
      scuff(noise.grain,'bandpass',2450,1280,1.3,.056,.24);
      tone(278,134,.064,.052,'sine',.010);
    }
  }
  function touchdown(sport,impact) {
    const scale=.48+.61*clamp(impact,0,1);
    if(sport==='ski'){
      scuff(noise.grain,'lowpass',2400,360,.6,.30,.34*scale,0,.018);
      scuff(noise.grain,'bandpass',3800,780,1.3,.20,.16*scale,.022);
      tone(111,55,.105,.078*scale);
    }else if(sport==='mtb'){
      tone(120,43,.16,.26*scale);
      scuff(noise.gravel,'lowpass',1900,600,.65,.21,.52*scale);
      tone(405,181,.055,.055*scale,'triangle',.049);
    }else{
      for(const [delay,pitch,level] of [[0,330,1],[.044,458,.70]]){
        tone(pitch,pitch*.47,.072,.15*scale*level,'triangle',delay);
        scuff(noise.grain,'bandpass',2300,970,1.2,.055,.26*scale*level,delay);
      }
      tone(105,54,.092,.10*scale);
    }
  }
  function event(kind,s) {
    if(s)lastState=s;
    if(!enabled || !ctx || !master || !noise || blurred || document.hidden)return;
    const state=s || lastState || {},sport=state.sport || 'ski';
    switch(kind){
      case 'start': tone(520,707,.117,.070);break;
      case 'score': tone(666,774,.11,.085);tone(930,1020,.127,.050,'sine',.075);break;
      case 'jump': takeoff(sport);break;
      case 'touchdown': touchdown(sport,state.landingImpact ?? .55);break;
      case 'rail':
        tone(990,705,.12,.053,'triangle');
        scuff(noise.grain,'bandpass',3200,1040,1.6,.13,.21);break;
      case 'hit':
        tone(134,47,.20,.17,'triangle');
        scuff(noise.gravel,'lowpass',3150,290,.68,.22,.47);break;
      case 'finish': [394,496,590,788].forEach((hz,i)=>tone(hz,hz*1.016,.225,.061,'triangle',i*.095));break;
    }
  }
  function update(s,active) {
    if(s)lastState=s;
    if(!s || !ctx || !beds || !enabled || !active || blurred || document.hidden){stopBeds();return;}
    const sport=s.sport, speed=clamp(s.speed || 0,0,32),v=speed/24,edge=Math.abs(s.lean||0);
    const ground=s.grounded!==false && !s.rail, rail=Boolean(s.rail);
    const ski=sport==='ski',mtb=sport==='mtb',skate=sport==='skate';
    if(!rolling || sport!==lastSport){
      lastSeam=null;lastBeat=-1;lastSport=sport;seamOffset=0;
      fade(beds.gain,.43,.07);rolling=true;
    }
    const diving=sport==='dive',surf=sport==='surf',motor=sport==='offroad'||sport==='snowmobile';
    const windBonus=s.weather==='snowfall'?.18:s.weather==='flurry'?.09:0;
    const wind=diving?.015:.08+v*(ski||sport==='wingsuit'?.80:.45)+(ground?0:.13)+windBonus;
    mix('wind',wind,diving?140:480+speed*(ski?68:49),.79+v*.28);
    mix('motor',motor?.35+(s.fast?.19:.03):0,280+speed*21,.82+speed*.053+(s.landLow?.18:0));
    mix('water',diving?.46+.12*Math.sin(s.time*1.75):surf?.29+.18*Math.sin(s.time*1.4):0,diving?180+46*Math.sin(s.time*1.75):560,.65);
    const beat=sport==='horse'?Math.floor(s.landGait/Math.PI):diving?Math.floor(s.time/3.4):-1;
    if(beat>=0&&beat!==lastBeat){
      if(lastBeat>=0&&sport==='horse'&&ground){
        tone(106,48,.077,.15,'sine');scuff(noise.gravel,'lowpass',970,270,.58,.068,.27);
        if(!s.landCollect)tone(118,54,.055,.07,'triangle',.068);
      }else if(lastBeat>=0&&diving)scuff(noise.air,'bandpass',330,160,.72,.64,.33,0,.15);
      lastBeat=beat;
    }
    mix('edge',ski && ground ? (.048+v*.095+edge*(.26+v*.19)) : 0,
      1300+edge*1680+speed*27,.85+.17*edge);
    mix('tyre',mtb && ground ? .18+.38*v+.08*edge : 0,490+speed*68,.54+v*1.21);
    mix('hub',mtb && ground ? (.075+v*.16)*(s.fast ? .28 : 1) : 0,470+speed*12,.50+v*1.32);
    mix('urethane',skate && ground ? .12+.38*v+.07*edge : 0,540+speed*107,.64+v*.91);
    mix('steel',skate && rail ? .31+.32*v : 0,1280+speed*64,.88+v*.22);
    mix('ring',skate && rail ? .17+.16*v : 0,1840+speed*39,1.0+v*1.88);
    if(skate && ground && s.distance!==undefined) {
      // Two trucks cross the same expansion joint, with wheelbase / speed between taps.
      if(lastSeam===null){lastSeam=s.distance;seamOffset=3.5;}
      if(s.distance-lastSeam>=seamOffset && speed>2){
        lastSeam=s.distance;seamOffset=3.7+.55*Math.sin(s.distance*.47);
        const loud=.021+.047*v;
        tone(330,118,.036,loud,'triangle');
        tone(407,151,.034,loud*.71,'triangle',.49/speed);
      }
    } else lastSeam=null;
  }
  function enable(value) {
    enabled=Boolean(value);
    if(enabled)unlock();else stopBeds();
    if(ctx && master)fade(master.gain,enabled?volume:0,.025);
  }
  window.addEventListener('blur',()=>{blurred=true;stopBeds()});
  window.addEventListener('focus',()=>{blurred=false});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopBeds()});
  window.RidgeAudio={unlock,enable,update,event};
})();
