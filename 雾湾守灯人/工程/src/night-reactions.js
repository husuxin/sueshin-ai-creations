// An apparition can hold one reaction material. Ice takes priority over water:
// pouring water on an ice cage cannot queue steam or lightning inside it.
export function soakWisp(wisp){
  if(!wisp.dead && wisp.frozen<=0)wisp.wet=6;
}
export function freezeWisp(wisp){
  if(wisp.dead||wisp.frozen>0||wisp.wet<=0)return false;
  wisp.wet=0;
  wisp.frozen=2.2;
  return true;
}

// Snapshot the carriers before damage or knockback moves them. Overlapping bursts
// contribute once per victim at the distance of their nearest original carrier.
// Secondary victims never ignite another burst in the same cast.
const BURSTS={
  steam:{material:'wet',radius:4.7,damage:.75,push:3.7},
  shatter:{material:'frozen',radius:5.3,damage:1.28,push:1.25},
};
export function prepareBurst(kind,direct,enemies){
  const spec=BURSTS[kind];
  const carriers=direct.filter(e=>!e.dead&&e[spec.material]>0);
  const splash=new Map();
  if(!carriers.length)return {carriers,splash};
  for(const e of carriers)e[spec.material]=0;
  for(const e of enemies){
    if(e.dead)continue;
    let nearest=null,min=spec.radius;
    for(const source of carriers){
      const d=Math.hypot(source.x-e.x,source.z-e.z);
      if(d<min){nearest=source;min=d;}
    }
    if(nearest){
      const gain=1-.40*min/spec.radius;
      splash.set(e,{x:nearest.x,z:nearest.z,damage:spec.damage*gain,push:spec.push*gain});
    }
  }
  return {carriers,splash};
}

// A wet hit discharges its coating. Dry and frozen targets cannot relay the arc.
// Visit every marked apparition at most once, even if a closing loop is possible.
export function traceLightning(impact,enemies){
  let first=null,dist=3.6;
  for(const e of enemies){
    const gap=Math.hypot(e.x-impact.x,e.z-impact.z);
    if(!e.dead&&gap<dist){first=e;dist=gap;}
  }
  if(!first)return {targets:[],conducting:false};
  const targets=[first],conducting=first.wet>0&&first.frozen<=0;
  if(conducting){
    first.wet=0;
    let prev=first;
    while(targets.length<9){
      let next=null,best=6.3;
      for(const e of enemies){
        if(e.dead||e.wet<=0||e.frozen>0)continue;
        const gap=Math.hypot(e.x-prev.x,e.z-prev.z);
        if(gap<best){next=e;best=gap;}
      }
      if(!next)break;
      next.wet=0;targets.push(next);prev=next;
    }
  }
  return {targets,conducting};
}
