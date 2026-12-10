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
  function surfaceMaterial(T){
    const m=new T.MeshStandardMaterial({color:0xffffff,roughness:.89,metalness:0});
    m.onBeforeCompile=s=>{
      s.vertexShader='attribute vec4 surfaceMix;attribute float grooming;varying vec4 terrainMix;varying float piste;varying vec3 meters;varying float upness;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nmeters=position;piste=grooming;terrainMix=surfaceMix;upness=normal.y;');
      s.fragmentShader=`varying vec4 terrainMix;varying float piste;varying vec3 meters;varying float upness;
        float lineAt(float coordinate,float ink){
          float fw=max(fwidth(coordinate),.0001);
          float d=abs(fract(coordinate+.5)-.5);
          return (1.-smoothstep(ink+.14*fw,ink+1.1*fw,d))*(1.-smoothstep(.17,.54,fw));
        }
        float terrainHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
        float terrainNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(terrainHash(i),terrainHash(i+vec2(1.,0.)),f.x),mix(terrainHash(i+vec2(0.,1.)),terrainHash(i+1.),f.x),f.y);}
        `+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
          float concrete=max(0.,1.-dot(terrainMix,vec4(1.)));
          float grayscale=dot(terrainMix,vec4(.66,.81,.22,.37))+concrete*.51;
          float strata=terrainNoise(meters.xz*.023)+.42*terrainNoise(meters.xz*.078);
          float bare=(1.-smoothstep(.59,.78,upness+.055*(strata-.64)))*(1.-piste);
          grayscale=mix(grayscale,.26+.07*strata,bare*.79);
          grayscale*=.955+.061*strata;
          float viewerDistance=distance(cameraPosition,meters);
          float fine=max(lineAt(meters.x/2.,.005),lineAt(meters.z/2.,.005))*(1.-smoothstep(12.,55.,viewerDistance));
          float grid=max(lineAt(meters.x/8.,.0055),lineAt(meters.z/8.,.0055));
          float survey=max(lineAt(meters.x/80.,.00085),lineAt(meters.z/80.,.00085));
          float nearFade=1.-smoothstep(105.,350.,viewerDistance);
          vec2 cell=mod(floor(meters.xz/8.),2.);
          float checker=abs(cell.x-cell.y)*(1.-smoothstep(55.,140.,viewerDistance));
          float contour=lineAt(meters.y/10.,.004)*smoothstep(.002,.035,fwidth(meters.y));
          float indexContour=lineAt(meters.y/50.,.0015);
          diffuseColor.rgb*=vec3(grayscale*(1.-.044*checker)*(1.-nearFade*(.25*grid+.075*survey+.105*fine))*(1.-.25*contour-.12*indexContour));`);
    };
    return m;
  }
  function mountain(T,terrain,scene){
    const data=terrain.getMeshData(), row=data.segments+1,step=data.spacing,origin=terrain.min;
    const indices=[1,2,5].map(v=>patchIndices(v,T)),patches=[],mat=surfaceMaterial(T);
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
    const scene=new T.Scene();scene.fog=new T.FogExp2(0xd2d2d2,.00050);
    const backdrop=document.createElement('canvas');backdrop.width=2;backdrop.height=128;
    const context=backdrop.getContext('2d'),gradient=context.createLinearGradient(0,0,0,128);
    gradient.addColorStop(0,'#a8a8a8');gradient.addColorStop(.53,'#d3d3d3');gradient.addColorStop(1,'#d9d9d9');
    context.fillStyle=gradient;context.fillRect(0,0,2,128);
    scene.background=new T.CanvasTexture(backdrop);scene.background.colorSpace=T.SRGBColorSpace;
    const camera=new T.PerspectiveCamera(60,1,.12,3800);
    const lighting=new T.HemisphereLight(0xf6f6f6,0x707070,.30),sun=new T.DirectionalLight(0xffffff,2.74);
    const dir=new T.Vector3(-.72,.84,.34).normalize(),lightUp=new T.Vector3(0,1,0);
    const right=new T.Vector3().crossVectors(lightUp,dir).normalize(),up=new T.Vector3().crossVectors(dir,right).normalize();
    const focal=new T.Vector3(),point=new T.Vector3();
    sun.castShadow=true;const shadowSize=matchMedia('(max-width: 640px)').matches?1024:2048;
    sun.shadow.mapSize.set(shadowSize,shadowSize);
    const coverage=39;
    Object.assign(sun.shadow.camera,{left:-coverage,right:coverage,top:coverage,bottom:-coverage,near:.5,far:230});
    sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00030;sun.shadow.normalBias=.027;
    scene.add(sun,sun.target,lighting);
    const land=mountain(T,terrain,scene),model=ValleySkier.create(T);scene.add(model.root);
    const chase=ValleyCamera.create(T,terrain,camera);
    let resolution=1;
    function resize(){
      const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight);
      const nominal=Math.min(devicePixelRatio||1,1.55,Math.sqrt(2250000/(w*h))),ratio=nominal*resolution;
      if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio);
      if(canvas.width!==Math.floor(w*ratio)||canvas.height!==Math.floor(h*ratio))renderer.setSize(w,h,false);
      camera.aspect=w/h;camera.updateProjectionMatrix();
    }
    function setScale(value){if(Math.abs(value-resolution)>.001){resolution=value;resize()}}
    function draw(s,dt){
      land.update(s.position);model.update(s,terrain,dt);chase.update(s,dt);
      const velocity=s.velocity,h=Math.hypot(velocity.x,velocity.z);
      focal.set(s.position.x+(h>1?velocity.x/h*5:0),s.position.y,s.position.z+(h>1?velocity.z/h*5:0));
      const texel=2*coverage/shadowSize;
      const a=Math.round(focal.dot(right)/texel)*texel,b=Math.round(focal.dot(up)/texel)*texel;
      point.copy(right).multiplyScalar(a).addScaledVector(up,b).addScaledVector(dir,focal.dot(dir));
      sun.target.position.copy(point);sun.position.copy(point).addScaledVector(dir,108);
      renderer.render(scene,camera);
    }
    resize();return {draw,resize,setScale,reset:chase.reset};
  }
  globalThis.ValleyView={create};
})();
