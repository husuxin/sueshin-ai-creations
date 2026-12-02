// Each part of the flock, including its frozen status, is drawn in a shared batch.
import * as T from 'three';
const TYPE_COLORS=[0x49364e,0x38606f,0x5f3a64], EYES=[0xffad69,0x7de8fa,0xff89cc];
function mantle(){
  const geometry=new T.LatheGeometry([[0,-.58],[.36,-.54],[.25,-.10],[.34,.13],[.19,.27],[0,.28]].map(p=>new T.Vector2(...p)),12);
  const p=geometry.attributes.position;
  for(let i=0;i<p.count;i++)if(p.getY(i)<-.32){
    const a=Math.atan2(p.getZ(i),p.getX(i));
    p.setY(i,p.getY(i)-.11*(1+Math.cos(a*6)));
  }
  geometry.computeVertexNormals();return geometry;
}
export function createWispFlight(scene,capacity){
  const pose=new T.Object3D(), paint=new T.Color();
  function batch(geo,mat,n){
    const m=new T.InstancedMesh(geo,mat,n);m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.frustumCulled=false;m.count=0;scene.add(m);return m;
  }
  const fabric=new T.MeshStandardMaterial({roughness:.74,flatShading:true,side:T.DoubleSide,emissive:0x26182d,emissiveIntensity:.64});
  const robe=batch(mantle(),fabric,capacity), hood=batch(new T.OctahedronGeometry(1,0),fabric,capacity);
  const fins=batch(new T.OctahedronGeometry(1,0),fabric,capacity*2);
  const lens=batch(new T.OctahedronGeometry(1,0),new T.MeshBasicMaterial({color:0xffffff}),capacity);
  const ice=batch(new T.OctahedronGeometry(1),new T.MeshStandardMaterial({
    color:0xffffff,emissive:0x38627f,roughness:.24,flatShading:true
  }),capacity*4);
  function stamp(mesh,index,x,y,z,sx,sy,sz,ax,ay,az,col){
    pose.position.set(x,y,z);pose.scale.set(sx,sy,sz);pose.rotation.set(ax,ay,az,'YXZ');pose.updateMatrix();
    mesh.setMatrixAt(index,pose.matrix);mesh.setColorAt(index,paint.setHex(col));
  }
  return function render(enemies,t){
    let i=0, crystals=0;
    for(const e of enemies){
      if(e.dead)continue;
      const yaw=e.heading,s=Math.sin(yaw),c=Math.cos(yaw),scale=e.size;
      const frozen=e.frozen>0;
      const body=e.flash>0?0xd5cce3:frozen?0x98cfec:e.slow>0?0x64c4d6:e.wet>0?0x387879:TYPE_COLORS[e.kind];
      const face=e.flash>0?0xffffee:e.wet>0?0x78ffed:EYES[e.kind];
      const y=e.y+(frozen?0:Math.sin(3*t+e.seed)*.09);
      const flap=frozen?0:Math.sin(t*(e.kind===1?8:4)+e.seed);
      if(frozen) {
        for(let j=0;j<4;j++) {
          const angle=e.seed+j*Math.PI/2, height=(j%2?.52:.67)*scale;
          stamp(ice,crystals++,e.x+Math.cos(angle)*.34*scale,y-.17*scale,e.z+Math.sin(angle)*.34*scale,
            .11*scale,height,.14*scale,-.21*Math.sin(angle),angle,.21*Math.cos(angle),j%2?0x9ad9f1:0xcaefff);
        }
      }
      stamp(robe,i,e.x,y,e.z,scale,scale,scale,0,yaw,.08*flap,body);
      stamp(hood,i,e.x,y+.39*scale,e.z,.30*scale,.41*scale,.33*scale,.11,yaw,0,body);
      stamp(lens,i,e.x+s*.255*scale,y+.37*scale,e.z+c*.255*scale,.205*scale,.10*scale,.106*scale,0,yaw,0,face);
      for(let side=-1;side<=1;side+=2){
        const width=(e.kind===1?.53:.35)*scale;
        stamp(fins,2*i+(side+1)/2,e.x+side*c*width,y+.18*scale,e.z-side*s*width,.13*scale,(e.kind===2?.66:.50)*scale,.12*scale,.13,yaw,side*(.6+flap*.21),e.kind===2?0xb68788:body);
      }
      i++;
    }
    ice.count=crystals;ice.visible=crystals>0;
    if(crystals){ice.instanceMatrix.needsUpdate=true;ice.instanceColor.needsUpdate=true;}
    for(const m of [robe,hood,fins,lens]){m.count=m===fins?i*2:i;m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;}
  };
}

