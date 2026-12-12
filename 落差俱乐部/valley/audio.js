// Contact, rolling and drivetrain sounds follow the active equipment. All samples are synthesized on a user gesture.
(() => {
  'use strict';
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const key='sueshin.valley.sound.muted.v1';
  function create(){
    let ctx,master,banks,wind,edge,scrape,room,muted=false,paused=false;
    let lastGround=null,lastLanding=-1,lastGear='',tick=0,pawls,steel;
    const seams=[{x:NaN,z:NaN},{x:NaN,z:NaN}];
    try{muted=localStorage.getItem(key)==='1';}catch{}
    function samples(device){
      let randomState=73151;
      const noise=()=>((randomState=(Math.imul(1664525,randomState)+1013904223)>>>0)/2147483648)-1;
      const sampleRate=device.sampleRate,len=Math.ceil(sampleRate*2.83);
      const air=device.createBuffer(2,len,sampleRate),snow=device.createBuffer(1,len,sampleRate);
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
      // Pawls striking a freehub ring. Repeating the complete tooth pattern avoids a loop-boundary click.
      const ringSize=Math.ceil(sampleRate),ring=device.createBuffer(1,ringSize,sampleRate),teeth=ring.getChannelData(0);
      const metal=device.createBuffer(1,ringSize,sampleRate),steelGrain=metal.getChannelData(0);
      const joint=device.createBuffer(1,Math.round(.057*sampleRate),sampleRate),tap=joint.getChannelData(0);
      for(let i=0;i<ringSize;i++){
        const phase=i*42/ringSize,tooth=Math.floor(phase),t=(phase-tooth)/42;
        const contact=.73+.24*Math.cos(tooth*2*Math.PI/7);
        teeth[i]=contact*Math.exp(-t*530)*(.38*Math.sin(t*13140)+.24*Math.sin(t*23650)+.29*noise());
        const sec=i/ringSize;
        const grit=.48+.52*grain[i%len];
        steelGrain[i]=grit*(.29*Math.sin(2*Math.PI*1198*sec)+.12*Math.sin(2*Math.PI*2377*sec))+.39*grain[i%len];
      }
      for(let i=0;i<tap.length;i++){
        const t=i/sampleRate;
        tap[i]=.68*Math.exp(-t*202)*Math.sin(2*Math.PI*(295*t+585*t*t))+.37*Math.exp(-t*580)*noise();
      }
      return {air,snow,ring,metal,joint};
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
      banks=banks||samples(ctx);wind=voice(banks.air,'bandpass',550,.63,false,0);
      room=voice(banks.air,'lowpass',330,.52,false,1.37);
      edge=voice(banks.snow,'bandpass',1700,.88,true,.32);
      scrape=voice(banks.snow,'lowpass',830,.54,true,1.22);
      pawls=voice(banks.ring,'lowpass',3200,.68,false,0);steel=voice(banks.metal,'bandpass',1400,1.15,false,0);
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
    function clack(volume,rate){
      const click=ctx.createBufferSource(),gain=ctx.createGain();click.buffer=banks.joint;
      click.playbackRate.value=rate;gain.gain.value=volume;
      click.connect(gain);gain.connect(master);click.start();
      click.onended=()=>{click.disconnect();gain.disconnect()};
    }
    function slabJoints(s,ground){
      const sin=Math.sin(s.heading),cos=Math.cos(s.heading);
      for(let i=0;i<2;i++){
        const lead=i?-.246:.246,seam=seams[i];
        const z=Math.floor((s.position.z-cos*lead)/5.6);
        const x=Math.floor((s.position.x+sin*lead)/4.8+.5*(z&1));
        if(ground&&Number.isFinite(seam.x)&&(seam.x!==x||seam.z!==z)&&s.speed>.65)
          clack(clamp(.10+s.speed*.020,.10,.45)*(i?.80:1),i?.89:1.12);
        seam.x=ground?x:NaN;seam.z=ground?z:NaN;
      }
    }
    function wheelContact(s,gear){
      const bike=gear==='bike',rail=!!s.grinding,ground=s.grounded&&!rail;
      const moving=clamp(s.speed/3.6,0,1),speed=clamp(s.speed/23,0,1.5);
      const dirt=s.surface==='dirt'||s.surface==='rock',hard=s.surface==='concrete'||s.surface==='wood';
      const ford=bike&&globalThis.ValleyTerrain?.park?.isFord?.(s.position.x,s.position.z);
      const load=clamp(Math.abs(s.lean||0)+.7*(s.speedCheck||0),0,1);
      const roll=ground*moving*(.18+.50*speed+.11*load);
      smooth(edge.level,roll*(bike?(ford?.76:dirt?1:.64):(hard?.83:.47)),.035);
      smooth(edge.frequency,(bike?(ford?920:dirt?640:840):(hard?960:580))*(.7+.6*speed),.08);
      smooth(edge.rate,.52+.71*speed,.11);
      smooth(scrape.level,ground*moving*(bike?.07+load*.52+Number(!!ford)*.30:.10+load*.23),.034);
      smooth(scrape.frequency,(bike?660:1740)+710*speed+450*load,.07);
      smooth(scrape.rate,.53+.71*speed,.13);
      smooth(pawls.level,bike?moving*(.24+.19*speed)*(1-.94*(s.drive||0)):0,.022);
      smooth(pawls.rate,clamp(s.speed*.18,.24,4.1),.042);
      smooth(pawls.frequency,2900+clamp(s.speed,0,24)*75,.07);
      smooth(steel.level,rail?moving*(.43+.23*speed):0,.015);
      smooth(steel.frequency,1180+620*speed+450*Math.abs(s.railBalance||0),.065);
      smooth(steel.rate,.78+speed*.48,.055);
      slabJoints(s,!bike&&ground&&s.surface==='concrete');
    }
    let footBeat=-1;
    function reset(){
      footBeat=-1;
      lastGround=null;lastLanding=-1;lastGear='';tick=0;
      for(const seam of seams){seam.x=seam.z=NaN}
      if(ctx)for(const bed of [room,wind,edge,scrape,pawls,steel])smooth(bed.level,0,.022);
    }
    function update(s,dt){
      const landed=lastLanding>=0&&s.landingCount>lastLanding,contactChanged=s.grounded!==lastGround;
      lastGround=s.grounded;lastLanding=s.landingCount;
      if(!ctx||paused||muted||ctx.state!=='running')return;
      const gear=s.gear||'ski',switching=gear!==lastGear;lastGear=gear;
      if(switching)for(const seam of seams){seam.x=seam.z=NaN}
      if(landed){
        touchdown(s);
        if(gear==='skate'&&!s.grinding)clack(.45,.80);
      }
      tick+=Math.max(0,dt);
      if(tick<1/30&&!contactChanged&&!landed&&!switching)return;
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
      const flying=gear==='wingsuit',near=flying?s.proximity||0:0;
      smooth(wind.level,flying?.16+.48*speed+.37*near:(.075*speed+.56*speed*speed)*air,flying?.07:.025);
      smooth(wind.frequency,flying?430+speed*1100+near*1500:330+speed*1550+s.speed*5,flying?.08:.18);
      smooth(wind.rate,.77+speed*.43,.2);
      smooth(room.level,(.016+.21*speed)*moving*air,.034);
      smooth(room.frequency,180+speed*250,.15);
      if(flying){
        for(const bed of [edge,scrape,pawls,steel])smooth(bed.level,0,.025);
        return;
      }
      if(s.activity){
        const surf=gear==='surf',horse=gear==='horse';
        smooth(edge.level,surf?.085+.23*moving+.16*load:0,.085);
        smooth(edge.frequency,590+speed*1340+load*530,.15);
        smooth(edge.rate,.55+speed*.8,.14);
        smooth(scrape.level,surf?moving*.13:horse?.025*moving:s.speed*.016,.07);
        smooth(scrape.frequency,surf?1950:780,.07);
        if(horse&&s.grounded&&s.speed>.4){
          const beat=Math.floor(4*s.cadence/(2*Math.PI));
          if(beat!==footBeat)clack(beat%2?.39:.58,beat%2?.44:.33);
          footBeat=beat;
        }else if(s.ascent){
          const beat=s.ascent.station.row;
          if(footBeat!==-1&&footBeat!==beat)clack(.26,1.13);
          footBeat=beat;
        }
        return;
      }
      if(gear!=='ski'&&gear!=='snowboard'){wheelContact(s,gear);return}
      if(switching){smooth(pawls.level,0,.018);smooth(steel.level,0,.018)}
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
    function railTap(power){
      if(ctx&&!paused&&!muted&&ctx.state==='running')clack(.19+.32*power,1.45+.20*power);
    }
    function chime(complete=false){
      if(!ctx||muted||paused||ctx.state!=='running')return;
      const pitches=complete?[587.33,739.99,880]:[739.99];
      pitches.forEach((frequency,index)=>{
        const note=ctx.createOscillator(),gain=ctx.createGain(),at=ctx.currentTime+index*.084;
        note.frequency.value=frequency;
        envelope(gain.gain,at,complete?.11:.085,.012,complete?.55:.24);
        note.connect(gain);gain.connect(master);note.start(at);note.stop(at+.59);
        note.onended=()=>{note.disconnect();gain.disconnect()};
      });
    }
    function prime(){
      // Opening the native device can block for half a second on the first visit.
      // Build the silent graph at the lodge. Only a play gesture raises the master.
      if(!ctx&&!muted){try{open()}catch{ctx=null}}
    }
    return {chime,prime,unlock,update,reset,setMuted,suspend,resume,railTap,get muted(){return muted;},get unlocked(){return !!ctx;}};
  }
  globalThis.ValleyAudio={create};
})();
