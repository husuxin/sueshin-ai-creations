// Multi-touch controls retain separate fingers for steering, preloading and tricks.
(() => {
  'use strict';
  function create(pointers,actions){
    const pad=document.getElementById('touch-pad'),stick=document.getElementById('steer-pad');
    const thumb=stick.querySelector('i'),buttons=pad.querySelectorAll('[data-action]');
    const coarse=matchMedia('(any-pointer:coarse)');
    let steering=null,flying=null,span=45;
    function sync(){
      pad.hidden=!coarse.matches&&navigator.maxTouchPoints===0;
      document.getElementById('hud').classList.toggle('touch-ride',!pad.hidden);
    }
    sync();coarse.addEventListener?.('change',sync);
    function update(s){
      if(pad.hidden)return;
      const flight=s.gear==='wingsuit';
      if(flying!==flight){
        flying=flight;
        for(const button of buttons)button.hidden=(button.dataset.action==='fold')!==flight;
        stick.querySelector('span').textContent=flight?'下拉抬头':'上推加速';
      }
    }
    function center(){steering=null;thumb.style.transform='translate(-50%,-50%)'}
    function move(e){
      if(steering!==e.pointerId)return;
      const p=pointers.get(steering);if(!p)return;
      const x=e.clientX-p.x,y=e.clientY-p.y,len=Math.hypot(x,y);
      const ratio=span/Math.max(span,len);
      p.dx=x*ratio;p.dy=y*ratio;
      thumb.style.transform='translate(calc(-50% + '+p.dx+'px),calc(-50% + '+p.dy+'px))';
      const strength=Math.max(0,Math.min(1,(len/span-.11)/.89));
      p.steer=Math.abs(x)<len*.17?0:strength*x/Math.max(1,len);
      p.fore=Math.abs(y)<len*.17?0:-strength*y/Math.max(1,len);
    }
    function press(e){
      if(!actions.active()||e.button!==0)return;
      e.preventDefault();
      const element=e.currentTarget,role=element.dataset.action||'stick';
      if(role==='stick'&&steering!==null)return;
      actions.start();
      if(role==='fold'){actions.fold();return}
      element.setPointerCapture(e.pointerId);
      const point={role,element};
      pointers.set(e.pointerId,point);element.classList.add('held');
      if(role==='stick'){
        steering=e.pointerId;
        const rect=stick.getBoundingClientRect();
        span=rect.width*.35;
        point.x=rect.left+rect.width/2;point.y=rect.top+rect.height/2;move(e);
      }
    }
    function release(e){
      const point=pointers.get(e.pointerId);
      if(!point)return;
      pointers.delete(e.pointerId);
      if(e.pointerId===steering)center();
      if(!Array.from(pointers.values()).some(p=>p.element===point.element)){
        point.element.classList.remove('held');
        if(e.type!=='pointerup'&&point.role==='pop')actions.cancelJump();
      }
    }
    for(const el of [stick,...buttons]){
      el.addEventListener('pointerdown',press);
      for(const event of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(event,release);
      el.addEventListener('contextmenu',e=>e.preventDefault());
    }
    stick.addEventListener('pointermove',move);
    function clear(){
      center();for(const el of [stick,...buttons])el.classList.remove('held');
    }
    return {update,clear};
  }
  globalThis.ValleyTouch={create};
})();
