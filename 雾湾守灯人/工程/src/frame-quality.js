// Sample delivered frames, including GPU stalls. Change quality only after a
// sustained interval; a single shader compilation should not blur the scene.
export function frameQuality({renderer,high,world,post,resize}) {
  const scaleCeiling=()=>Math.min(devicePixelRatio,high?1.65:1.3,
    Math.sqrt((high?3600000:2500000)/Math.max(1,innerWidth*innerHeight)));
  const readout=document.createElement('output');
  readout.id='perf-readout'; readout.hidden=true;
  readout.setAttribute('aria-label','渲染帧率');
  readout.setAttribute('aria-live','off');
  document.getElementById('game-ui').append(readout);
  function toggle() {
    try { readout.hidden=localStorage.getItem('mist-show-fps')!=='on'; } catch { readout.hidden=true; }
  }
  toggle(); window.addEventListener('mist-fps-change',toggle);
  let frames=0,seconds=0,slow=0,fast=0,level=1;
  function apply() {
    // At sustained high load trade MSAA for detail, restore only at full quality.
    if(high && (level<=.8||level===1))post.setMultisampling(level===1);
    const pixelRatio=scaleCeiling()*(.64+.36*level);
    if(Math.abs(renderer.getPixelRatio()-pixelRatio)>.015) {renderer.setPixelRatio(pixelRatio);resize();}
    world.setVegetation(.34+.66*level);
  }
  apply();window.addEventListener('resize',apply);
  return {
    reset(){frames=0;seconds=0;slow=0;fast=0;},
    frame(dt){
      if(dt<=0)return;
      frames++;seconds+=dt;
      if(seconds<1.2)return;
      const fps=frames/seconds;
      if(!readout.hidden)readout.textContent=Math.round(fps)+' FPS';
      slow=fps<52?slow+1:0; fast=fps>57?fast+1:0;
      if(slow>=2 && level>0){level=Math.max(0,level-(fps<32?.4:.2));slow=0;apply();}
      else if(fast>=6 && level<1){level=Math.min(1,level+.14);fast=0;apply();}
      frames=seconds=0;
    }
  };
}
