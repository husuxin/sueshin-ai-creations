// Photography owns a second lens. The fixed-step simulation, chase springs,
// particle buffers and race clock are parked while it is in use.
(() => {
  'use strict';
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const names={ski:'双板滑雪',bike:'山地速降',skate:'街式滑板',snowboard:'单板滑雪',horse:'骑马',surf:'冲浪',climb:'攀岩',wingsuit:'翼装飞行'};
  // Orbit and two-finger dolly share the same gesture ownership in both lenses.
  function orbitInput(canvas,active,rotate,zoom){
    const fingers=new Map();
    canvas.addEventListener('pointerdown',e=>{
      if(!active()||fingers.size>=2)return;
      e.preventDefault();
      fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove',e=>{
      const point=fingers.get(e.pointerId);
      if(!active()||!point)return;
      if(fingers.size===1)rotate(e.clientX-point.x,e.clientY-point.y);
      else{
        for(const other of fingers.values())if(other!==point){
          const before=Math.hypot(point.x-other.x,point.y-other.y);
          const after=Math.hypot(e.clientX-other.x,e.clientY-other.y);
          if(before>8&&after>8)zoom(before/after);
        }
      }
      point.x=e.clientX;point.y=e.clientY;
    });
    for(const name of ['pointercancel','pointerup','lostpointercapture']){
      canvas.addEventListener(name,e=>fingers.delete(e.pointerId));
    }
    canvas.addEventListener('wheel',e=>{
      if(!active())return;
      e.preventDefault();zoom(Math.exp(clamp(e.deltaY,-300,300)*.0016));
    },{passive:false});
    return ()=>fingers.clear();
  }
  function create(canvas,view,actions){
    const $=id=>document.getElementById(id),panel=$('photo-panel'),caption=$('photo-signature'),lens=$('photo-fov');
    const stamp=$('photo-stamp'),time=$('photo-time'),weather=$('photo-weather'),status=$('photo-status');
    const focus=new THREE.Vector3(),eye=new THREE.Vector3(),keys=new Set();
    let rockFace=false,camera=null,azimuth=0,elevation=.12,radius=5,details='';
    function open(s,t,w,fromLens){
      camera=fromLens?fromLens.clone():view.photoLens();focus.copy(s.position);focus.y+=s.gear==='wingsuit'?.06:s.gear==='horse'?1.36:.85;rockFace=s.gear==='climb';
      eye.copy(camera.position).sub(focus);
      radius=clamp(eye.length(),2.5,80);azimuth=eye.length()<2?s.heading:Math.atan2(eye.x,eye.z);
      elevation=clamp(Math.asin(clamp(eye.y/Math.max(.01,eye.length()),-1,1)),-.65,1.15);
      lens.value=Math.round(clamp(camera.fov,18,100));time.value=t;weather.value=w;
      let trick=ValleyTricks.names[s.trickId]||'';
      if(Math.abs(s.airFlip||0)>.55)trick=(s.airFlip>0?'前空翻':'后空翻')+(trick?' / '+trick:'');
      const move=trick||(s.grinding?(s.gear==='snowboard'?'Boardslide':'磨杆'):s.proximity?'贴地掠飞':names[s.gear]);
      details=Math.round(s.position.y)+' m  /  '+move+'  /  '+Math.round(s.speed*3.6)+' km/h';
      caption.querySelector('small').textContent=details;caption.hidden=!stamp.checked;
      $('photo-close').firstChild.textContent=fromLens?'返回慢放 ':'继续滑行 ';
      panel.hidden=false;status.textContent='';canvas.focus({preventScroll:true});draw(0);
    }
    function draw(dt){
      if(!camera)return;
      const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b));
      azimuth+=axis('KeyL','KeyJ')*dt*1.22;elevation=clamp(elevation+axis('KeyI','KeyK')*dt*.93,-1.28,1.49);
      radius=clamp(radius*Math.exp(axis('KeyS','KeyW')*dt*1.2),.65,160);
      const truck=axis('KeyD','KeyA')*dt*clamp(radius*.56,1.1,30);
      focus.x+=Math.cos(azimuth)*truck;focus.z-=Math.sin(azimuth)*truck;
      const planar=radius*Math.cos(elevation);
      camera.position.set(focus.x+Math.sin(azimuth)*planar,focus.y+radius*Math.sin(elevation),focus.z+Math.cos(azimuth)*planar);
      if(rockFace)camera.position.z=Math.min(ValleyCrag.spawn.z-.24,camera.position.z);
      camera.position.y=Math.max(view.photoFloor(camera.position.x,camera.position.z)+.14,camera.position.y);
      camera.up.set(0,1,0);camera.lookAt(focus);camera.fov=+lens.value;camera.aspect=canvas.clientWidth/canvas.clientHeight;
      camera.updateProjectionMatrix();$('photo-field').textContent=lens.value+'°';view.drawPhoto(camera);
    }
    function close(){
      if(!camera)return;
      camera=null;keys.clear();clearOrbit();panel.hidden=caption.hidden=true;view.endPhoto();actions.resume();
    }
    function key(e,down){
      if(!camera)return false;
      if(down&&(e.code==='KeyP'||e.code==='Escape')){e.preventDefault();if(!e.repeat)close();return true}
      if(down&&e.target.matches?.('select')&&e.code!=='Escape')return true;
      if(/^Key[WASDIJKL]$/.test(e.code)){e.preventDefault();if(down)keys.add(e.code);else keys.delete(e.code)}
      return true;
    }
    const clearOrbit=orbitInput(canvas,()=>!!camera,(dx,dy)=>{
      azimuth-=dx*.006;elevation=clamp(elevation+dy*.005,-1.28,1.49);
    },ratio=>{radius=clamp(radius*ratio,.65,160)});
    const retime=()=>actions.conditions(time.value,weather.value);
    time.onchange=weather.onchange=retime;stamp.onchange=()=>{caption.hidden=!stamp.checked};
    $('photo-close').onclick=close;
    $('photo-save').onclick=async()=>{
      if(!camera)return;
      const button=$('photo-save');button.disabled=true;
      try{
        draw(0);
        const picture=view.capturePhoto(camera),ctx=picture.getContext('2d'),w=picture.width,h=picture.height;
        if(stamp.checked){
          const scale=Math.min(w,h)/900;
          ctx.save();ctx.translate(40*scale,h-46*scale);ctx.scale(scale,scale);
          ctx.shadowBlur=7;ctx.shadowColor='#15242b';ctx.fillStyle='#fff9e8';
          ctx.font='italic 36px Georgia, serif';ctx.fillText('Sueshin · 落差俱乐部',0,-18);
          ctx.font='16px system-ui, sans-serif';ctx.fillText(details,2,10);ctx.restore();
        }
        const blob=await new Promise(resolve=>picture.toBlob(resolve,'image/png'));
        if(!blob)throw Error('PNG');
        const a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download='Sueshin-开放山谷-'+Date.now()+'.png';
        a.click();setTimeout(()=>URL.revokeObjectURL(url),20000);status.textContent='已导出 '+w+' × '+h+' PNG';
      }catch{status.textContent='导出失败，请重试'}finally{button.disabled=false}
    };
    return {open,close,key,draw,blur(){keys.clear();clearOrbit()},get active(){return !!camera}};
  }
  globalThis.ValleyPhoto={create,orbitInput};
})();
