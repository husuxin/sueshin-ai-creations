// Mouse, pen and touch share the same anchored zoom and bounded pan.
window.createImageInspector=function(frame,toolbar){
  const layer=frame.querySelector('.inspect-layer'),pointers=new Map();
  let scale=1,x=0,y=0,ignoreClickUntil=0,hadPinch=false;
  const starts=new Map();
  function apply(){
    const extraX=Math.max(0,(scale*layer.offsetWidth-frame.clientWidth)/2);
    const extraY=Math.max(0,(scale*layer.offsetHeight-frame.clientHeight)/2);
    x=Math.max(-extraX,Math.min(extraX,x));y=Math.max(-extraY,Math.min(extraY,y));
    layer.style.transform='translate('+x+'px,'+y+'px) scale('+scale+')';frame.dataset.zoom=scale.toFixed(3);
    frame.classList.toggle('zoomed',scale>1);
    if(!frame.hidden&&toolbar)toolbar.querySelector('[data-scale=reset]').textContent=Math.round(scale*100)+'%';
  }
  function zoom(next,cx,cy,fromX=cx,fromY=cy){
    const r=frame.getBoundingClientRect(),mx=r.left+r.width/2,my=r.top+r.height/2;
    if(cx==null){cx=fromX=mx;cy=fromY=my;}
    const k=Math.max(1,Math.min(6,next)),ratio=k/scale;
    x=cx-mx-(fromX-mx-x)*ratio;y=cy-my-(fromY-my-y)*ratio;scale=k;apply();
  }
  function reset(){scale=1;x=y=0;apply();}
  function mid(points){const [a,b]=points;return [(a[0]+b[0])/2,(a[1]+b[1])/2,Math.hypot(a[0]-b[0],a[1]-b[1])];}
  // Keep both touches even when the browser enlarges the hit area of a nearby map pin.
  // A single tap still reaches the button. A pinch suppresses its synthetic click.
  frame.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    const control=e.target.closest('button,#planEye');
    if(control&&e.pointerType!=='touch')return;
    if(!pointers.size)hadPinch=false;
    pointers.set(e.pointerId,[e.clientX,e.clientY]);starts.set(e.pointerId,[e.clientX,e.clientY]);
    if(!control)frame.setPointerCapture(e.pointerId);
    if(pointers.size>=2){hadPinch=true;frame.dataset.pinching='true';}
  },true);
  frame.addEventListener('pointermove',e=>{
    const old=pointers.get(e.pointerId);if(!old)return;
    const before=[...pointers.values()];pointers.set(e.pointerId,[e.clientX,e.clientY]);
    if(before.length===2){
      const a=mid(before),b=mid([...pointers.values()]);if(a[2]>1)zoom(scale*b[2]/a[2],b[0],b[1],a[0],a[1]);
    }else if(before.length===1&&!hadPinch&&!e.target.closest('#planEye')){
      x+=e.clientX-old[0];y+=e.clientY-old[1];apply();
    }
  },true);
  function release(e){
    if(!pointers.has(e.pointerId))return;
    const first=starts.get(e.pointerId);
    if(hadPinch||Math.hypot(e.clientX-first[0],e.clientY-first[1])>7)ignoreClickUntil=performance.now()+450;
    pointers.delete(e.pointerId);starts.delete(e.pointerId);
    if(!pointers.size){delete frame.dataset.pinching;hadPinch=false;}
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'])frame.addEventListener(type,release,true);
  frame.addEventListener('click',e=>{
    if(e.detail&&performance.now()<ignoreClickUntil){e.preventDefault();e.stopImmediatePropagation();}
  },true);
  frame.addEventListener('wheel',e=>{e.preventDefault();zoom(scale*Math.exp(-Math.sign(e.deltaY)*.19),e.clientX,e.clientY);},{passive:false});
  frame.addEventListener('dblclick',e=>{if(!e.target.closest('button,#planEye'))zoom(scale>1.02?1:2.45,e.clientX,e.clientY);});
  frame.addEventListener('keydown',e=>{
    const steps={ArrowLeft:[45,0],ArrowRight:[-45,0],ArrowUp:[0,45],ArrowDown:[0,-45]};
    if(steps[e.key]){x+=steps[e.key][0];y+=steps[e.key][1];apply();}
    else if(['+','=','-','0'].includes(e.key))zoom(e.key==='0'?1:scale*(e.key==='-'?.8:1.25));
    else return;e.preventDefault();e.stopPropagation();
  });
  function control(action){if(action==='reset')reset();else zoom(scale*(action==='in'?1.45:1/1.45));}
  new ResizeObserver(()=>{if(frame.clientWidth)apply();}).observe(frame);
  return {reset,control,refresh:apply};
};
