// Metric glTF modules. Rendered widths are derived from the same lots as collision.
(() => {
  'use strict';
  const {geometry,texture}=ValleyAssets;
  const data=ValleyBuildings;
  function pbr(T,src,flip=false){
    const orm=texture(T,src.orm,true,flip);
    const m=new T.MeshStandardMaterial({
      map:texture(T,src.color,false,flip),normalMap:texture(T,src.normal,true,flip),
      roughnessMap:orm,metalnessMap:orm,roughness:1,metalness:.72
    });
    m.normalScale.set(.78,.78);
    return m;
  }
  // Use metres along each *local* facade axis, keeping texture scale consistent
  // when the same box is used for a 60 cm plinth or an entire street frontage.
  function surface(T,atmosphere,id,period){
    const m=pbr(T,data.materials[id],id!=='brick');
    const gain=id==='brick'?2.2:id==='concrete_wall_004'?1.78:1.34;
    m.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
        vec3 facadeDim=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        vec3 facadePoint=position*facadeDim;
        vec2 metricUV=abs(normal.y)>.5?facadePoint.xz:abs(normal.x)>.5?vec2(-normal.x*facadePoint.z,facadePoint.y):vec2(normal.z*facadePoint.x,facadePoint.y);
        vMapUv=metricUV/${period.toFixed(3)}+fract(instanceMatrix[3].xz*.411);
        vNormalMapUv=vMapUv;
        vRoughnessMapUv=vMapUv;
        vMetalnessMapUv=vMapUv;`);
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        diffuseColor.rgb*=${gain.toFixed(3)}+.21*texture2D(roughnessMap,vMapUv).r;`);
    };
    m.customProgramCacheKey=()=>'facade-'+id+'-'+period;
    return atmosphere.applyMaterial(m);
  }
  function hamlet(T,scene,terrain,atmosphere){
    const {x,z,base,w,d,h}=terrain.park.chalet;
    const m=pbr(T,data.hut.material),snowLight={value:.6};
    m.onBeforeCompile=s=>{
      s.uniforms.hutNight=snowLight;
      s.vertexShader='varying vec3 hutPoint;\n'+s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nhutPoint=position;');
      s.fragmentShader='uniform float hutNight; varying vec3 hutPoint;\n'+s.fragmentShader
        .replace('#include <color_fragment>',`#include <color_fragment>
          vec3 panel=diffuseColor.rgb;
          float seam=sin(hutPoint.x*42.+sin(hutPoint.z*45.))+sin(hutPoint.z*24.-hutPoint.y*37.);
          vec3 planeN=inverseTransformDirection(normalize(vNormal),viewMatrix);
          float shelf=smoothstep(.32,.74,planeN.y+.066*seam)*smoothstep(-.71,-.18,hutPoint.y);
          float snowpack=smoothstep(.08,.39,hutPoint.y+.04*seam);
          float cap=max(shelf*mix(.41,.98,snowpack),
            smoothstep(.24,.44,hutPoint.y)*smoothstep(.04,.46,planeN.y)*.96);
          diffuseColor.rgb=mix(panel*1.84,vec3(.89,.92,.95),cap);`)
        .replace('#include <normal_fragment_maps>',`vec3 bareN=normal;
          #include <normal_fragment_maps>
          normal=normalize(mix(normal,bareN,cap*.94));
          roughnessFactor=mix(roughnessFactor,.86,cap);
          metalnessFactor*=1.-cap;`)
        .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
          float glow=smoothstep(.09,.31,panel.r-panel.b)*smoothstep(.05,.22,panel.g)*(1.-cap);
          totalEmissiveRadiance+=vec3(1.,.49,.18)*glow*hutNight;`);
    };
    m.customProgramCacheKey=()=>'cedar-lodge';atmosphere.applyMaterial(m);
    const shell=geometry(T,data.hut.geometry),cabin=new T.Mesh(shell,m);
    shell.computeBoundingBox();
    const size=shell.boundingBox.getSize(new T.Vector3()),pivot=shell.boundingBox.getCenter(new T.Vector3());
    cabin.scale.set(w/size.x,h/size.y,d/size.z);
    cabin.rotation.y=0;
    pivot.multiply(cabin.scale).applyQuaternion(cabin.quaternion);
    cabin.position.set(x,base+h/2,z).sub(pivot);cabin.name='Snowcrest / summit lodge';
    cabin.receiveShadow=cabin.castShadow=true;scene.add(cabin);
    const foundation=new T.InstancedMesh(new T.BoxGeometry(),surface(T,atmosphere,'concrete_wall_004',3.4),1);
    const mat=new T.Matrix4().makeScale(w*.86,6.1,d*.86);mat.setPosition(x,base-2.60,z);
    foundation.setMatrixAt(0,mat);foundation.castShadow=foundation.receiveShadow=true;
    foundation.name='Snowcrest / below grade';scene.add(foundation);
    return p=>{
      const d2=(p.x-x)**2+(p.z-z)**2;
      cabin.visible=foundation.visible=d2<850**2;
      cabin.castShadow=foundation.castShadow=d2<120**2;
      snowLight.value=.04+atmosphere.info.night*.8;
    };
  }
  function factory(T,atmosphere){
    const materials={};
    for(const key of ['windows','garage','brick','doors','trim_01']){
      const m=pbr(T,data.materials[key]);m.color.setScalar(key==='brick'?1.93:1.38);
      materials[key]=atmosphere.applyMaterial(m);
    }
    const glass=new T.MeshStandardMaterial({color:0x405054,roughness:.24,metalness:.42});
    glass.onBeforeCompile=s=>{
      s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 reflected=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
        float ridge=sin(12.*reflected.x+5.*reflected.z)*.072+.046*sin(38.*reflected.z);
        float openSky=smoothstep(.04,.25,reflected.y-ridge);
        outgoingLight+=mix(skyRim*.08,skyTop*.13+skyRim*.085,openSky)+vec3(.026,.012,.006);
        #include <opaque_fragment>`);
    };
    glass.customProgramCacheKey=()=>'mill-glass';materials.glass=atmosphere.applyMaterial(glass);
    const bays=Object.values(data.bays);
    // The render batches are filled once, outside the frame loop.
    function street(b,y,place){
      const side=b.x<0?1:-1,fx=b.x+side*(b.w*.5+.021),loading=b.z===-849;
      const cols=Math.round(b.d/3.4),run=(b.d-.05)/cols;
      for(let floor=loading?0:1;floor<=1;floor++){
        const bottom=floor?Math.max(4.35,b.h-3.8):.03;
        const height=floor?b.h-bottom-.21:Math.max(4.35,b.h-3.8)-bottom;
        for(let i=0;i<cols;){
          const variant=!floor?(i===2?3:i===cols-2?2:0):b.style===1?1:0;
          const span=variant===3?2:1;
          for(const {key,geo} of bays[variant]){
            const brick=key==='brick',plane=fx+side*(brick?.28:.286);
            place(geometry(T,geo),materials[key],0xffffff,plane,y+bottom,b.z+side*(b.d*.5-(i+span)*run-.025),
              run/3,height/3,.53,0,side*Math.PI/2,0);
          }
          i+=span;
        }
      }
    }
    return street;
  }
  globalThis.ValleyArchitecture={hamlet,factory,surface};
})();
