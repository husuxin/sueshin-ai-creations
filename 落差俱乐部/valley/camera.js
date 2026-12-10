// The chase camera follows momentum through a skid and keeps its horizon through a spin.
(() => {
  'use strict';
  function create(T, terrain, camera) {
    const along=new T.Vector3(), axis=new T.Vector3(), target=new T.Vector3(), desired=new T.Vector3();
    const aim=new T.Vector3(), offset=new T.Vector3();
    let ready=false,bank=0;
    const damp=(dt,rate)=>1-Math.exp(-dt*rate);
    function reset(){ready=false;bank=0;}
    function update(s,dt){
      const p=s.position, v=s.velocity, horizontal=Math.hypot(v.x,v.z);
      if(!ready)along.set(Math.sin(s.heading),0,-Math.cos(s.heading));
      axis.set(Math.sin(s.heading),0,-Math.cos(s.heading));
      if(horizontal>1.2){
        const momentumWeight=s.grounded?Math.min(.91,(horizontal-1.2)/8):1;
        axis.set(axis.x*(1-momentumWeight)+momentumWeight*v.x/horizontal,0,axis.z*(1-momentumWeight)+momentumWeight*v.z/horizontal);
        if(axis.lengthSq()<.001)axis.copy(along);
        axis.normalize();
      }else if(!s.grounded)axis.copy(along);
      along.lerp(axis,ready?damp(dt,s.grounded?4.3:2.4):1).normalize();
      const speed=Math.min(39,horizontal), reach=4.65+speed*.048;
      const x=p.x-along.x*reach,z=p.z-along.z*reach;
      const ground=terrain.getHeight(p.x,p.z);
      const rearHeight=terrain.getHeight(x,z), vertical=Math.max(0,p.y-ground);
      const lift=2.05+speed*.013;
      desired.set(x,Math.max(p.y+lift+.36,rearHeight+lift+vertical*.28),z);
      const advance=3.7+speed*.10;
      const lookX=p.x+along.x*advance,lookZ=p.z+along.z*advance;
      const aheadHeight=terrain.getHeight(lookX,lookZ);
      target.set(lookX,p.y+.91+.72*Math.max(-advance*.60,Math.min(advance*.45,aheadHeight-ground)),lookZ);
      if(!ready){camera.position.copy(desired);aim.copy(target);}
      else{
        // Filter the relative boom, not the skier's world position. Speed never stretches the camera behind them.
        offset.copy(desired).sub(p);
        camera.position.sub(previous).lerp(offset,damp(dt,8.2)).add(p);
        aim.sub(previous).lerp(target.sub(p),damp(dt,8.5)).add(p);
      }
      previous.copy(p);
      camera.position.y=Math.max(camera.position.y,terrain.getHeight(camera.position.x,camera.position.z)+.60);
      // Check the boom over convex ridges where elevating the endpoint alone can hide the skier.
      for(let i=1;i<5;i++){
        const t=i/5,bx=p.x+(camera.position.x-p.x)*t,bz=p.z+(camera.position.z-p.z)*t;
        const start=p.y+1.15;
        const missing=terrain.getHeight(bx,bz)+.20-(start+(camera.position.y-start)*t);
        if(missing>0)camera.position.y+=missing/t;
      }
      const portrait=camera.aspect<.90, fov=(portrait?65:57)+speed*.17;
      if(Math.abs(fov-camera.fov)>.08){camera.fov=fov;camera.updateProjectionMatrix();}
      const bankTarget=s.grounded?Math.max(-.022,Math.min(.022,-s.lean*.024)):0;
      bank+=(bankTarget-bank)*damp(dt,4);
      camera.up.set(0,1,0);camera.lookAt(aim);camera.rotateZ(bank);ready=true;
    }
    const previous=new T.Vector3();
    return {update,reset};
  }
  globalThis.ValleyCamera={create};
})();
