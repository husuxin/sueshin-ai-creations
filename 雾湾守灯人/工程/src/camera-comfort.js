export function getChoice(key,fallback) {
  try { return localStorage.getItem(key) ?? sessionStorage.getItem(key) ?? fallback; }
  catch { return fallback; }
}

export function saveChoice(key,value) {
  try { localStorage.setItem(key,value); } catch {
    try { sessionStorage.setItem(key,value); } catch {}
  }
}

export function readLookSpeed() {
  const n=Number(getChoice('mist-look-speed','.9'));
  return Number.isFinite(n) ? Math.max(.45,Math.min(1.6,n)) : .9;
}

export const reducedCamera=()=>getChoice('mist-steady','off')==='on';

// Filter angular velocity, not per-frame distance. Decay the tail promptly on
// release so aiming at a small target doesn't require a corrective turn.
export function createLookFilter() {
  let vx=0,vy=0;
  return {
    reset(){vx=vy=0;},
    apply(look,dt,speed,steady) {
      if(dt<=0){look.x=look.y=0;return;}
      const magnitude=Math.hypot(look.x,look.y);
      const gain=Math.min(.52*speed/dt,(steady?1.65:2.35)/Math.max(1e-6,magnitude));
      const blend=1-Math.exp(-dt/(magnitude?(steady?.061:.029):.014));
      vx+=(look.x*gain-vx)*blend;
      vy+=(look.y*gain-vy)*blend;
      look.x=vx*dt;
      look.y=vy*dt;
    }
  };
}
