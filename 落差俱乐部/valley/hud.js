(() => {
  'use strict';
  const byId=id=>document.getElementById(id);
  function streaks(){
    const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=800;
    const ctx=canvas.getContext('2d');let seed=1071;
    const rand=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296};
    for(let i=0;i<112;i++){
      const a=i*2*Math.PI/112+rand()*.023,dx=Math.cos(a),dy=Math.sin(a);
      const r=1/Math.max(Math.abs(dx),Math.abs(dy)),start=r*(.79+rand()*.20),end=start+.016+rand()*.085;
      const x=600+600*dx*start,y=400+400*dy*start,ex=600+600*dx*end,ey=400+400*dy*end;
      const g=ctx.createLinearGradient(x,y,ex,ey);g.addColorStop(0,'transparent');g.addColorStop(.72,'rgba(255,254,247,.72)');g.addColorStop(1,'transparent');
      ctx.strokeStyle=g;ctx.lineWidth=.5+rand()*.45;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(ex,ey);ctx.stroke();
    }
    byId('speed-lines').style.setProperty('--streaks','url('+canvas.toDataURL()+')');
  }
  function create(actions,navigation){
    const nodes=Object.fromEntries(['hud','trail-name','slope-angle','camera-name','sound-name','speed','speed-fill','run-clock','drop-read','points-read','air-detail','ride-notice','speed-lines'].map(id=>[id,byId(id)]));
    let from=0,elapsed=0,idle=0,cameraToast='',toastLeft=0,oldStrength=-1,selectedRoute='',lastZone='';
    const gauge=byId('rail-gauge');
    const finish=byId('finish-strip');
    let shown=null,stopped=0;
    const touch=matchMedia('(any-pointer:coarse)');
    function resultStrip(result){
      if(shown===result)return;
      shown=result;
      finish.classList.toggle('visible',!!result);finish.setAttribute('aria-hidden',String(!result));
      if(!result)return;
      const gap=result.ghostDelta,hundredths=Math.round(result.time*100);
      byId('finish-rank').textContent=result.improved?'个人最佳':'FINISH';
      byId('finish-name').textContent=result.route.name;
      byId('finish-time').textContent=Math.floor(hundredths/6000)+'′ '+((hundredths%6000)/100).toFixed(2).padStart(5,'0')+'″';
      byId('finish-points').textContent=String(result.points);
      byId('finish-gap').textContent=gap===null?'暂无幽灵':(gap<0?'−':gap>0?'+':'±')+Math.abs(gap).toFixed(gap&&Math.abs(gap)<.01?3:2)+' s';
    }
    const surface={groomed:'压雪主道',powder:'道外野雪',rock:'道外岩坡',dirt:'林间土路',concrete:'山脚街区'};
    function write(id,value){const el=nodes[id],s=String(value);if(el.textContent!==s)el.textContent=s}
    function wake(){idle=0;nodes.hud.classList.remove('tools-hidden')}
    function cameraLabel(c){write('camera-name',c.name);cameraToast=c.name;toastLeft=1.55;wake()}
    function sound(enabled,unlocked){write('sound-name',enabled?(unlocked?'声音开':'开启声音'):'已静音');byId('sound-control').setAttribute('aria-pressed',String(enabled&&unlocked))}
    function reset(s){byId('metric-name').textContent=s.gear==='climb'?'攀升':s.activity?'海拔':'落差';stopped=0;from=s.position.y;elapsed=1;toastLeft=0;lastZone='';resultStrip(null);navigation.reset();wake()}
    function update(s,info,cam,dt,run){
      stopped=s.grounded&&s.speed<.38&&!s.held?stopped+dt:0;
      const tip=s.activity?null:navigation.update(s,run?.route.points.length?{active:run.route,gate:run.gate}:info,dt);
      const stalled=stopped>2.5&&stopped<9?(touch?'松开刹车，上推摇杆起步 · 暂停可重新出发':'松开 Shift，按住 W 起步 · R 重新出发'):'';
      resultStrip(s.finishResult||null);
      if(s.speed>1.5)idle+=dt;else idle=0;
      const hide=idle>3;nodes.hud.classList.toggle('tools-hidden',hide);
      const intensity=Math.round((cam.speedLines||0)*35)/100;
      if(oldStrength!==intensity){nodes['speed-lines'].style.opacity=intensity;oldStrength=intensity}
      toastLeft-=dt;elapsed+=dt;if(elapsed<.065)return;elapsed=0;
      write('camera-name',cam.name);write('speed',Math.round(s.speed*3.6));write('slope-angle',Math.round(s.slope));
      write('drop-read',Math.round(s.gear==='climb'?s.position.y-from:s.activity?s.position.y:Math.max(0,from-s.position.y)));write('points-read',info.active?.kind==='tricks'?info.runScore:info.score);
      write('trail-name',ValleyAdventure.tours[s.gear]?.place||info.active?.name||navigation.trailName||surface[s.surface]||'自由滑行');
      const now=info.active?.id||'';if(now!==selectedRoute){selectedRoute=now;nodes.hud.style.setProperty('--route-color',info.active?.color||'#f4cd87')}
      const bar=info.active?info.progress:Math.min(1,s.speed*3.6/140);
      nodes['speed-fill'].style.transform='scaleX('+bar.toFixed(3)+')';
      const timer=nodes['run-clock'];timer.hidden=!info.active;
      if(info.active){const seconds=info.elapsed,min=Math.floor(seconds/60);write('run-clock',min+'′ '+(seconds%60).toFixed(1).padStart(4,'0')+'″  ·  '+Math.round(info.progress*100)+'%')}
      const air=[];
      const manual=s.manualActive===true;
      gauge.hidden=!s.grinding&&!manual;
      if(manual){
        const balance=Math.max(-1,Math.min(1,s.manualBalance||0));
        gauge.style.setProperty('--balance',(50+balance*50)+'%');gauge.setAttribute('aria-valuenow',Math.round(balance*100));
        air.push('Manual '+s.manualTime.toFixed(1)+' s');
      }
      if(s.gear==='wingsuit'){
        if(s.proximity)air.push('贴地掠飞 · '+s.clearance.toFixed(1)+' m · ×'+(1+Math.min(4,s.flyChain*.42)).toFixed(1));
        else air.push('翼装滑翔 · 离障 '+Math.round(s.clearance||0)+' m');
      }
      if(s.switchStance)air.push('Switch');
      if(s.grinding){
        const balance=Math.max(-1,Math.min(1,s.railBalance||0));
        gauge.style.setProperty('--balance',(50+balance*50)+'%');gauge.setAttribute('aria-valuenow',Math.round(balance*100));
        air.push('磨杆 '+(s.railMeters||0).toFixed(1)+' m');
      }
      else if(s.gear!=='wingsuit'&&!s.grounded&&info.airtime>.14){air.push(info.airtime.toFixed(1)+' s');if(info.spin>20)air.push(info.spin+'°');
        const flip=Math.round(Math.abs(s.airFlip||0)*180/Math.PI);
        if(flip>20)air.push((Math.abs(s.airAxis)>.24?(s.airFlip>0?'Cork':'Rodeo'):(s.airFlip>0?'Frontflip':'Backflip'))+' '+flip+'°');
        if(s.trickId&&s.trickPose>.12)air.push(ValleyTricks.names[s.trickId]);
        if(info.airScore)air.push('预估 '+info.airScore)}
      else if(info.landing)air.push(info.landing);
      if(info.combo>1)air.push('连击 ×'+info.combo+(s.grounded&&!s.grinding&&!manual?' · '+Math.ceil(info.comboLeft)+' s':''));
      nodes['air-detail'].hidden=!air.length;write('air-detail',air.join(' · '));
      const zone=s.surface==='concrete'?'town':s.surface==='dirt'?'woods':'';
      if(!s.activity&&zone&&zone!==lastZone){
        lastZone=zone;
        if(zone==='town'&&s.gear!=='skate'){cameraToast='街区到了 · 3 换滑板';toastLeft=3.1}
        if(zone==='woods'&&s.gear==='ski'){cameraToast='进入林道 · 2 换山地车';toastLeft=3.1}
      }
      const note=toastLeft>0?cameraToast:s.activity?'':info.notice||(!s.finishResult&&(stalled||tip));nodes['ride-notice'].classList.toggle('shown',!!note);write('ride-notice',note||'');
    }
    function rideButton(action){return e=>{action();if(e.detail)byId('slope').focus({preventScroll:true})}}
    byId('camera-control').onclick=rideButton(actions.camera);byId('map-control').onclick=actions.map;byId('sound-control').onclick=rideButton(actions.sound);
    let tapAt=-1000;byId('speed-read').onclick=e=>{if(e.detail===0||performance.now()-tapAt<370){actions.reset();tapAt=-1000}else tapAt=performance.now()};
    byId('atlas-close').onclick=actions.map;
    document.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')wake()},{passive:true});
    document.addEventListener('pointerdown',wake,{passive:true});
    streaks();return {update,reset,wake,cameraLabel,sound};
  }
  globalThis.ValleyHUD={create};
})();
