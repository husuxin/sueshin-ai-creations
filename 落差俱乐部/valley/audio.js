// The mix follows ski contact. No audio device or sample is opened before the first user gesture.
(() => {
  'use strict';
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const key='sueshin.valley.sound.muted.v1';
  function create(){
    let ctx,master,banks,wind,edge,scrape,room,muted=false,paused=false;
    let lastGround=null,lastLanding=-1,tick=0;
    try{muted=localStorage.getItem(key)==='1';}catch{}
    function samples(){
      let randomState=73151;
      const noise=()=>((randomState=(Math.imul(1664525,randomState)+1013904223)>>>0)/2147483648)-1;
      const sampleRate=ctx.sampleRate,len=Math.ceil(sampleRate*2.83);
      const air=ctx.createBuffer(2,len,sampleRate),snow=ctx.createBuffer(1,len,sampleRate);
      const left=air.getChannelData(0),right=air.getChannelData(1),grain=snow.getChannelData(0);
      let broad=0,l=0,r=0,edgeBurst=0,texture=0;
      const slow=Math.exp(-4200/sampleRate),fine=Math.exp(-16500/sampleRate);
      const burstDecay=Math.exp(-270/sampleRate);
      for(let i=0;i<len;i++){
        broad=broad*slow+noise()*(1-slow);l=l*fine+noise()*(1-fine);r=r*fine+noise()*(1-fine);
        const phase=i/len*2*Math.PI;
        const gust=.86+.10*Math.cos(phase*2)+.04*Math.sin(phase*5);
        left[i]=(2.1*broad+.46*l)*gust;right[i]=(2.1*broad+.46*r)*gust;
        if(noise()>.993)edgeBurst=.45+.32*noise();
        texture=.38*texture+.62*noise();grain[i]=texture*(.49+edgeBurst);
        edgeBurst*=burstDecay;
      }
      return {air,snow};
    }
    function voice(buffer,type,frequency,q,pannable,offset){
      const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),level=ctx.createGain();
      filter.type=type;filter.frequency.value=frequency;filter.Q.value=q;level.gain.value=0;
      src.loop=true;src.buffer=buffer;src.connect(filter);filter.connect(level);
      let pan=null;
      if(pannable&&ctx.createStereoPanner){pan=ctx.createStereoPanner();level.connect(pan);pan.connect(master);}
      else level.connect(master);
      src.start(0,offset);
      return {level:level.gain,frequency:filter.frequency,pan:pan?.pan,rate:src.playbackRate};
    }
    const targets=new WeakMap();
    function smooth(param,value,tau){
      if(!param)return;
      const prior=targets.get(param);
      if(prior!==undefined&&Math.abs(prior-value)<Math.max(.00025,Math.abs(value)*.0015))return;
      const now=ctx.currentTime;
      if(typeof param.cancelAndHoldAtTime==='function')param.cancelAndHoldAtTime(now);
      else param.cancelScheduledValues(now);
      param.setTargetAtTime(value,now,tau);targets.set(param,value);
    }
    function level(value,tau=.035){if(ctx)smooth(master.gain,value,tau);}
    function open(){
      const Device=globalThis.AudioContext||globalThis.webkitAudioContext;
      if(!Device)return;
      ctx=new Device({latencyHint:'interactive'});
      master=ctx.createGain();master.gain.value=0;
      const limit=ctx.createDynamicsCompressor();
      limit.threshold.value=-11;limit.knee.value=9;limit.ratio.value=3;limit.attack.value=.006;limit.release.value=.16;
      master.connect(limit);limit.connect(ctx.destination);
      banks=samples();wind=voice(banks.air,'bandpass',550,.63,false,0);
      room=voice(banks.air,'lowpass',330,.52,false,1.37);
      edge=voice(banks.snow,'bandpass',1700,.88,true,.32);
      scrape=voice(banks.snow,'lowpass',830,.54,true,1.22);
    }
    function resume(){
      paused=false;
      if(!ctx||muted)return;
      if(ctx.state!=='running'&&ctx.state!=='closed')ctx.resume().catch(()=>{});
      level(.74);
    }
    function unlock(){
      if(muted||paused)return;
      if(!ctx){try{open();}catch{return;}}
      resume();
    }
    function suspend(){
      paused=true;
      if(ctx){level(0,.014);if(ctx.state==='running')ctx.suspend().then(()=>{if(!paused&&!muted)resume()}).catch(()=>{});}
    }
    function setMuted(value){
      muted=Boolean(value);
      try{localStorage.setItem(key,muted?'1':'0');}catch{}
      if(muted)level(0,.022);else if(!paused)unlock();
    }
    function envelope(param,start,peak,attack,decay){
      param.setValueAtTime(.0001,start);
      param.exponentialRampToValueAtTime(Math.max(.001,peak),start+attack);
      param.exponentialRampToValueAtTime(.0001,start+decay);
    }
    function touchdown(s){
      const at=ctx.currentTime,force=clamp(s.lastNormalImpact/10+Math.min(.17,s.lastAirtime*.055),.12,1.3);
      const clean=s.lastLanding==='clean',duration=clean?.22:.31;
      const body=ctx.createOscillator(),bodyAmp=ctx.createGain();
      body.frequency.setValueAtTime(116+force*13,at);body.frequency.exponentialRampToValueAtTime(clean?48:41,at+duration*.71);
      envelope(bodyAmp.gain,at,.13+force*(clean?.29:.22),.009,duration);
      body.connect(bodyAmp);bodyAmp.connect(master);body.start(at);body.stop(at+duration+.01);
      body.onended=()=>{body.disconnect();bodyAmp.disconnect();};
      const burst=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),amp=ctx.createGain();
      burst.buffer=banks.snow;burst.playbackRate.value=clean?.92:.75;
      filter.type='lowpass';filter.Q.value=.61;
      filter.frequency.setValueAtTime((clean?1700:2950)+force*580,at);
      filter.frequency.exponentialRampToValueAtTime(clean?250:440,at+duration*.82);
      envelope(amp.gain,at,.11+force*(clean?.43:.73),.008,duration+.04);
      burst.connect(filter);filter.connect(amp);amp.connect(master);
      burst.start(at,(s.landingCount*.173)%1.7);burst.stop(at+duration+.05);
      burst.onended=()=>{burst.disconnect();filter.disconnect();amp.disconnect();};
    }
    function reset(){
      lastGround=null;lastLanding=-1;tick=0;
      if(ctx)for(const bed of [room,wind,edge,scrape])smooth(bed.level,0,.022);
    }
    function update(s,dt){
      const landed=lastLanding>=0&&s.landingCount>lastLanding,contactChanged=s.grounded!==lastGround;
      lastGround=s.grounded;lastLanding=s.landingCount;
      if(!ctx||paused||muted||ctx.state!=='running')return;
      if(landed)touchdown(s);
      tick+=Math.max(0,dt);
      if(tick<1/30&&!contactChanged&&!landed)return;
      tick=0;
      const v=s.velocity,n=s.normal,nx=Math.sin(s.heading),nz=-Math.cos(s.heading);
      const ny=-(nx*n.x+nz*n.z)/Math.max(.1,n.y),inv=1/Math.hypot(1,ny);
      const lateral=(v.x*(ny*n.z-nz*n.y)+v.y*(nz*n.x-nx*n.z)+v.z*(nx*n.y-ny*n.x))*inv;
      const slipAngle=Math.asin(clamp(Math.abs(lateral)/Math.max(s.speed,1),0,1));
      const slip=clamp(.76*slipAngle/1.15+.24*s.speedCheck,0,1);
      const speed=clamp(s.speed/34,0,1.32),contact=s.grounded?clamp(s.speed/7,0,1):0;
      const load=clamp(Math.abs(s.lean)*.63+Math.abs(s.edge)*.40,0,1);
      const snow=s.surface==='powder',hard=s.surface!=='groomed'&&!snow;
      // A newly unweighted ski drops out of the mix. Only a distant air band returns during long flight.
      const air=s.grounded?1:.085*clamp((s.airtime-.32)/.9,0,1);
      const moving=clamp(s.speed/9,0,1);
      smooth(wind.level,(.075*speed+.56*speed*speed)*air,.025);
      smooth(wind.frequency,330+speed*1550+s.speed*5,.18);
      smooth(wind.rate,.77+speed*.43,.2);
      smooth(room.level,(.016+.21*speed)*moving*air,.034);
      smooth(room.frequency,180+speed*250,.15);
      const carveLevel=(.065+.16*speed+.46*load)*contact*(1-.37*slip)*(snow?.68:1);
      smooth(edge.level,carveLevel,s.grounded?.042:.012);
      smooth(edge.frequency,(snow?1050:1390)+speed*1010+load*650+slip*1750+(hard?570:0),.08);
      smooth(edge.rate,.60+.37*speed+slip*.82,.10);
      smooth(edge.pan,clamp(s.lean*-.27,-.32,.32),.12);
      smooth(scrape.level,(.04+.16*load+.94*slip)*(snow?1.1:1)*contact,.022);
      smooth(scrape.frequency,(snow?510:770)+speed*570+slip*1860,.075);
      smooth(scrape.rate,.69+speed*.19+slip*.82,.075);
      smooth(scrape.pan,clamp(-lateral/Math.max(7,s.speed)*.45,-.4,.4),.10);
    }
    return {unlock,update,reset,setMuted,suspend,resume,get muted(){return muted;},get unlocked(){return !!ctx;}};
  }
  globalThis.ValleyAudio={create};
})();
