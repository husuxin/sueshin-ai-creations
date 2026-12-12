// 全部声音在本地合成。长底噪与单次提示音分轨，切换短篇时清空尚未播放的信号。
const fx=(()=>{
  let ctx,master,rain,noise,effects,muted=false;
  function start(){
    if(!window.AudioContext)return;
    if(!ctx){
      ctx=new AudioContext();
      master=ctx.createGain(); master.gain.value=muted?0:.53; master.connect(ctx.destination);
      effects=ctx.createGain();effects.connect(master);
      rain=ctx.createGain();rain.gain.value=.18;rain.connect(master);
      noise=ctx.createBuffer(2,ctx.sampleRate*5,ctx.sampleRate);
      for(let c=0;c<2;c++){
        const data=noise.getChannelData(c);
        for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1;
      }
      for(const [f,v,kind] of [[680,.53,'lowpass'],[3900,.12,'bandpass'],[105,.62,'lowpass']]){
        const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),g=ctx.createGain();
        src.buffer=noise;src.loop=true;filter.type=kind;filter.frequency.value=f;g.gain.value=v;
        src.connect(filter).connect(g).connect(rain);src.start(0,Math.random()*4);
      }
      for (const f of [65.41,65.53,98,130.81,195.6]){
        const osc=ctx.createOscillator(),g=ctx.createGain();
        osc.frequency.value=f;g.gain.value=.085*65/f;
        osc.connect(g).connect(rain);osc.start();
      }
    }
    if(ctx.state==='suspended')ctx.resume().catch(()=>{});
  }
  function note(f,duration=.15,volume=.1,delay=0,type='sine',end){
    if(!ctx||muted)return;
    const at=ctx.currentTime+delay,g=ctx.createGain();
    let src;
    if(type==='noise'){
      src=ctx.createBufferSource();src.buffer=noise;
      const filter=ctx.createBiquadFilter();filter.type='bandpass';filter.frequency.value=f;
      src.connect(filter).connect(g);
    }else{
      src=ctx.createOscillator();src.type=type;src.frequency.setValueAtTime(f,at);
      if(end)src.frequency.exponentialRampToValueAtTime(end,at+duration);
      src.connect(g);
    }
    g.gain.setValueAtTime(0,at);
    g.gain.linearRampToValueAtTime(volume,at+Math.min(.009,duration/5));
    g.gain.exponentialRampToValueAtTime(.0001,at+duration);
    g.connect(effects);src.start(at);src.stop(at+duration+.02);
  }
  function key(n,d=0){
    const k=Number(n)||11;
    note([697,770,852,941][Math.floor((k-1)/3)],.23,.105,d);
    note([1209,1336,1477][(k-1)%3],.21,.08,d);
    note(820,.05,.12,d,'noise');
  }
  function knock(d=0,echo=false){
    note(450,.083,.44,d,'noise');note(187,.19,.38,d,'sine',104);note(580,.105,.085,d);
    if(echo){note(380,.22,.27,d+.18,'noise');note(157,.31,.175,d+.18,'sine',105)}
  }
  function ring(){
    for(let j=0;j<2;j++)for(let i=0;i<10;i++){
      const t=j*1.55+.067*i;
      note(i%2?891:765,.12,.085,t);note(i%2?1850:1520,.1,.045,t);
    }
  }
  function effect(name){
    if(name==='shock'){
      note(980,.2,.21,0,'noise');note(274,.36,.127,0,'triangle',65);
      note(112,.7,.25,.016,'sine',41);note(1270,.75,.075,.12,'noise');
    }
    if(name==='knock')knock();
    if(name==='message'){note(932,.26,.115);note(740,.24,.11,.115);note(932,.32,.09,.22)}
    if(name==='dial'){[1,6,3].forEach((n,i)=>key(n,i*.14));note(420,.5,.1,.45,'triangle',1680);note(1800,.67,.16,.65,'noise')}
    if(name==='ring')ring();
    if(name==='static'){note(1270,.43,.24,0,'noise');note(92,.25,.24,0,'triangle',45)}
    if(name==='bad'){note(155,.5,.195,0,'triangle',66);note(147,.48,.135,.2,'sine',60)}
    if(name==='tick'){note(480,.055,.09,0,'triangle',270);note(2400,.043,.08,0,'noise')}
    if(name==='clear'){note(659,.65,.12);note(988,.9,.08,.15)}
    if(name==='end'){[196,246.94,293.66,369.99,493.88].forEach((n,i)=>note(n,2.4,.097,.25*i))}
  }
  function clear(){if(ctx){effects.disconnect();effects=ctx.createGain();effects.connect(master)}}
  document.addEventListener('visibilitychange',()=>{
    if(!ctx)return;
    if(document.hidden)ctx.suspend().catch(()=>{});else ctx.resume().catch(()=>{});
  });
  return {start,note,key,knock,effect,clear,get muted(){return muted},
    mute(m){muted=m;if(ctx)master.gain.setTargetAtTime(m?0:.53,ctx.currentTime,.02)},
    mix(v){if(ctx)rain.gain.setTargetAtTime(v,ctx.currentTime,.32)}};
})();
