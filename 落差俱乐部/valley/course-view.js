// Physical fabric gates and the rider of a previous, locally recorded descent.
(() => {
  'use strict';
  function gateSigns(T,routes){
    const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=2**Math.ceil(Math.log2(routes.length*320));
    const ctx=canvas.getContext('2d'),band=160;
    routes.forEach((r,i)=>{
      [false,true].forEach((finish,j)=>{
        const y=(i*2+j)*band;
        ctx.fillStyle='#202a2d';ctx.fillRect(0,y,1024,band);
        ctx.fillStyle=r.color;ctx.fillRect(0,y,22,band);ctx.fillRect(1002,y,22,band);
        ctx.fillStyle='#f4f0dc';ctx.textBaseline='middle';
        ctx.font='italic 600 30px Georgia,serif';ctx.fillText('Sueshin',54,y+47);
        ctx.font='600 46px system-ui,sans-serif';ctx.fillText(r.name,52,y+104);
        ctx.textAlign='right';ctx.font='700 68px Helvetica,Arial,sans-serif';ctx.fillText(finish?'FINISH':'START',971,y+80);
        ctx.textAlign='left';
      });
    });
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    return {map,band:band/canvas.height,aspect:band/canvas.width};
  }
  function buildGates(T,terrain,scene,atmosphere,routes){
    const pieces=[],position=[],uv=[],index=[],signs=gateSigns(T,routes);
    const up=new T.Vector3(0,1,0),direction=new T.Vector3(),scale=new T.Vector3(),rot=new T.Quaternion(),mid=new T.Vector3();
    const cream=0xf0ead7,metal=0x434e50;
    function rod(a,b,r,color){
      direction.subVectors(b,a);const len=direction.length();direction.multiplyScalar(1/len);
      rot.setFromUnitVectors(up,direction);scale.set(r,len,r);
      mid.addVectors(a,b).multiplyScalar(.5);pieces.push({matrix:new T.Matrix4().compose(mid,rot,scale),color});
    }
    function surface(x,z){return terrain.getHeight(x,z);}
    function cloth(g,top,row){
      const start=position.length/3,w=Math.min(10.6,g.width*1.15),h=w*signs.aspect;
      for(let i=0;i<=12;i++){
        const u=i/12,side=(u-.5)*w,wave=Math.sin(u*Math.PI);
        const x=g.x+side*g.rx,z=g.z+side*g.rz;
        const sag=wave*.092;
        for(let j=0;j<2;j++){
          const billow=wave*j*.095+.030*Math.sin(u*5*Math.PI)*j;
          position.push(x+g.nx*billow,top-sag-j*h,z+g.nz*billow);
          uv.push((.5+u*1023)/1024,1-(row*signs.band+(j?signs.band-.0005:.0005)));
        }
        if(i){const k=start+(i-1)*2;index.push(k,k+1,k+2,k+2,k+1,k+3);}
      }
    }
    function gate(g,route,i){
      const arch=i===0||i===route.points.length-1,color=new T.Color(route.color);
      const sidePoint=(side,out=0)=>new T.Vector3(g.x+(side*(g.width+out))*g.rx,0,g.z+(side*(g.width+out))*g.rz);
      if(route.id==='flight'){
        const base=surface(g.x,g.z),cy=base+(g.high+g.low)*.5,ry=(g.high-g.low)*.5;
        // Four fabric chevrons bracket the flyable vertical window.
        for(const side of [-1,1])for(const sign of [-1,1]){
          const corner=sidePoint(side);corner.y=cy+sign*ry;
          const inset=corner.clone().addScaledVector(new T.Vector3(g.rx,0,g.rz),-side*g.width*.27);
          rod(corner,inset,.25,color);const vertical=corner.clone();vertical.y-=sign*Math.min(ry*.4,4);rod(corner,vertical,.24,cream);
        }
        return;
      }
      const a=sidePoint(-1),b=sidePoint(1);
      a.y=surface(a.x,a.z);b.y=surface(b.x,b.z);
      // The finish dolly passes beneath the fabric just after the rider.
      const clearance=i===route.points.length-1?6.85:4.6;
      const top=Math.max(a.y,b.y,surface(g.x,g.z))+clearance;
      for(const [sign,foot] of [[-1,a],[1,b]]){
        const postTop=foot.clone();postTop.y=arch?top+.18:foot.y+2.06;
        const below=foot.clone();below.y-=.14;
        rod(below,postTop,arch?.109:.055,arch?metal:color);
        const padding=foot.clone();padding.y+=.19;
        const cap=foot.clone();cap.y+=arch?2.0:.53;
        rod(padding,cap,arch?.155:.078,color);
        const stripA=cap.clone(),stripB=cap.clone();stripB.y+=arch?.12:.072;
        rod(stripA,stripB,arch?.157:.081,cream);
        if(!arch){
          // Soft slalom fabric stretches between a long inside wand and a shorter outside wand.
          const outer=sidePoint(sign,.86);outer.y=surface(outer.x,outer.z);
          const outerTop=outer.clone();outerTop.y=foot.y+1.84;
          rod(outer,outerTop,.037,metal);
          const bot=foot.clone();bot.y+=1.03;
          const upper=foot.clone();upper.y+=1.79;
          const other=outer.clone();other.y=foot.y+1.42;
          const axis=other.clone().sub(bot);axis.y=0;
          const centre=bot.clone().addScaledVector(axis,.5);centre.y=(bot.y+upper.y)*.5;
          const mat=new T.Matrix4().makeBasis(new T.Vector3(g.rx,0,g.rz),up,new T.Vector3(-g.rz,0,g.rx));
          mat.scale(new T.Vector3(.86,.72,.024));mat.setPosition(centre);flags.push({matrix:mat,color});
        }
      }
      if(arch){
        const left=a.clone(),right=b.clone(),centre=new T.Vector3(g.x,top-.07,g.z);
        left.y=right.y=top+.08;
        rod(left,centre,.040,metal);rod(centre,right,.040,metal);
        cloth(g,top,2*routes.indexOf(route)+(i===0?0:1));
      }
    }
    const flags=[];
    for(const r of routes)r.points.forEach((p,i)=>gate(p,r,i));
    function instance(name,list,geometry){
      const mat=new T.MeshStandardMaterial({roughness:.78,metalness:.10,emissive:0x121512,emissiveIntensity:.22});
      atmosphere.applyMaterial(mat);
      const mesh=new T.InstancedMesh(geometry,mat,list.length);mesh.name=name;
      list.forEach((p,i)=>{mesh.setMatrixAt(i,p.matrix);mesh.setColorAt(i,new T.Color(p.color));});
      mesh.castShadow=mesh.receiveShadow=true;mesh.computeBoundingSphere();scene.add(mesh);
    }
    instance('Challenge gate masts',pieces,new T.CylinderGeometry(1,1,1,8));
    instance('Challenge split flags',flags,new T.BoxGeometry(1,1,1));
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(position,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setIndex(index);geo.computeVertexNormals();
    const mat=new T.MeshStandardMaterial({map:signs.map,roughness:.91,metalness:0,side:T.DoubleSide,emissiveMap:signs.map,emissive:0xffffff,emissiveIntensity:.12});
    atmosphere.applyMaterial(mat);
    const sign=new T.Mesh(geo,mat);sign.name='Sueshin race bibs';sign.castShadow=sign.receiveShadow=true;scene.add(sign);
  }
  function create(T,terrain,scene,atmosphere,routes){
    buildGates(T,terrain,scene,atmosphere,routes);
    const rigs={};
    let ghost,appearance,wasVisible=false,activeGear='';
    const ghostState={position:new T.Vector3(),velocity:new T.Vector3(),normal:new T.Vector3(),lastNormalImpact:0};
    function setAppearance(next){
      appearance=next;
      for(const rig of Object.values(rigs))rig.applyAppearance(next);
    }
    function update(s,game,dt,idle,snow){
      const playing=!idle&&game.sampleGhost(ghostState);
      const distance=playing?ghostState.position.distanceTo(s.position):Infinity;
      if(!playing||distance>340){
        if(ghost)ghost.root.visible=false;
        wasVisible=false;return;
      }
      const gear=ghostState.gear||'ski';
      if(gear!==activeGear){
        if(ghost)ghost.root.visible=false;
        ghost=rigs[gear];activeGear=gear;wasVisible=false;
      }
      if(!ghost){
        ghost=gear==='ski'?ValleySkier.create(T):ValleyGearModel.create(T,gear);
        rigs[gear]=ghost;
        ghost.root.name='Personal best ghost';
        if(appearance)ghost.applyAppearance(appearance);
        ghost.setGhost(.36,atmosphere);
        scene.add(ghost.root);
      }
      if(!wasVisible)ghost.reset();
      const opacity=(.11+.29*T.MathUtils.smoothstep(distance,.32,2.8))*(1-T.MathUtils.smoothstep(distance,245,340));
      ghost.setGhost(opacity,atmosphere);
      const {x,y,z}=ghostState.position,park=terrain.park;
      if(gear!=='ski'&&park&&ghostState.grounded&&Math.abs(y-park.rideHeight(x,z))<.18)park.rideNormal(x,z,ghostState.normal);
      else terrain.getContactNormal(x,z,ghostState.normal);
      if(ghostState.grounded&&!ghostState.grinding){
        ghostState.surface=terrain.getSurfaceType(x,z);
        ghostState.position.y+=snow.relief(x,z)-snow.sinkDepth(ghostState);
      }
      ghost.root.visible=true;ghost.update(ghostState,terrain,dt);wasVisible=true;
    }
    return {update,setAppearance};
  }
  globalThis.ValleyCourseView={create};
})();
