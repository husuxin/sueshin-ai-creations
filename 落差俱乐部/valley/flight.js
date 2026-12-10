// Lift is perpendicular to the flight path. Diving trades altitude for airspeed,
// flaring redirects existing kinetic energy, and induced drag limits the climb.
(() => {
  'use strict';
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const follow=(a,b,k,dt)=>a+(b-a)*(-Math.expm1(-k*dt));
  function edgeDistance(x,y,z,dx,dy,dz){
    const t=clamp((x*dx+y*dy+z*dz)/(dx*dx+dy*dy+dz*dz),0,1);
    return (x-t*dx)**2+(y-t*dy)**2+(z-t*dz)**2;
  }
  // The closest point on a triangle lies on its plane projection or on an
  // edge. Check only grid cells whose bounding boxes touch the scoring sphere.
  function rockDistance(grid,p,vertical){
    if(!grid)return vertical;
    const {spacing:d,min:minX,minZ,segments,segmentsZ,heights}=grid,stride=segments+1;
    let best=vertical*vertical;
    const x0=Math.max(0,Math.floor((p.x-8-minX)/d)),x1=Math.min(segments-1,Math.floor((p.x+8-minX)/d));
    const z0=Math.max(0,Math.floor((p.z-8-minZ)/d)),z1=Math.min(segmentsZ-1,Math.floor((p.z+8-minZ)/d));
    for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
      const k=j*stride+i,a=heights[k],b=heights[k+1],c=heights[k+stride],e=heights[k+stride+1];
      if(p.y-Math.max(a,b,c,e)>8)continue;
      const x=p.x-minX-i*d,z=p.z-minZ-j*d,y=p.y-a;
      for(let side=0;side<2;side++){
        const gx=(side?e-c:b-a)/d,gz=(side?c-a:e-b)/d;
        const h=y-gx*x-gz*z,inv=1/(1+gx*gx+gz*gz),u=x+h*gx*inv,v=z+h*gz*inv;
        if(u>=0&&v>=0&&u<=d&&v<=d&&(side?v>=u:u>=v))best=Math.min(best,h*h*inv);
      }
      best=Math.min(best,edgeDistance(x,y,z,d,b-a,0),edgeDistance(x,y,z,0,c-a,d),
        edgeDistance(x,y,z,d,e-a,d),edgeDistance(x-d,p.y-b,z,0,e-b,d),edgeDistance(x,p.y-c,z-d,d,e-c,0));
    }
    return Math.sqrt(best);
  }
  function create(terrain){
    const grid=terrain.getMeshData?.();
    let canopy=()=>Infinity;
    function allowed(s){
      const p=s.position,ground=terrain.getHeight(p.x,p.z);
      if(!s.grounded)return p.y-ground>=3;
      if(terrain.peaks?.some(k=>Math.hypot(k.x-p.x,k.z-p.z)<48))return true;
      return ground-terrain.getHeight(p.x+12*Math.sin(s.heading),p.z-12*Math.cos(s.heading))>7;
    }
    function launch(s,previous){
      s.returnGear=previous;s.flyChain=0;s.flyCredit=0;s.flyAward=0;s.proximity=0;
      if(s.grounded){
        // A running exit only at a launch site. An in-air deployment never adds an impulse.
        s.velocity.x+=Math.sin(s.heading)*15;s.velocity.z-=Math.cos(s.heading)*15;
        s.velocity.y+=7.8;
      }
      s.speed=Math.hypot(s.velocity.x,s.velocity.y,s.velocity.z);s.pitch=Math.atan2(s.velocity.y,Math.hypot(s.velocity.x,s.velocity.z));
      s.airTrick=false;s.airAxis=s.airFlipRate=s.airFlip=0;s.grounded=false;s.airtime=0;
      s.airOriginY=s.position.y;s.flightGrace=s.position.y-terrain.getHeight(s.position.x,s.position.z)<.45?.42:0;s.lean=0;
    }
    function step(s,input,dt){
      const p=s.position,v=s.velocity,fore=clamp(input.fore||0,-1,1);
      s.lean=follow(s.lean,clamp(input.steer||0,-1,1)*1.10,2.9,dt);
      s.fore=follow(s.fore,fore,3.8,dt);
      const speed=Math.max(.2,Math.hypot(v.x,v.y,v.z)),horizontal=Math.hypot(v.x,v.z);
      const hx=horizontal>.05?v.x/horizontal:Math.sin(s.heading),hz=horizontal>.05?v.z/horizontal:-Math.cos(s.heading);
      const loading=clamp(.0117*speed*speed*(1-.68*s.fore),0,27);
      const lift=loading*Math.cos(s.lean),turn=loading*Math.sin(s.lean);
      const drag=.0023*speed*speed+.012*loading*loading/Math.max(1,speed*.13);
      const tangent=-lift*v.y/speed;
      v.x+=(hx*tangent-hz*turn-v.x/speed*drag)*dt;
      v.z+=(hz*tangent+hx*turn-v.z/speed*drag)*dt;
      v.y+=(lift*horizontal/speed-9.81-v.y/speed*drag)*dt;
      p.x+=v.x*dt;p.y+=v.y*dt;p.z+=v.z*dt;
      s.heading=Math.atan2(v.x,-v.z);s.pitch=Math.atan2(v.y,Math.hypot(v.x,v.z));
      s.airtime+=dt;s.flightGrace-=dt;s.speed=Math.hypot(v.x,v.y,v.z);
      terrain.getNormal(p.x,p.z,s.normal);
      const floor=terrain.getHeight(p.x,p.z);
      const vertical=p.y-floor;
      const surface=vertical<=0?vertical:grid?rockDistance(grid,p,vertical):vertical*s.normal.y,crown=canopy(p);
      const clearance=Math.min(surface,crown);s.clearance=Math.max(0,clearance);
      s.slope=Math.acos(clamp(s.normal.y,0,1))*180/Math.PI;
      s.surface=terrain.getSurfaceType(p.x,p.z);
      s.proximity=s.speed>=17&&clearance>=2&&clearance<=8?(9-clearance)/7:0;
      s.flyChain=s.proximity?s.flyChain+dt:0;
      s.flyCredit+=s.proximity*s.speed*(1+Math.min(4,s.flyChain*.42))*dt;
      s.flyAward=Math.floor(s.flyCredit);s.flyCredit-=s.flyAward;
      const outside=p.x<terrain.min||p.x>terrain.max||p.z<terrain.minZ||p.z>terrain.maxZ;
      if((s.flightGrace<=0&&(surface<=.38||crown<.29))||outside){
        p.x=clamp(p.x,terrain.min,terrain.max);p.z=clamp(p.z,terrain.minZ??terrain.min,terrain.maxZ??terrain.max);
        const groundHit=surface<=.38||outside;
        if(groundHit)p.y=terrain.getHeight(p.x,p.z);
        s.lastNormalImpact=Math.max(5,-v.y,s.speed*.38);s.lastAirtime=s.airtime;s.airtime=0;
        s.lastLanding='crash';s.landingCount++;s.impact=1;s.stumble=1;s.grounded=groundHit;
        v.x*=.22;v.z*=.22;v.y=groundHit?0:Math.min(0,v.y*.22);
        return true;
      }
      return false;
    }
    return {allowed,launch,step,setCanopy(fn){canopy=fn}};
  }
  globalThis.ValleyFlight={create};
})();
