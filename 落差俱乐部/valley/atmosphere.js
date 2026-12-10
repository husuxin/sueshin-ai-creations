/* Time-of-day lighting, atmospheric scattering and the head-mounted lamp.
   World coordinates are the terrain's metres. The sun and its horizon mask share the same azimuth. */
(() => {
  'use strict';
  const palettes={
    sunset:{elevation:14,azimuth:-16,sun:0xffbe82,power:3.65,hemi:.34,upper:0xabccef,ground:0xcfb5b4,
      fill:.24,sky:0x527ba4,horizon:0xf4af84,fog:0xdab4a4,cloud:0xffc49e,shadow:0x9991a1,base:167,density:.00022,thickness:.00175,exposure:1.04},
    overcast:{elevation:42,azimuth:-42,sun:0xe5ecfc,power:1.00,hemi:.34,upper:0xd4e5fb,ground:0xb8cad9,
      fill:1.12,sky:0x869bb2,horizon:0xbac9d5,fog:0xb5c5d3,cloud:0xd0dce5,shadow:0x8f9fae,base:218,density:.00087,thickness:.00265,exposure:1.02},
    aurora:{elevation:24,azimuth:68,sun:0xb2c4f0,power:.40,hemi:.245,upper:0xaebfe4,ground:0x7f95b0,
      fill:.15,sky:0x0d1634,horizon:0x304857,fog:0x415573,cloud:0x596983,shadow:0x26324d,base:158,density:.00019,thickness:.00142,exposure:.97}
  };
  const radians=deg=>deg*Math.PI/180;
  function sunRay(T,style){
    const elevation=radians(style.elevation),az=radians(style.azimuth);
    return new T.Vector3(Math.sin(az)*Math.cos(elevation),Math.sin(elevation),-Math.cos(az)*Math.cos(elevation));
  }
  // Periodic seeded noise: each channel samples a different octave blend. A lookup
  // avoids recomputing a chain of hashes for every cloud or sky fragment.
  function noiseTexture(T){
    const side=256,values=new Float32Array(side*side),bytes=new Uint8Array(side*side*4);
    let seed=0x4ea95c21;
    for(let i=0;i<values.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;values[i]=seed/4294967296;}
    function tile(x,y,cells,ox,oy){
      x*=cells;y*=cells;
      const i=Math.floor(x),j=Math.floor(y),tx=x-i,ty=y-j;
      const s=tx*tx*(3-2*tx),t=ty*ty*(3-2*ty);
      const a=(i+ox)&255,b=((i+1)%cells+ox)&255,c=((j+oy)&255)*side,d=(((j+1)%cells+oy)&255)*side;
      return (values[c+a]*(1-s)+values[c+b]*s)*(1-t)+(values[d+a]*(1-s)+values[d+b]*s)*t;
    }
    for(let j=0;j<side;j++)for(let i=0;i<side;i++){
      const x=i/side,y=j/side,k=(j*side+i)*4;
      const a=tile(x,y,4,1,13),b=tile(x,y,9,28,86),c=tile(x,y,21,31,99),d=tile(x,y,49,109,73);
      bytes[k]=255*(.52*a+.28*b+.14*c+.06*d);
      bytes[k+1]=255*(.48*b+.28*c+.16*d+.08*tile(x,y,95,88,64));
      bytes[k+2]=255*(.71*tile(x,y,15,33,52)+.29*d);
      bytes[k+3]=255*values[j*side+i];
    }
    const map=new T.DataTexture(bytes,side,side,T.RGBAFormat,T.UnsignedByteType);
    map.wrapS=map.wrapT=T.RepeatWrapping;map.magFilter=T.LinearFilter;
    map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;map.needsUpdate=true;return map;
  }
  // Sweep uphill toward the light. Each cell stores the highest upstream obstacle
  // projected onto the current column of air. This retains kilometre-scale shadows
  // outside the skier's high-resolution shadow camera.
  function horizonTexture(T,terrain,sun){
    const side=257,span=terrain.max-terrain.min,step=span/(side-1),data=new Float32Array(side*side);
    const out=new Uint8Array(side*side*4),xPerRow=sun.x/Math.abs(sun.z),rise=sun.y/Math.abs(sun.z)*step;
    for(let z=0;z<side;z++)for(let x=0;x<side;x++){
      const i=z*side+x,h=terrain.getHeight(terrain.min+x*step,terrain.min+z*step);
      const px=x+xPerRow;
      let projected=h-30;
      if(z>0&&px>=0&&px<=side-1){
        const ix=Math.min(side-2,Math.floor(px)),f=px-ix,row=(z-1)*side;
        projected=data[row+ix]*(1-f)+data[row+ix+1]*f-rise;
      }
      data[i]=Math.max(h,projected);
      const q=Math.round(Math.max(0,Math.min(1,(projected+200)/1600))*65535);
      out[4*i]=q>>8;out[4*i+1]=q&255;out[4*i+3]=255;
    }
    const map=new T.DataTexture(out,side,side,T.RGBAFormat,T.UnsignedByteType);
    map.minFilter=map.magFilter=T.LinearFilter;map.generateMipmaps=false;map.needsUpdate=true;return map;
  }
  function sky(T,scene,u){
    const material=new T.ShaderMaterial({side:T.BackSide,depthTest:false,depthWrite:false,fog:false,uniforms:u,
      vertexShader:`varying vec3 skyRay;void main(){skyRay=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec3 skyRay;uniform sampler2D skyNoise;uniform float skyKind,skyTime;
      uniform vec3 skyTop,skyRim,skySunRay,skyCloud,skyBaseCloud;
      float hsh(vec2 p){vec3 f=fract(vec3(p.xyx)*.1031);f+=dot(f,f.yzx+31.3);return fract((f.x+f.y)*f.z);}
      float stars(vec2 uv,float scale,float threshold){
        vec2 s=uv*scale,id=floor(s);float seed=hsh(id);
        vec2 offset=(vec2(hsh(id+17.),hsh(id+67.))-.5)*.68;
        vec2 d=fract(s)-.5-offset;
        float radius=.055+.095*hsh(id+47.);float aa=max(.025,min(.19,fwidth(s.y)*.55));
        return smoothstep(threshold,1.,seed)*(1.-smoothstep(radius-aa,radius+aa,length(d)));
      }
      vec3 curtain(float az,float elev,float shift,float xoffset){
        float t=skyTime*.042+shift,arc=az+xoffset;
        float veil=texture2D(skyNoise,vec2(arc*.15+.23,t*.027+.39)).r;
        float hem=.075+.057*sin(arc*2.8+t*.55)+.038*sin(arc*5.5-.83+t*.23)+.09*(veil-.43);
        float h=elev-hem;
        float curl=arc+.18*sin(arc*2.7-t*.52)+.085*sin(arc*6.6+t*.25);
        vec4 tex=texture2D(skyNoise,vec2(curl*.63+h*.056+t*.012,.38+t*.014+h*.048));
        float stream=texture2D(skyNoise,vec2(curl*1.90-.073*h,.63+t*.006+h*.017)).g;
        float threads=texture2D(skyNoise,vec2(curl*5.9-h*.18+t*.008,.81+t*.003+h*.034)).g;
        float slits=smoothstep(.26,.68,.58*stream+.42*tex.g);
        float folds=.12+.93*slits*(.28+.72*smoothstep(.25,.72,threads));
        float coverage=.17+.83*smoothstep(.28,.65,texture2D(skyNoise,vec2(arc*.27+.22,t*.011+.58)).g);
        float plume=.61+.74*tex.r;
        float base=smoothstep(-.019,.021,h)*exp(-max(h,0.)*(14.3-3.3*plume));
        float glow=exp(-abs(h+.002)*44.);
        vec3 green=vec3(.019,.62,.32)*base*(.16+folds)+vec3(.024,.16,.11)*glow;
        float purple=smoothstep(.05,.13,h)*exp(-max(0.,h-.09)*10.);
        float hemDistance=(h+.009)/.014;
        float pinkHem=exp(-hemDistance*hemDistance)*(.22+.78*slits);
        return coverage*plume*(green+purple*vec3(.40,.040,.34)*(.23+folds)+pinkHem*vec3(.19,.018,.088))*(.54+.58*veil);
      }
      void main(){
        vec3 d=normalize(skyRay);float h=d.y,elev=asin(d.y),az=atan(d.x,-d.z);
        float toward=max(0.,dot(d,skySunRay));
        vec2 wind=vec2(skyTime*.000060,skyTime*.000012);
        vec2 projection=d.xz/max(.055,h+.115);
        vec3 c=mix(skyRim,skyTop,smoothstep(-.11,.68,h));
        if(skyKind<.5){
          c=mix(c,vec3(.73,.39,.235),.17*exp(-abs(h-.017)*7.));
          c+=vec3(.94,.43,.14)*(.31*pow(toward,8.)+.36*pow(toward,42.));
          vec2 uv=projection*vec2(.097,.049)+wind;
          float veil=texture2D(skyNoise,uv).r;
          float wisps=texture2D(skyNoise,uv*vec2(2.2,1.21)+veil*.15).g;
          float cirrus=smoothstep(.42,.68,.47*veil+.53*wisps)*smoothstep(-.015,.12,h);
          c=mix(c,mix(vec3(.62,.39,.32),vec3(1.26,.79,.46),pow(toward,6.)),cirrus*.29);
          vec3 side=normalize(cross(vec3(0.,1.,0.),skySunRay)),top=cross(skySunRay,side);
          vec2 disc=vec2(dot(d,side),dot(d,top));float radius=length(disc);
          if(toward>.9){
            float theta=atan(disc.y,disc.x);
            float rays=pow(abs(cos(theta*3.+.37)),36.)*exp(-radius*38.)+
                       pow(abs(cos(theta*2.-.64)),64.)*exp(-radius*53.)*.38;
            float core=1.-smoothstep(.0056,.0086,radius);
            c+=vec3(1.,.75,.44)*(8.*core+1.72*exp(-radius*87.)+.54*rays);
          }
        }else if(skyKind<1.5){
          vec2 uv=projection*.11+wind*.82;
          float mass=texture2D(skyNoise,uv).r,fracture=texture2D(skyNoise,uv*1.54+mass*.18).g;
          float shadow=texture2D(skyNoise,uv+skySunRay.xz*.021).r;
          float bank=smoothstep(.25,.74,.74*mass+.26*fracture)*smoothstep(-.08,.22,h);
          float lit=clamp(.58+3.2*(mass-shadow),0.,1.);
          c=mix(c,mix(skyBaseCloud*.80,skyCloud*1.03,lit),bank*.73);
          c+=vec3(.18,.20,.23)*pow(toward,21.)*(.95-.62*bank);
        }else{
          c+=vec3(.008,.026,.027)*exp(-abs(h-.045)*5.);
          float seedStars=stars(vec2(az,elev),112.,.966)+.38*stars(vec2(az+.4,elev-.52),178.,.955);
          c+=vec3(.69,.82,1.02)*seedStars*smoothstep(.015,.18,h);
          c+=curtain(az,elev,0.,.1)*.99+curtain(az,elev-.105,2.57,.59)*.33;
        }
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
    });
    const mesh=new T.Mesh(new T.SphereGeometry(2600,36,20),material);mesh.frustumCulled=false;mesh.renderOrder=-2000;scene.add(mesh);return mesh;
  }
  function inversion(T,scene,u){
    const geometry=new T.PlaneGeometry(2500,2050,76,62);
    geometry.rotateX(-Math.PI/2);geometry.translate(0,0,-665);
    const material=new T.ShaderMaterial({side:T.DoubleSide,depthWrite:false,transparent:true,uniforms:u,
      vertexShader:`uniform sampler2D skyNoise;uniform float skyTime,cloudBase;
        varying vec3 vCloudPos;varying float vUnder;
        void main(){
          vec2 uv=position.xz*.00086+vec2(skyTime*.000025,-skyTime*.000008);
          vec4 low=texture2D(skyNoise,uv);
          float up=55.*(low.r-.48)+17.*(low.g-.48)+7.*(texture2D(skyNoise,uv*2.12-.23).g-.48);
          vCloudPos=vec3(position.x,cloudBase+up,position.z);vUnder=low.r;
          gl_Position=projectionMatrix*viewMatrix*vec4(vCloudPos,1.);
        }`,
      fragmentShader:`uniform sampler2D skyNoise;uniform float skyTime,skyKind,cloudBase;uniform vec3 skyCloud,skyBaseCloud,skySunRay;
        varying vec3 vCloudPos;varying float vUnder;
        void main(){
          vec2 drift=vec2(skyTime*.000025,-skyTime*.000008),uv=vCloudPos.xz*.00086+drift;
          vec4 base=texture2D(skyNoise,uv);vec4 detail=texture2D(skyNoise,uv*2.18-.23);
          float bank=.62*base.r+.24*base.g+.14*detail.g;
          float sunward=texture2D(skyNoise,uv+skySunRay.xz*.013).r;
          float lit=clamp(.44+(base.r-sunward)*4.6+(detail.g-.5)*.34+.14*vUnder,0.,1.);
          float footprint=(1.-smoothstep(750.,1200.,abs(vCloudPos.x)))*(1.-smoothstep(-130.,295.,vCloudPos.z))*smoothstep(-1680.,-1440.,vCloudPos.z);
          float distanceToEye=distance(vCloudPos,cameraPosition);
          float coverage=smoothstep(.245,.56,bank)*footprint*smoothstep(32.,158.,distanceToEye);
          // The inhabited valley is below the inversion. A clearing above the river
          // allows the player to see the rolled dirt and the profile of approaching rails.
          float belowCloud=1.-smoothstep(cloudBase-12.,cloudBase+46.,cameraPosition.y);
          float inPark=(1.-smoothstep(-245.,-105.,cameraPosition.z))*(1.-smoothstep(135.,270.,abs(cameraPosition.x-12.)));
          coverage*=1.-.95*inPark*belowCloud*(1.-smoothstep(175.,670.,distanceToEye));
          // From underneath, this is a dispersed ceiling. An opaque two-sided
          // sheet would leave the mountain tips apparently disconnected from their bases.
          float underside=1.-smoothstep(-24.,108.,cameraPosition.y-vCloudPos.y);
          coverage*=1.-.70*underside*smoothstep(220.,980.,distanceToEye);
          float separation=abs(cameraPosition.y-cloudBase);
          coverage*=mix(.17,.82,smoothstep(20.,112.,separation));
          if(coverage<.01)discard;
          vec3 tint=mix(skyBaseCloud,skyCloud,lit);
          tint=mix(tint,skyCloud,.19*smoothstep(350.,1620.,distanceToEye));
          gl_FragColor=vec4(tint,coverage);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    const mesh=new T.Mesh(geometry,material);mesh.frustumCulled=false;mesh.renderOrder=3;scene.add(mesh);
  }
  function headlight(T,scene){
    const spot=new T.SpotLight(0xffefd9,0,68,.485,.92,2);
    spot.castShadow=true;spot.shadow.mapSize.set(1024,1024);
    spot.shadow.camera.near=.24;spot.shadow.camera.far=63;spot.shadow.bias=-.00042;spot.shadow.normalBias=.017;
    scene.add(spot,spot.target);
    const coneGeo=new T.ConeGeometry(1,1,40,1,true);coneGeo.translate(0,-.5,0);
    const coneMat=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,
      blending:T.AdditiveBlending,uniforms:{mistTime:{value:0}},
      vertexShader:`varying vec3 localBeam;varying vec3 beamWorld;varying vec3 radialNormal;
        void main(){localBeam=position;beamWorld=(modelMatrix*vec4(position,1.)).xyz;radialNormal=normalize(mat3(modelMatrix)*vec3(normal.x,0.,normal.z));
          gl_Position=projectionMatrix*viewMatrix*vec4(beamWorld,1.);}`,
      fragmentShader:`varying vec3 localBeam;varying vec3 beamWorld;varying vec3 radialNormal;uniform float mistTime;
        void main(){float t=-localBeam.y;
          float incidence=abs(dot(normalize(cameraPosition-beamWorld),normalize(radialNormal)));
          float strands=.91+.09*sin(beamWorld.x*.7+beamWorld.y*1.3+beamWorld.z*.38+mistTime*.52);
          float alpha=smoothstep(.001,.030,t)*exp(-t*3.1)*(1.-smoothstep(.75,1.,t))*smoothstep(.035,.36,incidence)*.069;
          gl_FragColor=vec4(.74,.78,.71,alpha*strands);}`
    });
    const cone=new T.Mesh(coneGeo,coneMat);cone.frustumCulled=false;cone.renderOrder=5;scene.add(cone);
    const down=new T.Vector3(0,-1,0),dir=new T.Vector3(),guided=new T.Vector3(),q=new T.Quaternion(),n=new T.Vector3();
    const reach=24;
    cone.scale.setScalar(reach);cone.scale.x=cone.scale.z=Math.tan(spot.angle*.80)*reach;
    function move(s,model,terrain,t,active){
      spot.intensity=active?195:0;spot.shadow.autoUpdate=active;cone.visible=active;
      if(!active)return;
      const mount=model?.lampMount||model?.headAnchor,base=model?.root;
      if(mount){
        mount.getWorldPosition(spot.position);mount.getWorldQuaternion(q);
        dir.set(0,-.08,-1).applyQuaternion(q).normalize();
        if(!model.lampMount)spot.position.addScaledVector(dir,.16);
      }else{
        spot.position.set(s.position.x,s.position.y+1.57,s.position.z);dir.set(Math.sin(s.heading),-.20,-Math.cos(s.heading)).normalize();
        if(base)spot.position.addScaledVector(dir,.14);
      }
      if(s.grounded){
        const horizontal=Math.hypot(dir.x,dir.z);
        if(horizontal>.05){
          const x=dir.x/horizontal,z=dir.z/horizontal;
          terrain.getContactNormal(s.position.x,s.position.z,n);
          guided.set(x,-(n.x*x+n.z*z)/Math.max(.2,n.y)-.16,z).normalize();
          dir.lerp(guided,.66).normalize();
        }
      }
      spot.target.position.copy(spot.position).addScaledVector(dir,25);
      cone.position.copy(spot.position);cone.quaternion.setFromUnitVectors(down,dir);
      coneMat.uniforms.mistTime.value=t;
    }
    return {move,spot};
  }
  function create(T,scene,renderer,camera,terrain){
    const U=value=>({value});
    const sun=new T.DirectionalLight(0xffffff,1),fill=new T.DirectionalLight(0xc9daeb,.2),hemi=new T.HemisphereLight(0xaac8e9,0xb9b6af,.34);
    sun.castShadow=true;const resolution=matchMedia('(max-width: 640px)').matches?1024:2048;
    sun.shadow.mapSize.set(resolution,resolution);
    const extent=74;
    Object.assign(sun.shadow.camera,{left:-extent,right:extent,top:extent,bottom:-extent,near:.7,far:390});
    sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00024;sun.shadow.normalBias=.034;
    fill.position.set(13,49,61);scene.add(sun,sun.target,fill,hemi);
    renderer.toneMapping=T.ACESFilmicToneMapping;renderer.outputColorSpace=T.SRGBColorSpace;
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
    scene.fog=null;scene.background=new T.Color(0xa6bbc6);
    const direction=new T.Vector3(),fogColor=new T.Color(),tex=noiseTexture(T);
    const mask=horizonTexture(T,terrain,sunRay(T,palettes.sunset));
    const u={skyKind:U(0),skyTime:U(0),skySunRay:U(direction),skyNoise:U(tex),skyTop:U(new T.Color()),skyRim:U(new T.Color()),
      skyCloud:U(new T.Color()),skyBaseCloud:U(new T.Color()),cloudBase:U(167),
      atmoRidge:U(mask),atmoFog:U(fogColor),atmoDensity:U(new T.Vector3()),atmoRidgeAmount:U(.94)};
    const dome=sky(T,scene,u);inversion(T,scene,u);
    const head=headlight(T,scene),wrapped=new WeakSet();
    const info={id:'sunset',sunDirection:direction,sunColor:sun.color,sunStrength:sun.intensity,fogColor,applyMaterial};
    const right=new T.Vector3(),up=new T.Vector3(),focal=new T.Vector3(),point=new T.Vector3(),vertical=new T.Vector3(0,1,0);
    let time=0,ready=false;
    function set(id){
      if(!Object.hasOwn(palettes,id))id='sunset';
      if(ready&&id===info.id)return info;
      const p=palettes[id];info.id=id;ready=true;
      u.skyKind.value=id==='sunset'?0:id==='overcast'?1:2;
      direction.copy(sunRay(T,p));u.skyTop.value.setHex(p.sky);u.skyRim.value.setHex(p.horizon);
      u.skyCloud.value.setHex(p.cloud);u.skyBaseCloud.value.setHex(p.shadow);u.cloudBase.value=p.base;
      u.atmoDensity.value.set(p.density,p.thickness,p.base);u.atmoRidgeAmount.value=id==='sunset'?.95:0;
      fogColor.setHex(p.fog);scene.background.copy(fogColor);
      sun.color.setHex(p.sun);sun.intensity=p.power;info.sunStrength=p.power;
      fill.color.setHex(id==='aurora'?0x909cda:id==='sunset'?0xc2c7e5:0xc6d9ed);fill.intensity=p.fill;
      hemi.color.setHex(p.upper);hemi.groundColor.setHex(p.ground);hemi.intensity=p.hemi;
      renderer.toneMappingExposure=p.exposure;
      right.crossVectors(vertical,direction).normalize();up.crossVectors(direction,right).normalize();
      head.spot.intensity=id==='aurora'?195:0;head.spot.shadow.autoUpdate=id==='aurora';
      return info;
    }
    function applyMaterial(m,exterior=false){
      if(!m||wrapped.has(m)||m.isShaderMaterial)return m;
      wrapped.add(m);const old=m.onBeforeCompile,oldKey=m.customProgramCacheKey.bind(m),key=oldKey();
      m.customProgramCacheKey=()=>key+'-valley-atmosphere-3'+(exterior?'-exterior':'');
      m.onBeforeCompile=function(shader,webgl){
        old.call(this,shader,webgl);
        for(const name of ['atmoRidge','atmoFog','atmoDensity','atmoRidgeAmount','skySunRay','skyKind','skyTop','skyRim'])shader.uniforms[name]=u[name];
        shader.vertexShader=`varying vec4 atmoWorldShade;uniform sampler2D atmoRidge;uniform float atmoRidgeAmount;
          `+shader.vertexShader.replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
          vec4 ap=vec4(transformed,1.);
          #ifdef USE_BATCHING
          ap=batchingMatrix*ap;
          #endif
          #ifdef USE_INSTANCING
          ap=instanceMatrix*ap;
          #endif
          ap=modelMatrix*ap;
          ${exterior?'atmoWorldShade=vec4(ap.xyz,1.);':`
          vec2 posUV=((ap.xz+1000.)/2000.*256.+.5)/257.;
          vec2 packedH=texture2D(atmoRidge,posUV).rg;
          float farBlock=(packedH.x*65280.+packedH.y*255.)*(1600./65535.)-200.;
          atmoWorldShade=vec4(ap.xyz,1.-atmoRidgeAmount*smoothstep(.55,6.2,farBlock-ap.y));`}`);
        const direct=T.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );',`getDirectionalLightInfo( directionalLight, directLight );
          #if ( UNROLLED_LOOP_INDEX == 0 )
          directLight.color*=atmoWorldShade.w;
          #endif`);
        shader.fragmentShader=`varying vec4 atmoWorldShade;uniform vec3 atmoFog,atmoDensity,skySunRay,skyTop,skyRim;uniform float skyKind;
        `+shader.fragmentShader.replace('#include <lights_fragment_begin>',direct)
          .replace('#include <opaque_fragment>',`
          vec3 airPath=atmoWorldShade.xyz-cameraPosition;
          float rangeAir=length(airPath),baseAir=atmoDensity.z;
          float eyeMedium=exp(-clamp((cameraPosition.y-baseAir)/96.,-1.,6.));
          float endMedium=exp(-clamp((atmoWorldShade.y-baseAir)/96.,-1.,6.));
          float logRatio=log(max(eyeMedium,.0001)/max(endMedium,.0001));
          float integrated=abs(logRatio)>.025?(eyeMedium-endMedium)/logRatio:.5*(eyeMedium+endMedium);
          float opticalDepth=rangeAir*(atmoDensity.x+atmoDensity.y*integrated);
          float nearPark=(1.-smoothstep(-245.,-105.,cameraPosition.z))*(1.-smoothstep(135.,270.,abs(cameraPosition.x-12.)));
          float underBank=1.-smoothstep(baseAir-12.,baseAir+46.,cameraPosition.y);
          float clearDistance=155.*(1.-exp(-rangeAir/160.));
          opticalDepth*=1.-nearPark*underBank*clearDistance/max(1.,rangeAir);
          // A low observer sees a shallow valley haze plus a much deeper aerosol
          // column. The latter still scatters on rays aimed at high summits.
          float distantColumn=underBank*smoothstep(310.,1500.,rangeAir);
          float elevated=clamp((cameraPosition.y+atmoWorldShade.y)*.5-baseAir,0.,1500.);
          float broadHaze=rangeAir*(atmoDensity.x+.67*atmoDensity.y*exp(-elevated/680.));
          opticalDepth=mix(opticalDepth,broadHaze,.83*distantColumn);
          ${exterior?'if(skyKind==1.)opticalDepth*=.94;':''}
          vec3 ray=airPath/max(rangeAir,.01);
          vec3 horizon=mix(skyRim,skyTop,smoothstep(-.11,.68,ray.y));
          vec3 airTint=atmoFog;
          if(skyKind<.5){
            float forward=pow(max(0.,dot(ray,skySunRay)),8.);
            airTint=mix(airTint,vec3(.98,.54,.29),.41*forward);
            horizon+=vec3(.94,.43,.14)*.31*forward;
          }
          airTint=mix(airTint,horizon,.50*distantColumn);
          outgoingLight=mix(airTint,outgoingLight,exp(-opticalDepth));
          #include <opaque_fragment>`);
      };
      m.needsUpdate=true;return m;
    }
    function update(s,dt,model){
      time+=Math.max(0,Math.min(dt,.16));u.skyTime.value=time;dome.position.copy(camera.position);
      const v=s.velocity,h=Math.hypot(v.x,v.z),p=s.position;
      focal.set(p.x+(h>1?v.x/h*10:0),p.y,p.z+(h>1?v.z/h*10:0));
      const texel=2*extent/resolution;
      const x=Math.round(focal.dot(right)/texel)*texel,y=Math.round(focal.dot(up)/texel)*texel;
      point.copy(right).multiplyScalar(x).addScaledVector(up,y).addScaledVector(direction,focal.dot(direction));
      sun.target.position.copy(point);sun.position.copy(point).addScaledVector(direction,182);
      head.move(s,model,terrain,time,info.id==='aurora');
    }
    set('sunset');return {set,update,applyMaterial,info};
  }
  globalThis.ValleyAtmosphere={create};
})();
