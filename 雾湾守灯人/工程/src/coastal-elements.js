import * as T from 'three';

const WATER = [.18,.76,.94], STATIC = [.78,.68,1], SHALE = [.79,.62,.4];
const radius = 2.25;
export function createCoastalElements({scene,world,fire,fx}) {
  const patches=[], stairs=[], strikes=[];
  const puddleGeo=new T.CircleGeometry(1,32).rotateX(-Math.PI/2);
  const rippleGeo=new T.RingGeometry(.86,.91,44).rotateX(-Math.PI/2);
  const shale=new T.MeshStandardMaterial({color:0x78695d,emissive:0x373239,flatShading:true,roughness:.8});
  const seam=new T.MeshBasicMaterial({color:0xe4bc85});
  const slab=new T.CylinderGeometry(1,1.08,1,8);
  const centre=new T.Vector3(), direction=new T.Vector3();
  const surface=(x,z)=>Math.max(world.water,world.ground(x,z));
  const wetAt=(x,z)=>patches.find(p=>Math.hypot(x-p.position.x,z-p.position.z)<=radius);
  const up=new T.Vector3(0,1,0), slope=new T.Vector3();
  function fitPuddle(patch,dt) {
    const p=patch.position;
    slope.set((surface(p.x-.18,p.z)-surface(p.x+.18,p.z))/.36,1,(surface(p.x,p.z-.18)-surface(p.x,p.z+.18))/.36).normalize();
    const nx=p.x+slope.x*dt*1.25, nz=p.z+slope.z*dt*1.25;
    if(surface(nx,nz)<=surface(p.x,p.z)) {p.x=nx;p.z=nz;}
    p.y=surface(p.x,p.z)+.046;
    patch.quaternion.setFromUnitVectors(up,slope);
  }
  const onWater=(x,z)=>world.ground(x,z)<world.water;
  function connected(from,to) {
    const count=Math.ceil(Math.hypot(to.x-from.x,to.z-from.z)/.42);
    for(let i=1;i<=count;i++) {
      const f=i/count,x=from.x+(to.x-from.x)*f,z=from.z+(to.z-from.z)*f;
      if(!wetAt(x,z)&&!onWater(x,z)) return false;
    }
    return true;
  }
  const last={seq:0,key:null,point:new T.Vector3(),chains:0};
  function record(key,p,chains=0) { last.seq++;last.key=key;last.point.copy(p);last.chains=chains; }
  function retireWet(patch) {
    scene.remove(patch);
    patch.children.forEach(child=>child.material.dispose());
  }
  function wet(point,first) {
    if(first)world.ripple?.(point);
    let patch=wetAt(point.x,point.z);
    if(!patch) {
      if(patches.length===8) retireWet(patches.shift());
      patch=new T.Group();
      const fill=new T.MeshBasicMaterial({color:0x328ea6,transparent:true,depthWrite:false,opacity:.36,polygonOffset:true,polygonOffsetFactor:-2});
      const outline=new T.MeshBasicMaterial({color:0x8adbdc,transparent:true,depthWrite:false,opacity:.55});
      patch.add(new T.Mesh(puddleGeo,fill),new T.Mesh(rippleGeo,outline));
      patch.position.copy(point); fitPuddle(patch,0);
      patch.userData.flow=0;
      scene.add(patch);patches.push(patch);
    }
    patch.userData.life=10;
    fire.soak(point.x,point.z,radius);
    if(first) record('water',point);
  }
  function splash(p,colour,n,kind=3) {
    for(let i=0;i<n;i++){
      const angle=Math.random()*Math.PI*2, speed=.4+Math.random()*2.3;
      fx.spawn({kind,x:p.x,y:p.y+.09,z:p.z,vx:speed*Math.cos(angle),vy:.8+Math.random()*2.1,vz:speed*Math.sin(angle),
        grav:-4,life:.4+Math.random()*.4,size:[.09,.025],colour,alpha:.86});
    }
  }
  function arc(a,b,branch=false) {
    const points=[], count=branch?8:15, jitter=Math.min(.47,a.distanceTo(b)*.055);
    for(let i=0;i<=count;i++) {
      const v=a.clone().lerp(b,i/count), bend=Math.sin(Math.PI*i/count);
      v.x+=(Math.random()-.5)*jitter*2*bend;
      v.y+=(Math.random()-.35)*jitter*2*bend + (branch?.35:0)*bend;
      v.z+=(Math.random()-.5)*jitter*2*bend; points.push(v);
    }
    const path=new T.CurvePath();
    points.slice(1).forEach((p,i)=>path.add(new T.LineCurve3(points[i],p)));
    const mesh=new T.Mesh(new T.TubeGeometry(path,count*3,branch?.034:.048,5,false),
      new T.MeshBasicMaterial({color:branch?0xb7bdff:0xe5e6ff,transparent:true,depthWrite:false}));
    mesh.userData.life=.25;scene.add(mesh);strikes.push(mesh);
  }
  function strike(point,tip) {
    world.ripple?.(point);
    arc(tip,point);
    splash(point,STATIC,20);
    let chains=0;
    if(wetAt(point.x,point.z)||onWater(point.x,point.z)) {
      const candidates=[];
      for(const patch of patches) {
        const p=patch.position;
        if(p.distanceToSquared(point)<70 && p.distanceToSquared(point)>1 && connected(point,p)) candidates.push(p.clone());
      }
      // Conduct through the nearby wet surface, and jolt trees rooted in it.
      for(const tree of world.trees) {
        if(!tree||tree.down||Math.hypot(tree.x-point.x,tree.z-point.z)>8) continue;
        if(!connected(point,tree)) continue;
        candidates.push(new T.Vector3(tree.x,tree.y+.8,tree.z));tree.shake=1;
      }
      for(let i=0;candidates.length<3&&i<8;i++) {
        const angle=i*Math.PI/4+.25, x=point.x+Math.cos(angle)*1.85,z=point.z+Math.sin(angle)*1.85;
        if(connected(point,{x,z})) candidates.push(new T.Vector3(x,surface(x,z)+.19,z));
      }
      for(const p of candidates.slice(0,3)) {arc(point,p,true);splash(p,STATIC,8);chains++;}
    }
    record('lightning',point,chains);
  }
  const walk=world.walk.bind(world);
  world.walk=(x,z,y)=>{
    let level=walk(x,z,y);
    for(const steps of stairs) {
      const dx=x-steps.position.x,dz=z-steps.position.z;
      const across=dx*steps.userData.cos-dz*steps.userData.sin,along=dx*steps.userData.sin+dz*steps.userData.cos;
      // Match the octagonal top face, including the overlap between slabs.
      for(let i=0;i<3;i++) {
        const px=Math.abs(across)/1.42,pz=Math.abs(along-(i+.5)*1.05)/.79;
        if(Math.max(px,pz)+(Math.SQRT2-1)*Math.min(px,pz)>1) continue;
        const top=steps.position.y+steps.userData.tops[i]*steps.scale.y;
        if(y===undefined||top<=y+.78) level=Math.max(level,top);
      }
    }
    return level;
  };
  function raise(point,yaw) {
    if(stairs.length===3)scene.remove(stairs.shift());
    const g=new T.Group(), cos=Math.cos(yaw),sin=Math.sin(yaw);
    const y=surface(point.x,point.z);
    g.rotation.y=yaw; g.position.set(point.x,y,point.z);
    Object.assign(g.userData,{cos,sin,tops:[],age:0});
    for(let i=0;i<3;i++) {
      const z=(i+.5)*1.05;
      const height=Math.max(.25,surface(point.x+sin*z,point.z+cos*z)-y+.46+i*.44);
      g.userData.tops.push(height);
      const rock=new T.Mesh(slab,shale);rock.scale.set(1.42,height+.5,.79);rock.position.set(0,(height-.5)/2,z);
      const vein=new T.Mesh(slab,seam);vein.scale.set(1.44,.022,.8);vein.position.set(0,height-.16,z);
      g.add(rock,vein);
    }
    g.scale.y=.03;scene.add(g);stairs.push(g);splash(point,SHALE,23,1);record('stone',point);
  }
  function tick(dt) {
    for(let i=patches.length-1;i>=0;i--) {
      const p=patches[i];p.userData.life-=dt;
      if(p.userData.life<=0) { retireWet(p);patches.splice(i,1);continue; }
      p.userData.flow+=dt;
      if(p.userData.flow>=.16) {fitPuddle(p,p.userData.flow);p.userData.flow=0;}
      p.userData.wave=((p.userData.wave??0)+dt*.8)%1;
      p.scale.setScalar(radius*Math.min(1,p.userData.life));
      p.children[1].scale.setScalar(.18+.84*p.userData.wave);
      p.children[1].material.opacity=(1-p.userData.wave)*.65;
    }
    for(let i=stairs.length-1;i>=0;i--) {
      const g=stairs[i];g.userData.age+=dt;
      if(g.userData.age>=24){scene.remove(g);stairs.splice(i,1);continue;}
      g.scale.y=T.MathUtils.clamp(Math.min(g.userData.age*3,(24-g.userData.age)*1.5),.01,1);
    }
    for(let i=strikes.length-1;i>=0;i--){
      const m=strikes[i];m.userData.life-=dt;m.material.opacity=Math.max(0,m.userData.life*4);
      if(m.userData.life<=0){scene.remove(m);m.geometry.dispose();m.material.dispose();strikes.splice(i,1);}
    }
  }
  function spray(tip,point,dt) {
    const count=dt*82, drops=Math.floor(count)+(Math.random()<count%1?1:0);
    const lift=jetLift(tip.distanceTo(point));
    for(let i=0;i<drops;i++){
      const t=Math.random();
      centre.copy(tip).lerp(point,t);centre.y+=lift*4*t*(1-t);
      direction.copy(point).sub(tip).normalize().multiplyScalar(4);
      fx.spawn({kind:3,x:centre.x+fx.rnd(.09),y:centre.y,z:centre.z+fx.rnd(.09),vx:direction.x,vy:direction.y-.7,vz:direction.z,
        life:.32,size:[.09,.025],colour:WATER});
    }
    if(Math.random()<dt*16)splash(point,WATER,2);
  }
  function reset(){
    for(const p of patches)retireWet(p);
    for(const g of stairs)scene.remove(g);
    for(const m of strikes){scene.remove(m);m.geometry.dispose();m.material.dispose();}
    patches.length=stairs.length=strikes.length=0;last.key=null;
  }
  return {last,wet,strike,raise,spray,tick,reset};
}

// Parabolic jet with an 18 m/s nominal travel speed.
export const jetLift = distance => 9.81*(distance/18)**2/8;
