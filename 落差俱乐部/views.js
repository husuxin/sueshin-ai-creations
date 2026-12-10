/* Camera positions are in metres. Positive look yaw/pitch turn right and up. */
(() => {
  'use strict';
  const T=window.THREE;
  const vertical=new T.Vector3(0,1,0);
  const clamp=(value,lo,hi)=>Math.min(hi,Math.max(lo,value));
  function create(){
    const origin=new T.Vector3(), target=new T.Vector3(), eye=new T.Vector3();
    const arm=new T.Vector3(), offset=new T.Vector3(), pivot=new T.Vector3();
    function apply(camera,rider,v,base){
      const mode=v.cameraMode || 'chase';
      const shooting=v.mode!=='preview' || v.inspectView;
      const helmet=shooting && mode==='helmet';
      rider.setHelmet(Boolean(helmet));
      if(!shooting)return;
      const yaw=base.yaw ?? rider.object.rotation.y;
      const pitch=base.pitch ?? rider.object.rotation.x;
      const pan=clamp(v.lookYaw || 0,-Math.PI,Math.PI);
      const tilt=clamp(v.lookPitch || 0,-1.25,1.13);
      const lean=v.lean || 0;
      if(helmet){
        // The anchor follows the real articulated head. The street deck uses a forward helmet mount
        // to see over the bent front knee. The cycling mount sits above the grips.
        rider.eye(eye);
        const heading=yaw+(v.trick || 0)-lean*.09;
        const street=v.sport==='skate', bike=v.sport==='mtb', board=v.equipment==='snowboard';
        const back=street ? -.17 : bike ? .15 : board ? .12 : .09;
        offset.set(street ? .135 : 0,.028,back).applyAxisAngle(vertical,heading);
        camera.position.copy(eye).add(offset);
        const depression=street ? .62 : bike ? .405 : board ? .42 : .40;
        camera.rotation.set(clamp(pitch-depression+tilt,-1.49,1.43),heading-pan,lean*.046,'YXZ');
        camera.clearViewOffset();
        camera.fov=street?107:bike?102:104;
        camera.updateProjectionMatrix();
        return;
      }
      const side=mode==='side';
      if(!side && !pan && !tilt)return;
      rider.object.getWorldPosition(origin);
      if(side){
        const portrait=camera.aspect<1.15;
        // Move the boom toward the centre of the course as the rider hugs the right edge.
        const width=Math.max(.85,(portrait?1.95:3.0)-Math.max(0,v.x || 0)*.225);
        arm.set(width,portrait?1.78:1.63,portrait?4.1:3.5).applyAxisAngle(vertical,yaw);
        camera.position.copy(origin).add(arm);
        target.set(-.07,.70,portrait?-1.60:-2.15).applyAxisAngle(vertical,yaw).add(origin);
        camera.fov=portrait?66:63;camera.clearViewOffset();camera.updateProjectionMatrix();
      }else{
        // Use a fresh chase transform for each orbit, so a held look input cannot accumulate.
        if(pan)camera.position.copy(base.pos);
        target.copy(base.look);
      }
      if(pan){
        pivot.set(0,1.02,-.08).applyAxisAngle(vertical,yaw).add(origin);
        camera.position.sub(pivot).applyAxisAngle(vertical,-pan).add(pivot);
        target.sub(pivot).applyAxisAngle(vertical,-pan).add(pivot);
      }
      camera.lookAt(target);
      if(tilt)camera.rotateX(tilt);
    }
    return {apply};
  }
  window.RidgeViews={create};
})();
