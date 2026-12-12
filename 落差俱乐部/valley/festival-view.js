// One permanent suspension footbridge over the new pass. Temporary flags and
// flight hoops live in fixed pools so changing events never creates meshes.
(() => {
  'use strict';
  function viaduct(T,t,scene,sky){
    const z=1800,x=t.westX(z),bed=t.getHeight(x,z),deck=bed+62;
    const parts=[],u=new T.Vector3(0,1,0),axis=u.clone(),mid=u.clone(),q=new T.Quaternion(),scale=u.clone();
    const orange=0xb35332,iron=0x293d44,rail=0x60747a,snow=0xcbdce3;
    function beam(ax,ay,az,bx,by,bz,w,d,ink){
      axis.set(bx-ax,by-ay,bz-az);
      scale.set(w,axis.length(),d);
      q.setFromUnitVectors(u,axis.normalize());
      mid.set((ax+bx)/2,(ay+by)/2,(az+bz)/2);
      parts.push({matrix:new T.Matrix4().compose(mid,q,scale),ink});
    }
    for(let side of [-1,1]){
      const a=x+side*42;
      for(let e of [-1,1]){
        const b=z+e*2.35;
        beam(a,t.getHeight(a,b)-4,b,a,deck+15,b,1,1,orange);
        beam(a,deck+14,b,a+side*25,t.getHeight(a+side*25,b),b,.26,.25,iron);
        beam(a,deck+14.2,b,a,deck+15,b,1.4,1.4,snow);
      }
      for(let j=0;j<4;j++)beam(a,deck-3+j*5,z-2.35,a,deck-3+j*5,z+2.35,.56,.52,orange);
    }
    for(let side of [-1,1]){
      const b=z+side*2.05;
      beam(x-55,deck-1.65,b,x+55,deck-1.65,b,.45,.45,iron);
      beam(x-55,deck+1.3,b,x+55,deck+1.3,b,.18,.18,orange);
      const curve=a=>deck+3.4+10.9*(a/42)**2;
      for(let i=-54;i<54;i+=3){
        beam(x+i,deck-1.6,b,x+i+1.5,deck,b,.19,.17,rail);
        beam(x+i+1.5,deck,b,x+i+3,deck-1.6,b,.19,.17,rail);
        beam(x+i,deck,b,x+i,deck+1.3,b,.12,.12,orange);
        if(i>=-42&&i<42){
          beam(x+i,curve(i),b,x+i+3,curve(i+3),b,.28,.25,iron);
          beam(x+i,deck,b,x+i,curve(i),b,.09,.09,rail);
        }
      }
    }
    beam(x-56,deck-.22,z,x+56,deck-.22,z,.48,4.35,iron);
    beam(x-56,deck+.12,z,x+56,deck+.12,z,.2,4.2,snow);
    const mat=new T.MeshStandardMaterial({roughness:.72});sky.applyMaterial(mat);
    const bridge=new T.InstancedMesh(new T.BoxGeometry(),mat,parts.length);
    const color=new T.Color();
    parts.forEach(({matrix,ink},i)=>{bridge.setMatrixAt(i,matrix);bridge.setColorAt(i,color.setHex(ink))});
    bridge.receiveShadow=bridge.castShadow=true;bridge.name='风切峡 · 吊桥';scene.add(bridge);
    return bridge;
  }
  function create(T,t,scene,sky,relief,season){
    const bridge=viaduct(T,t,scene,sky);
    const rival=ValleySkier.create(T);
    rival.applyAppearance({outfit:'retro',ski:'glacier',bike:'copper',snowboard:'ibex',skate:'sawmill',accessory:false});
    rival.root.traverse(o=>{if(o.isMesh)for(const m of [].concat(o.material))sky.applyMaterial(m)});
    rival.root.visible=false;scene.add(rival.root);
    const flags=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.78}),40);
    const strips=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({toneMapped:false}),80);
    const rings=new T.InstancedMesh(new T.RingGeometry(.944,1,64),new T.MeshBasicMaterial({side:T.DoubleSide,toneMapped:false}),10);
    const ticks=new T.InstancedMesh(new T.RingGeometry(.862,.974,6,1,-.08,.16),new T.MeshBasicMaterial({side:T.DoubleSide,toneMapped:false}),40);
    for(const obj of [flags,strips,rings,ticks]){
      // Compile with the same instance attributes used by markers during a race.
      obj.setColorAt(0,new T.Color(0xffffff));
      obj.visible=false;obj.frustumCulled=false;obj.count=0;obj.name='巡回赛 · 赛标';scene.add(obj);
    }
    const temp=new T.Object3D(),color=new T.Color(),p=new T.Vector3(),other={};
    let last=null,gate=-1;
    function put(batch,x,y,z,sx,sy,sz,ink,roll=0){
      temp.position.set(x,y,z);temp.scale.set(sx,sy,sz);temp.rotation.set(0,0,roll);temp.updateMatrix();
      batch.setMatrixAt(batch.count,temp.matrix);batch.setColorAt(batch.count++,color.setHex(ink));
    }
    function markers(run){
      for(const obj of [flags,strips,rings,ticks])obj.count=0;
      if(run)for(let i=run.gate;i<run.route.points.length;i++){
        const g=run.route.points[i],current=i===run.gate,finish=i===run.route.points.length-1;
        const ink=run.route.id==='slalom'?(current?0x0076bb:0x377d94):current?0xf35620:0xb66537;
        if(g.alt){
          const y=t.getHeight(g.x,g.z)+g.alt;
          put(rings,g.x,y,g.z,g.width,g.width,1,current?0xffad42:0x7bb8c5);
          for(let k=0;k<4;k++)put(ticks,g.x,y,g.z,g.width,g.width,1,0xfff8e7,k*Math.PI/2);
        }else for(let side of [-1,1]){
          const x=g.x+side*g.width,y=t.getHeight(x,g.z)+relief(x,g.z);
          const h=run.route.gear==='bike'?3.7:finish?6.3:4.8;
          put(flags,x,y+h*.45,g.z,.12,h*1.25,.13,0x263e42);
          put(strips,x+side*.41,y+h*.67,g.z,.86,h*.72,.064,ink);
          put(strips,x+side*.41,y+h*.88,g.z+.066,.86,.28,.07,0xfff8ed,side*.33);
        }
      }
      for(const obj of [flags,strips,rings,ticks]){
        obj.visible=obj.count>0;
        obj.instanceMatrix.needsUpdate=true;
        if(obj.instanceColor)obj.instanceColor.needsUpdate=true;
      }
    }
    function update(s,dt,hide){
      bridge.visible=s.position.x<250&&s.position.z>500;
      const r=hide?null:season.run;
      if(last!==r||gate!==r?.gate){
        if(last!==r)rival.reset();
        markers(r);last=r;gate=r?.gate;
      }
      const opponent=r?.rival;
      rival.root.visible=!!opponent&&!r.rivalTime&&Math.abs(s.position.z-opponent.position.z)<190;
      if(rival.root.visible){
        Object.assign(other,opponent);p.copy(opponent.position);
        if(opponent.grounded)p.y+=relief(p.x,p.z);
        other.position=p;other.pushHeld=true;
        rival.setAtmosphere(sky.info);rival.update(other,t,dt);
      }
    }
    return {update};
  }
  globalThis.ValleyFestivalView={create};
})();
