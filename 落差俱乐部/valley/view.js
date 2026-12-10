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
  function mountain(T,terrain,scene,mat){
    const data=terrain.getMeshData(), row=data.segments+1,step=data.spacing,origin=terrain.min;
    const indices=[1,2,5].map(v=>patchIndices(v,T)),patches=[];
    for(let iz=0;iz<data.segments;iz+=patchCells)for(let ix=0;ix<data.segments;ix+=patchCells){
      const vertices=(patchCells+1)**2,p=new Float32Array(vertices*3),n=new Float32Array(vertices*3),mix=new Uint8Array(vertices*4),groom=new Float32Array(vertices);
      for(let j=0;j<=patchCells;j++)for(let i=0;i<=patchCells;i++){
        const from=(iz+j)*row+ix+i,to=j*(patchCells+1)+i;
        p[to*3]=origin+(ix+i)*step;p[to*3+1]=data.heights[from];p[to*3+2]=origin+(iz+j)*step;
        n[to*3]=data.normals[from*3];n[to*3+1]=data.normals[from*3+1];n[to*3+2]=data.normals[from*3+2];
        const surface=data.surfaceIds[from];if(surface<4)mix[to*4+surface]=255;
        groom[to]=data.grooming[from];
      }
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.BufferAttribute(p,3));geo.setAttribute('normal',new T.BufferAttribute(n,3));
      geo.setAttribute('surfaceMix',new T.BufferAttribute(mix,4,true));geo.setAttribute('grooming',new T.BufferAttribute(groom,1));
      geo.setIndex(indices[2]);geo.computeBoundingSphere();
      const mesh=new T.Mesh(geo,mat);mesh.receiveShadow=true;scene.add(mesh);
      patches.push({x:origin+(ix+patchCells*.5)*step,z:origin+(iz+patchCells*.5)*step,mesh,level:2});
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
  function create(canvas,terrain){
    const T=globalThis.THREE;
    const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,stencil:false,powerPreference:'high-performance'});
    renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.11;renderer.outputColorSpace=T.SRGBColorSpace;
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,1,.12,3800);
    const atmosphere=ValleyAtmosphere.create(T,scene,renderer,camera,terrain);
    ValleyRanges.create(T,terrain,scene,atmosphere);
    const snow=ValleySnow.create(T,terrain,scene,renderer);
    atmosphere.applyMaterial(snow.material);
    const land=mountain(T,terrain,scene,snow.material);
    const models={ski:ValleySkier.create(T),bike:ValleyGearModel.create(T,'bike'),skate:ValleyGearModel.create(T,'skate')};
    const riderMaterials=new Set();
    for(const [gear,rig] of Object.entries(models)){
      scene.add(rig.root);rig.root.visible=gear==='ski';
      rig.root.traverse(item=>{
        if(item.isMesh)for(const mat of [].concat(item.material)){atmosphere.applyMaterial(mat);riderMaterials.add(mat)}
      });
    }
    const park=ValleyParkland.create(T,terrain,scene,atmosphere),gearFX=ValleyGearFX.create(T,scene);
    const ecology=ValleyEcology.create(T,terrain,scene,atmosphere);
    const flurries=ValleyFlurries.create(T,scene),breath=ValleyBreath.create(T,scene),chase=ValleyCamera.create(T,terrain,camera);
    const powder=ValleyVFX.create(T,scene);
    let course,game,hiddenRider=false,current='ski';
    const quietLens=matchMedia('(prefers-reduced-motion: reduce)');
    function showGear(id){
      if(current===id)return;
      models[current].root.visible=false;current=id;models[id].root.visible=true;
      models[id].reset();powder.reset();breath.reset();
    }
    function switchGear(s){showGear(s.gear);gearFX.burst(s,s.gear)}
    function setGame(challenges){
      game=challenges;course=ValleyCourseView.create(T,terrain,scene,atmosphere,game.routes);
    }
    function setPreset(id){
      atmosphere.set(id);snow.setAtmosphere(atmosphere.info);breath.setAtmosphere(atmosphere.info);flurries.setAtmosphere(atmosphere.info);
      for(const rig of Object.values(models))rig.setAtmosphere(atmosphere.info);
    }
    let resolution=1;
    function resize(){
      const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight);
      const nominal=Math.min(devicePixelRatio||1,1.55,Math.sqrt(2250000/(w*h))),ratio=nominal*resolution;
      if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio);
      if(canvas.width!==Math.floor(w*ratio)||canvas.height!==Math.floor(h*ratio))renderer.setSize(w,h,false);
      camera.aspect=w/h;camera.updateProjectionMatrix();
    }
    function setScale(value){if(Math.abs(value-resolution)>.001){resolution=value;resize()}}
    function draw(s,dt,transition=0){
      showGear(s.gear||'ski');
      const model=models[current];
      const zoom=1+(quietLens.matches?0:transition*.055);
      if(Math.abs(camera.zoom-zoom)>.0001){camera.zoom=zoom;camera.updateProjectionMatrix()}
      land.update(s.position);model.update(s,terrain,dt);chase.update(s,dt,model);
      if(chase.info.hideRider!==hiddenRider){
        hiddenRider=chase.info.hideRider;
        for(const m of riderMaterials){m.colorWrite=m.depthWrite=!hiddenRider}
      }
      atmosphere.update(s,dt,model);
      snow.update(s,dt);ecology.update(s,dt);flurries.update(dt,camera,canvas.height);breath.update(s,dt,model,camera,canvas.height);
      if(current==='ski')powder.update(s,dt,model,camera,canvas.height,atmosphere.info);
      gearFX.update(s,dt,model,camera,canvas.height,atmosphere.info);
      park.update?.(s,dt);
      if(course)course.update(s,game,dt);
      renderer.render(scene,camera);
    }
    function reset(){
      chase.reset();for(const rig of Object.values(models))rig.reset();
      snow.reset();breath.reset();powder.reset();gearFX.reset();
    }
    resize();return {draw,resize,setScale,reset,setPreset,setGame,switchGear,cameraInfo:chase.info,
      look:chase.look,crash:gearFX.crash,railTap:gearFX.tap,
      cycleCamera:chase.cycle,setCamera:chase.setMode,drawMap:atlas=>atlas.render(renderer)};
  }
  globalThis.ValleyView={create};
})();
