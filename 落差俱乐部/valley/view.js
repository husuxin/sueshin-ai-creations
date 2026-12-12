(() => {
  'use strict';
  const patchCells=50;
  // Adjacent resolution levels keep every sample on the perimeter, so the snow never opens at a seam.
  function patchIndices(stride,T){
    const side=patchCells+1,indices=[],at=(x,z)=>x+z*side;
    for(let z=0;z<patchCells;z+=stride)for(let x=0;x<patchCells;x+=stride){
      const right=x+stride,top=z+stride;
      const a=at(x,z),b=at(right,z),c=at(right,top),d=at(x,top);
      if(stride===1||(x>0&&z>0&&right<patchCells&&top<patchCells)){indices.push(a,c,b,a,d,c);continue;}
      const ring=[a];
      if(x===0)for(let i=1;i<stride;i++)ring.push(at(x,z+i));
      ring.push(d);
      if(top===patchCells)for(let i=1;i<stride;i++)ring.push(at(x+i,top));
      ring.push(c);
      if(right===patchCells)for(let i=1;i<stride;i++)ring.push(at(right,top-i));
      ring.push(b);
      if(z===0)for(let i=1;i<stride;i++)ring.push(at(right-i,z));
      const center=at(x+Math.floor(stride/2),z+Math.floor(stride/2));
      for(let i=0;i<ring.length;i++)indices.push(center,ring[i],ring[(i+1)%ring.length]);
    }
    return new T.Uint16BufferAttribute(indices,1);
  }
  function mountain(T,terrain,scene,snow){
    const data=terrain.getMeshData(), row=data.segments+1,step=data.spacing,origin=terrain.min;
    const indices=[1,2,5].map(v=>patchIndices(v,T)),patches=[];
    for(let iz=0;iz<(data.segmentsZ??data.segments);iz+=patchCells)for(let ix=0;ix<data.segments;ix+=patchCells){
      const vertices=(patchCells+1)**2,p=new Float32Array(vertices*3),n=new Float32Array(vertices*3),mix=new Uint8Array(vertices*4),groom=new Float32Array(vertices);
      for(let j=0;j<=patchCells;j++)for(let i=0;i<=patchCells;i++){
        const from=(iz+j)*row+ix+i,to=j*(patchCells+1)+i;
        p[to*3]=origin+(ix+i)*step;p[to*3+1]=data.heights[from]+snow.reliefGrid[from];p[to*3+2]=(terrain.minZ??origin)+(iz+j)*step;
        n[to*3]=snow.reliefNormals[from*3];n[to*3+1]=snow.reliefNormals[from*3+1];n[to*3+2]=snow.reliefNormals[from*3+2];
        const surface=data.surfaceIds[from];if(surface<4)mix[to*4+surface]=255;
        groom[to]=data.grooming[from];
      }
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.BufferAttribute(p,3));geo.setAttribute('normal',new T.BufferAttribute(n,3));
      geo.setAttribute('surfaceMix',new T.BufferAttribute(mix,4,true));geo.setAttribute('grooming',new T.BufferAttribute(groom,1));
      geo.setIndex(indices[2]);geo.computeBoundingSphere();
      const mesh=new T.Mesh(geo,snow.material);mesh.receiveShadow=true;scene.add(mesh);
      patches.push({x:origin+(ix+patchCells*.5)*step,z:(terrain.minZ??origin)+(iz+patchCells*.5)*step,mesh,level:2});
    }
    let lastX=Infinity,lastZ=Infinity;
    function update(p){
      if((p.x-lastX)**2+(p.z-lastZ)**2<14**2)return;
      lastX=p.x;lastZ=p.z;
      const half=patchCells*step*.5;
      for(const tile of patches){
        const dx=Math.max(0,Math.abs(tile.x-p.x)-half),dz=Math.max(0,Math.abs(tile.z-p.z)-half),d2=dx*dx+dz*dz;
        const level=d2<245**2?0:d2<625**2?1:2;
        if(level!==tile.level){tile.mesh.geometry.setIndex(indices[level]);tile.level=level}
        tile.mesh.castShadow=d2<110**2;
      }
    }
    return {update};
  }
  function create(canvas,terrain,season){
    const T=globalThis.THREE;
    const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,stencil:false,powerPreference:'high-performance'});
    renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.11;renderer.outputColorSpace=T.SRGBColorSpace;
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,1,.12,6200);
    const optics=ValleyOptics.create(T,renderer);
    const atmosphere=ValleyAtmosphere.create(T,scene,renderer,camera,terrain);
    ValleyRanges.create(T,terrain,scene,atmosphere);
    const snow=ValleySnow.create(T,terrain,scene,renderer);
    atmosphere.applyMaterial(snow.material);
    const land=mountain(T,terrain,scene,snow);
    const models={wingsuit:ValleyGearModel.create(T,'wingsuit'),snowboard:ValleyGearModel.create(T,'snowboard'),ski:ValleySkier.create(T),bike:ValleyGearModel.create(T,'bike'),skate:ValleyGearModel.create(T,'skate')};
    for(const id of ValleyAdventure.ids)models[id]=ValleyAdventureModel.create(T,id);
    const film=ValleyReplay.recorder(T,models);
    const effects=new T.Group();scene.add(effects);
    const riderMaterials=new Set();
    for(const [gear,rig] of Object.entries(models)){
      scene.add(rig.root);rig.root.visible=gear==='ski';
      rig.root.traverse(item=>{
        if(item.isMesh)for(const mat of [].concat(item.material)){atmosphere.applyMaterial(mat);riderMaterials.add(mat)}
      });
    }
    const park=ValleyParkland.create(T,terrain,scene,atmosphere),gearFX=ValleyGearFX.create(T,effects);
    const ecology=ValleyEcology.create(T,terrain,scene,atmosphere,snow.relief);
    const festival=ValleyFestivalView.create(T,terrain,scene,atmosphere,snow.relief,season);
    const lodgeBuildings=ValleyArchitecture.hamlet(T,scene,terrain,atmosphere);
    const town=ValleyTown.create(T,terrain,scene,atmosphere,snow.relief);
    const locals=ValleyLocals.create(T,terrain,scene,atmosphere,snow.relief);
    const sites=Object.values(ValleyAdventure.locations).map(site=>site.create(T,terrain,scene,atmosphere));
    function scenery(s,dt,away=false){lodgeBuildings(s.position);for(const site of sites)site.update(s,dt);festival.update(s,dt,away);town.update(s,dt);locals.update(s,dt)}
    const opticalTerrain={...terrain,getHeight:(x,z)=>terrain.getHeight(x,z)+snow.relief(x,z),
      park:{...terrain.park,rideHeight:(x,z)=>terrain.park.rideHeight(x,z)+snow.relief(x,z)}};
    const flurries=ValleyFlurries.create(T,scene),breath=ValleyBreath.create(T,effects),chase=ValleyCamera.create(T,opticalTerrain,camera);
    const trails=ValleyContrails.create(T,effects);
    const powder=ValleyVFX.create(T,effects,terrain,snow);
    ValleyNav.buildSigns(T,scene,terrain,atmosphere,snow.relief);
    let course,game,appearance,hiddenRider=false,current='ski';
    const quietLens=matchMedia('(prefers-reduced-motion: reduce)');
    const fitting=ValleyWardrobeCamera.create(T,camera,canvas,opticalTerrain.getHeight,quietLens);
    function setAppearance(next){
      appearance=next;
      for(const rig of Object.values(models))rig.applyAppearance(next);
      course?.setAppearance(next);
    }
    function previewAppearance(next,category,gear){
      fitting.select(category);
      showGear(gear);
      models[gear].applyAppearance(next);
    }
    function showGear(id){
      if(current===id)return;
      models[current].root.visible=false;current=id;models[id].root.visible=true;
      models[id].reset();powder.reset();breath.reset();
    }
    function switchGear(s){showGear(s.gear);gearFX.burst(s,s.gear)}
    function setGame(challenges){
      game=challenges;game.fitHaulRope?.(ecology.cableway);course=ValleyCourseView.create(T,terrain,scene,atmosphere,game.routes);
      if(appearance)course.setAppearance(appearance);
    }
    function syncAtmosphere(){
      const info=atmosphere.info;snow.setAtmosphere(info);breath.setAtmosphere(info);flurries.setAtmosphere(info);
      for(const rig of Object.values(models))rig.setAtmosphere(info);
    }
    function setPreset(id){atmosphere.set(id);syncAtmosphere()}
    function setConditions(time,weather,dynamic){atmosphere.conditions(time,weather,dynamic);syncAtmosphere()}
    let resolution=1;
    function resize(){
      const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight);
      const nominal=Math.min(devicePixelRatio||1,1.55,Math.sqrt(2250000/(w*h))),ratio=nominal*resolution;
      if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio);
      if(canvas.width!==Math.floor(w*ratio)||canvas.height!==Math.floor(h*ratio))renderer.setSize(w,h,false);
      camera.aspect=w/h;camera.updateProjectionMatrix();
    }
    function setScale(value){if(Math.abs(value-resolution)>.001){resolution=value;resize()}}
    const pose={},foot=new T.Vector3(),centre=new T.Vector3();
    let orbit=0,stageWidth=0,stageHeight=0,wasIdle=false;
    function summitCamera(p,dt){
      const w=canvas.clientWidth,h=canvas.clientHeight,narrow=w/h<.9;
      if(!quietLens.matches)orbit+=dt*.095;
      // Look down the main piste. A shallower arc keeps the cabins in the portrait frame.
      const angle=(narrow?.075:.08)+(narrow?.08:.26)*Math.sin(orbit),radius=narrow?4.55:4.0;
      camera.position.set(p.x+radius*Math.sin(angle),p.y+.76+.045*Math.sin(orbit*.57),p.z+radius*Math.cos(angle));
      camera.position.y=Math.max(camera.position.y,opticalTerrain.getHeight(camera.position.x,camera.position.z)+.72);
      camera.up.set(0,1,0);camera.lookAt(centre.set(p.x,p.y+(narrow?1.14:1.015),p.z));
      if(!wasIdle||stageWidth!==w||stageHeight!==h){
        stageWidth=w;stageHeight=h;camera.fov=narrow?55:49;camera.near=.12;
        camera.setViewOffset(w,h,-w*(narrow?.13:.18),h*(narrow?.12:.023),w,h);
      }
    }
    let replayPose=null;
    function drawReplay(sample,lens){
      replayPose=sample;
      effects.visible=false;
      for(const [gear,rig] of Object.entries(models))rig.root.visible=gear===sample.gear;
      land.update(sample.position);ecology.trees(sample.position);
      course.update(sample,game,0,true,snow);
      drawPhoto(lens);
    }
    function endReplay(){
      replayPose=null;effects.visible=true;endPhoto();
      for(const [gear,rig] of Object.entries(models))rig.root.visible=gear===current;
    }
    function draw(s,dt,transition=0,idle=false){
      inCabin=false;showGear(s.gear||'ski');
      const model=models[current];
      model.setFittingLighting(fitting.active ? .34 + .66 * atmosphere.info.daylight : idle?.25*atmosphere.info.daylight:0);
      if(!idle&&wasIdle)camera.clearViewOffset();
      const zoom=1+(quietLens.matches?0:transition*.055);
      if(Math.abs(camera.zoom-zoom)>.0001){camera.zoom=zoom;camera.updateProjectionMatrix()}
      foot.copy(s.position);
      if(!s.activity&&!s.grinding&&!s.underDeck){
        const contact=s.grounded?1:Math.max(0,1-Math.max(0,foot.y-terrain.getHeight(foot.x,foot.z))/.65);
        foot.y+=snow.relief(foot.x,foot.z)*contact;
      }
      if(!s.activity)foot.y+=snow.visualOffset(s,dt);
      if(idle&&s.gear==='ski'){
        // The ski base touches the rendered triangles, including the two metres
        // either side of a tile interpolation seam on the lodge shoulder.
        const z=foot.z,x=foot.x,step=.63,ground=opticalTerrain.getHeight;
        const dx=(ground(x-step,z)-ground(x+step,z))/(2*step);
        const dz=(ground(x,z-step)-ground(x,z+step))/(2*step);
        const k=1/Math.hypot(dx,1,dz);
        Object.assign(s.normal,{x:k*dx,y:k,z:k*dz});foot.y-=.014;
      }
      snow.contact(foot,s);
      Object.assign(pose,s);pose.position=foot;
      land.update(foot);model.update(pose,terrain,dt);
      if(!idle)film.record(pose,dt);
      if(fitting.active)fitting.update(pose,model,dt);
      else if(idle)summitCamera(foot,dt);
      else chase.update(pose,dt,model);
      wasIdle=idle;
      const hide=!idle&&chase.info.hideRider;
      if(hide!==hiddenRider){
        hiddenRider=hide;
        for(const m of riderMaterials){m.colorWrite=m.depthWrite=!hiddenRider}
      }
      atmosphere.update(pose,dt,model);
      if(atmosphere.info.dynamic)syncAtmosphere();
      if(!idle&&!s.activity)snow.update(s,dt);
      trails.update(pose,model.root,idle?0:dt);ecology.update(pose,dt);flurries.update(dt,camera,canvas.height);breath.update(pose,dt,model,camera,canvas.height);
      if(!s.activity)powder.update(pose,dt,model,camera,canvas.height,atmosphere.info);
      gearFX.update(pose,dt,model,camera,canvas.height,atmosphere.info);
      park.update?.(s,dt);scenery(pose,dt,idle);
      if(course)course.update(s,game,dt,idle,snow);
      optics.render(scene,camera);
    }
    // While aboard, the haul rope remains the sole clock and position source for the
    // passenger. The three sports simulations stay parked at the boarding station.
    const passenger={passenger:true,position:new T.Vector3(),velocity:new T.Vector3(),heading:0,grounded:false};
    let inCabin=false;
    function drawCabin(dt){
      if(!ecology.cableway.active)return null;
      const arrival=ecology.advanceCabins(dt);
      if(arrival)return arrival;
      if(!inCabin){
        if(wasIdle){camera.clearViewOffset();wasIdle=false}
        camera.near=.055;camera.fov=69;camera.zoom=1;camera.up.set(0,1,0);camera.updateProjectionMatrix();
        breath.reset();powder.reset();gearFX.reset();inCabin=true;
      }
      ecology.passengerCamera(camera);
      passenger.position.copy(camera.position);land.update(passenger.position);ecology.trees(passenger.position);
      atmosphere.update(passenger,dt,null);if(atmosphere.info.dynamic)syncAtmosphere();
      flurries.update(dt,camera,canvas.height);park.update?.(passenger,dt);scenery(passenger,dt,true);
      course?.update(passenger,game,dt,true,snow);
      models[current].root.visible=false;
      try{optics.render(scene,camera)}finally{models[current].root.visible=true}
      return null;
    }
    function reset(keepTracks=false){
      film.clear();trails.reset();chase.reset();for(const rig of Object.values(models))rig.reset();
      if(keepTracks)snow.resetSink();else snow.reset();
      breath.reset();powder.reset();gearFX.reset();
    }
    async function warm(){
      await snow.ready;snow.prime();
      const textures=new Set(),hidden=[];
      scene.traverse(o=>{
        if(o.visible===false&&!o.isLight){hidden.push(o);o.visible=true}
        for(const m of [].concat(o.material||[])){
          for(const t of Object.values(m))if(t?.isTexture)textures.add(t);
          for(const u of Object.values(m.uniforms||{}))if(u.value?.isTexture)textures.add(u.value);
        }
      });
      const seedRanges=[],primed=new Set();
      scene.traverse(o=>{
        const g=o.geometry;if(!g)return;
        // compile() covers materials, but ANGLE can defer the shadow pipeline
        // and vertex bindings until a non-empty batch actually reaches draw().
        // Seed one off-camera representative, never submit the whole forest.
        if(o.isInstancedMesh&&o.instanceMatrix.count){
          const count=o.count,culled=o.frustumCulled,bounds=o.boundingSphere;
          const key=[o.material.id,o.customDepthMaterial?.id,!!o.instanceColor,o.castShadow].join('/');
          o.count=1;
          if(!primed.has(key)){o.frustumCulled=false;primed.add(key)}
          seedRanges.push(()=>{o.count=count;o.frustumCulled=culled;o.boundingSphere=bounds});
        }
        if(g.isInstancedBufferGeometry&&g.instanceCount===0){g.instanceCount=1;seedRanges.push(()=>{g.instanceCount=0})}
        if(g.drawRange.count===0){g.setDrawRange(0,Math.min(g.index?.count||g.attributes.position.count,6));seedRanges.push(()=>g.setDrawRange(0,0))}
      });
      try{
        for(const texture of textures)renderer.initTexture(texture);
        if(optics.compile)optics.compile(scene,camera);else renderer.compile(scene,camera);
        // Exercise the real output format, shadow pass and skinned vertex arrays while parked.
        renderer.setScissor(0,0,1,1);renderer.setScissorTest(true);optics.render(scene,camera);
      }finally{renderer.setScissorTest(false);for(const undo of seedRanges)undo();for(const o of hidden)o.visible=false}
      // Metal/ANGLE can finish pipeline creation after WebGLRenderer.compile returns.
      const gl=renderer.getContext();
      if(gl.fenceSync){
        const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();
        if(fence){try{
          while(!gl.isContextLost()&&gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED)await new Promise(resolve=>setTimeout(resolve,12));
        }finally{gl.deleteSync(fence)}}
      }else gl.finish();
    }
    function photoLens(){
      const lens=camera.clone();lens.clearViewOffset();lens.near=.055;lens.zoom=1;
      for(const m of riderMaterials)m.colorWrite=m.depthWrite=true;
      return lens;
    }
    function drawPhoto(lens){
      const subject=replayPose||pose;
      flurries.update(0,lens,canvas.height);scenery(subject,0,!!replayPose);
      atmosphere.update(subject,0,models[subject.gear],lens);optics.render(scene,lens);
    }
    function capturePhoto(lens){
      const w=canvas.clientWidth,h=canvas.clientHeight;
      const ratio=Math.min(4096/Math.max(w,h),Math.max(2560/Math.max(w,h),renderer.getPixelRatio()));
      const out=document.createElement('canvas');
      try{
        renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);drawPhoto(lens);
        out.width=canvas.width;out.height=canvas.height;out.getContext('2d').drawImage(canvas,0,0);
      }finally{resize();drawPhoto(lens)}
      return out;
    }
    function endPhoto(){if(replayPose)return;for(const m of riderMaterials)m.colorWrite=m.depthWrite=!hiddenRider}
    resize();return {ready:snow.ready,warm,film,drawReplay,endReplay,photoLens,drawPhoto,capturePhoto,endPhoto,photoFloor:(x,z)=>ValleySurf.water(x,z)?ValleySurf.level:opticalTerrain.getHeight(x,z),draw,drawCabin,cableway:ecology.cableway,resize,setScale,reset,setPreset,setConditions,setGame,switchGear,cameraInfo:chase.info,climate:atmosphere.info,
      setAppearance,previewAppearance,openFitting:fitting.open,rotateFitting:fitting.rotate,frameFitting:fitting.frame,
      closeFitting(){fitting.close();wasIdle=false;stageWidth=stageHeight=0;},
      look:chase.look,crash:gearFX.crash,railTap:gearFX.tap,
      cycleCamera:chase.cycle,setCamera:chase.setMode,drawMap:atlas=>atlas.render(renderer)};
  }
  globalThis.ValleyView={create};
})();