// Short-lived electric filaments are drawn together, including branches across several wet enemies.
export function createChainLight(scene){
  const paths=[],positions=new Float32Array(8*12*2*3),g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage));
  const mesh=new T.LineSegments(g,new T.LineBasicMaterial({color:0xcffaff,transparent:true,depthWrite:false}));
  mesh.frustumCulled=false;mesh.renderOrder=5;mesh.visible=false;scene.add(mesh);
  return {
    clear(){paths.length=0;mesh.visible=false;},
    add(a,b){if(paths.length>=8)paths.shift();paths.push({a:[a.x,a.y,a.z],b:[b.x,b.y,b.z],life:.24});},
    update(dt){
      let i=0,alpha=0;
      for(let j=paths.length-1;j>=0;j--){
        const p=paths[j];p.life-=dt;if(p.life<=0){paths.splice(j,1);continue;}alpha=Math.max(alpha,p.life);
        let last=p.a;
        for(let k=1;k<=6;k++){
          const u=k/6,amp=.19*Math.sin(u*Math.PI);
          const next=p.b.map((v,axis)=>p.a[axis]+(v-p.a[axis])*u+amp*Math.sin((k+j+1)*(axis+5)*1.7));
          positions.set(last,i);positions.set(next,i+3);i+=6;last=next;
        }
      }
      mesh.visible=i>0;if(!i)return;
      mesh.material.opacity=Math.min(1,alpha*6);g.setDrawRange(0,i/3);g.attributes.position.needsUpdate=true;
    }
  };
}

// Short ice fragments use one draw call. Steam uses the same pooled mist used by
// the harbour, so a reaction in a packed wave doesn't create emitters per foe.
export function createReactionFX(scene,fx) {
  const capacity=54;
  const shard=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshStandardMaterial({
    color:0xa4dff9,emissive:0x477993,flatShading:true,roughness:.2
  }),capacity);
  const pieces=Array.from({length:capacity},()=>({
    life:0,total:0,x:0,y:0,z:0,dx:0,dy:0,dz:0,spin:0,angle:0,width:0
  }));
  let cursor=0;
  const pose=new T.Object3D();
  shard.frustumCulled=false;shard.visible=false;shard.count=0;
  shard.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(shard);

  function burst(key,p) {
    if(key==='shatter') {
      for(let j=0;j<18;j++) {
        const piece=pieces[cursor];cursor=(cursor+1)%capacity;
        const a=j*2.4+Math.random()*.2, spread=2.1+3.7*Math.random();
        piece.x=p.x+Math.cos(a)*.25;piece.y=p.y+.15;piece.z=p.z+Math.sin(a)*.25;
        piece.dx=Math.cos(a)*spread;piece.dz=Math.sin(a)*spread;piece.dy=.5+2.5*Math.random();
        piece.total=piece.life=.43+.24*Math.random();
        piece.spin=2+Math.random()*6;piece.angle=a;piece.width=.035+Math.random()*.035;
      }
      return;
    }
    const steam=key==='steam';
    for(let j=0;j<(steam?22:12);j++) {
      const a=j*2.4,r=.26+(j%3)*.15,speed=steam?2.7:1.1;
      fx.spawn({kind:steam?2:3,x:p.x+Math.cos(a)*r,y:p.y+.12,z:p.z+Math.sin(a)*r,
        vx:Math.cos(a)*speed,vy:steam?1.1+j%4*.46:.4+j%3*.5,vz:Math.sin(a)*speed,
        life:steam?.78+(j%4)*.1:.48,drag:steam?1.05:.25,wind:steam?.35:0,
        size:steam?[.34,1.2]:[.13,.04],colour:steam?[.97,.92,.83]:[.58,.92,1],alpha:steam?.70:.9});
    }
  }
  function update(dt) {
    let count=0;
    for(const piece of pieces) {
      if(piece.life<=0) continue;
      piece.life-=dt;if(piece.life<=0) continue;
      piece.dy-=9.81*dt;piece.x+=piece.dx*dt;piece.y+=piece.dy*dt;piece.z+=piece.dz*dt;
      piece.angle+=piece.spin*dt;
      pose.position.set(piece.x,piece.y,piece.z);
      pose.rotation.set(piece.angle,piece.angle*.55,piece.angle*.8);
      const width=piece.width*Math.min(1,4*piece.life/piece.total);
      pose.scale.set(width,width*3.6,width*.78);pose.updateMatrix();
      shard.setMatrixAt(count++,pose.matrix);
    }
    shard.visible=count>0;shard.count=count;
    if(count) shard.instanceMatrix.needsUpdate=true;
  }
  function clear() {
    for(const p of pieces)p.life=0;
    shard.visible=false;shard.count=0;
  }
  return {burst,update,clear};
}
