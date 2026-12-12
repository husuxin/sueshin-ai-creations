/* Time-of-day lighting, atmospheric scattering and the head-mounted lamp.
   World coordinates are the terrain's metres. The sun and its horizon mask share the same azimuth. */
(() => {
  'use strict';
  const times=['noon','sunset','alpenglow','aurora'];
  const daySeconds=480;
  const palettes={
    noon:{elevation:54,azimuth:-48,sun:0xfff7e9,power:3.18,hemi:.67,upper:0xabcfff,ground:0xa2bbd4,
      fill:.24,fillTint:0xcbdffd,sky:0x205fae,horizon:0x98c6e7,fog:0xa0bdd5,cloud:0xf0f5f3,shadow:0x9dafbf,night:0,warmth:0,pink:0,exposure:1.04},
    sunset:{elevation:14,azimuth:-16,sun:0xffc898,power:3.46,hemi:.52,upper:0xb2d3ff,ground:0xb8b7c2,
      fill:.24,fillTint:0xc2c7e5,sky:0x527ba4,horizon:0xf4af84,fog:0xdab4a4,cloud:0xffc49e,shadow:0x9991a1,night:0,warmth:1,pink:.1,exposure:1.04},
    alpenglow:{elevation:6,azimuth:11,sun:0xffb5af,power:1.18,hemi:.55,upper:0x9fb5e5,ground:0x9f9bb1,
      fill:.28,fillTint:0xc2c1e1,sky:0x465fa7,horizon:0xf2abc5,fog:0xb4a9ca,cloud:0xf1bdd0,shadow:0x8988aa,night:.03,warmth:.17,pink:1,exposure:1.08},
    aurora:{elevation:24,azimuth:68,sun:0xb2c4f0,power:.40,hemi:.245,upper:0xaebfe4,ground:0x7f95b0,
      fill:.15,fillTint:0x909cda,sky:0x0d1634,horizon:0x304857,fog:0x415573,cloud:0x596983,shadow:0x26324d,night:1,warmth:0,pink:0,exposure:.97}
  };
  const weathers={
    clear:{cover:.085,dim:0,wind:.14,snow:0,density:.00011,thickness:.00019,base:110,bank:false},
    flurries:{cover:.39,dim:.22,wind:.42,snow:.35,density:.00028,thickness:.00063,base:178,bank:false},
    storm:{cover:.97,dim:.91,wind:1,snow:1,density:.00164,thickness:.0028,base:225,bank:false},
    inversion:{cover:.09,dim:.045,wind:.23,snow:0,density:.00022,thickness:.00175,base:167,bank:true}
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
  function horizonTexture(T,terrain){
    const side=257,width=side*2,span=terrain.max-terrain.min,step=span/(side-1);
    const minZ=terrain.minZ??terrain.min,stepZ=((terrain.maxZ??terrain.max)-minZ)/(side-1);
    const heights=new Float32Array(side*side),data=new Float32Array(side*side),out=new Uint8Array(width*width*4);
    for(let z=0;z<side;z++)for(let x=0;x<side;x++)heights[z*side+x]=terrain.getHeight(terrain.min+x*step,minZ+z*stepZ);
    // Four packed horizons share one height sampling pass and a single GPU texture.
    // Intermediate sun positions crossfade neighbouring shadow silhouettes.
    times.forEach((name,slot)=>{
    const sun=sunRay(T,palettes[name]),xPerRow=sun.x/Math.abs(sun.z)*stepZ/step,rise=sun.y/Math.abs(sun.z)*stepZ;
    const ox=(slot%2)*side,oz=Math.floor(slot/2)*side;
    for(let z=0;z<side;z++)for(let x=0;x<side;x++){
      const i=z*side+x,h=heights[i];
      const px=x+xPerRow;
      let projected=h-30;
      if(z>0&&px>=0&&px<=side-1){
        const ix=Math.min(side-2,Math.floor(px)),f=px-ix,row=(z-1)*side;
        projected=data[row+ix]*(1-f)+data[row+ix+1]*f-rise;
      }
      data[i]=Math.max(h,projected);
      const q=Math.round(Math.max(0,Math.min(1,(projected+200)/1600))*65535);
      const k=4*((oz+z)*width+ox+x);out[k]=q>>8;out[k+1]=q&255;out[k+3]=255;
    }
    });
    const map=new T.DataTexture(out,width,width,T.RGBAFormat,T.UnsignedByteType);
    map.minFilter=map.magFilter=T.LinearFilter;map.generateMipmaps=false;map.needsUpdate=true;return map;
  }
  function sky(T,scene,u){
    const material=new T.ShaderMaterial({side:T.BackSide,depthTest:false,depthWrite:false,fog:false,uniforms:u,
      vertexShader:`varying vec3 skyRay;void main(){skyRay=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec3 skyRay;uniform sampler2D skyNoise;uniform float skyTime,skyNight,skyWarmth,skyPink,skyCover,skyWind;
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
        vec2 wind=vec2(.000055,.000019)*skyTime*(.35+skyWind*1.8);
        vec2 projection=d.xz/max(.065,h+.145);
        float upperEdge=mix(.41,.61,max(skyNight,max(skyWarmth,skyPink)));
        float high=smoothstep(-.10,upperEdge,h),rim=exp(-abs(h-.025)*7.6);
        vec3 c=mix(skyRim,skyTop,high);
        c=mix(c,vec3(.73,.39,.235),skyWarmth*.17*rim);
        c+=vec3(.59,.17,.30)*skyPink*rim*.38;
        float openSun=(1.-skyCover*.94)*(1.-skyNight);
        vec3 halo=mix(vec3(.80,.89,.99),vec3(1.,.55,.27),skyWarmth);
        c+=halo*(.12+.24*skyWarmth)*pow(toward,12.)*openSun;
        if(toward>.94&&openSun>.04){
          vec3 side=normalize(cross(vec3(0.,1.,0.),skySunRay)),top=cross(skySunRay,side);
          vec2 disc=vec2(dot(d,side),dot(d,top));float radius=length(disc);
          float theta=atan(disc.y,disc.x);
          float rays=pow(abs(cos(theta*3.+.37)),36.)*exp(-radius*38.)+
                     pow(abs(cos(theta*2.-.64)),64.)*exp(-radius*53.)*.38;
          float core=1.-smoothstep(.0056,.0084,radius);
          c+=mix(vec3(1.,.99,.94),vec3(1.,.75,.44),skyWarmth)*
              (8.*core+1.38*exp(-radius*87.)+(.11+.42*skyWarmth)*rays)*openSun;
        }
        if(skyNight>.018){
          float starfield=stars(vec2(az,elev),112.,.966)+.38*stars(vec2(az+.4,elev-.52),178.,.955);
          c+=skyNight*(vec3(.69,.82,1.02)*starfield*smoothstep(.015,.18,h)+
             curtain(az,elev,0.,.1)*.99+curtain(az,elev-.105,2.57,.59)*.33);
        }
        vec2 uv=projection*vec2(.105,.080)+wind;
        float mass=texture2D(skyNoise,uv).r;
        float fibre=texture2D(skyNoise,uv*vec2(1.89,1.18)+mass*.18).g;
        // Wind shear breaks up the lower cumulus deck. A second sample along
        // the solar ray gives the upper cloud edge separate illumination.
        vec2 bankUV=d.xz/max(.09,h+.14)*.33+wind*2.5;
        vec3 patches=texture2D(skyNoise,bankUV).rgb;
        vec2 pocket=bankUV*2.13+patches.gb*.087;
        vec3 clumps=texture2D(skyNoise,pocket).rgb;
        float wisps=texture2D(skyNoise,pocket*3.4+clumps.rb*.09).g;
        float bank=.40*patches.r+.34*clumps.r+.16*clumps.g+.10*wisps;
        float sunward=texture2D(skyNoise,pocket+.027*skySunRay.xz).r;
        float billow=smoothstep(.54,.645,bank)*smoothstep(.016,.103,h)*(1.-smoothstep(.30,.55,h));
        float silver=clamp(.74+1.35*(clumps.r-sunward)+.6*(.53-bank)+.16*wisps,0.,1.);
        vec3 vapour=mix(skyBaseCloud,skyCloud,silver);
        vapour+=halo*max(0.,.73-bank)*pow(toward,3.)*.9;
        c=mix(c,vapour,billow*(.64+.23*skyWarmth)*(1.-skyCover)*(1.-skyNight));
        float field=.68*mass+.32*fibre;
        float cover=smoothstep(.68-.43*skyCover,.86-.44*skyCover,field);
        float ceiling=skyCover*mix(.04+.82*cover,.67+.33*cover,skyCover*skyCover);
        float massLit=clamp(.49+3.9*(mass-texture2D(skyNoise,uv+skySunRay.xz*.023).r)+.15*fibre,0.,1.);
        vec3 cloudTint=mix(skyBaseCloud,skyCloud,massLit+.12*pow(toward,6.));
        // A thin high deck catches the last light. Stretched ice filaments
        // drift across the sun more slowly than the lower weather layer.
        vec2 highUV=mat2(.92,.39,-.39,.92)*projection*vec2(.054,.139)+wind*.46;
        vec3 plume=texture2D(skyNoise,highUV+.12).rgb;
        vec2 curl=vec2(plume.b-.5,plume.r-.5);
        vec3 threads=texture2D(skyNoise,highUV*vec2(1.52,3.86)+curl*.24).rgb;
        float cirrus=smoothstep(.48,.74,.58*plume.r+.27*plume.g+.15*threads.r);
        cirrus*=(.35+.65*threads.g)*smoothstep(.01,.20,h)*(1.-skyCover)*(1.-skyNight);
        vec3 rimLight=mix(skyCloud,vec3(1.22,.66,.47),skyWarmth*.63+skyPink*.32);
        c=mix(c,rimLight,cirrus*(.46+.20*pow(toward,5.)));
        c=mix(c,cloudTint,ceiling*(.37+.63*smoothstep(-.09,.18,h)));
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
      fragmentShader:`uniform sampler2D skyNoise;uniform float skyTime,cloudBase;uniform vec3 skyCloud,skyBaseCloud,skySunRay;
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
    const mesh=new T.Mesh(geometry,material);mesh.frustumCulled=false;mesh.renderOrder=3;scene.add(mesh);return mesh;
  }
  function headlight(T,scene){
    const spot=new T.SpotLight(0xffefd9,0,68,.485,.92,2);
    spot.castShadow=true;spot.shadow.mapSize.set(1024,1024);
    spot.shadow.camera.near=.24;spot.shadow.camera.far=63;spot.shadow.bias=-.00042;spot.shadow.normalBias=.017;
    scene.add(spot,spot.target);
    const coneGeo=new T.ConeGeometry(1,1,40,1,true);coneGeo.translate(0,-.5,0);
    const coneMat=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,
      blending:T.AdditiveBlending,uniforms:{mistTime:{value:0},lampGain:{value:0}},
      vertexShader:`varying vec3 localBeam;varying vec3 beamWorld;varying vec3 radialNormal;
        void main(){localBeam=position;beamWorld=(modelMatrix*vec4(position,1.)).xyz;radialNormal=normalize(mat3(modelMatrix)*vec3(normal.x,0.,normal.z));
          gl_Position=projectionMatrix*viewMatrix*vec4(beamWorld,1.);}`,
      fragmentShader:`varying vec3 localBeam;varying vec3 beamWorld;varying vec3 radialNormal;uniform float mistTime,lampGain;
        void main(){float t=-localBeam.y;
          float incidence=abs(dot(normalize(cameraPosition-beamWorld),normalize(radialNormal)));
          float strands=.91+.09*sin(beamWorld.x*.7+beamWorld.y*1.3+beamWorld.z*.38+mistTime*.52);
          float alpha=smoothstep(.001,.030,t)*exp(-t*3.1)*(1.-smoothstep(.75,1.,t))*smoothstep(.035,.36,incidence)*.069;
          gl_FragColor=vec4(.74,.78,.71,alpha*strands*lampGain);}`
    });
    const cone=new T.Mesh(coneGeo,coneMat);cone.frustumCulled=false;cone.renderOrder=5;scene.add(cone);
    const down=new T.Vector3(0,-1,0),dir=new T.Vector3(),guided=new T.Vector3(),q=new T.Quaternion(),n=new T.Vector3();
    const reach=24;
    cone.scale.setScalar(reach);cone.scale.x=cone.scale.z=Math.tan(spot.angle*.80)*reach;
    function move(s,model,terrain,t,active){
      spot.intensity=195*active;spot.shadow.autoUpdate=active>.002;cone.visible=active>.002;
      if(!cone.visible)return;
      coneMat.uniforms.lampGain.value=active;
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
    const extent=58;
    Object.assign(sun.shadow.camera,{left:-extent,right:extent,top:extent,bottom:-extent,near:.7,far:390});
    sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.000086;sun.shadow.normalBias=.019;
    fill.position.set(13,49,61);scene.add(sun,sun.target,fill,hemi);
    renderer.toneMapping=T.ACESFilmicToneMapping;renderer.outputColorSpace=T.SRGBColorSpace;
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
    scene.fog=null;scene.background=new T.Color(0xa6bbc6);
    const direction=new T.Vector3(),fogColor=new T.Color(),tex=noiseTexture(T);
    const mask=horizonTexture(T,terrain);
    const u={skyTime:U(0),skyNight:U(0),skyWarmth:U(0),skyPink:U(0),skyCover:U(0),skyWind:U(0),
      skySunRay:U(direction),skyNoise:U(tex),skyTop:U(new T.Color()),skyRim:U(new T.Color()),
      skyCloud:U(new T.Color()),skyBaseCloud:U(new T.Color()),cloudBase:U(167),
      atmoBounds:U(new T.Vector4(terrain.min,terrain.minZ??terrain.min,terrain.max-terrain.min,(terrain.maxZ??terrain.max)-(terrain.minZ??terrain.min))),atmoRidge:U(mask),atmoMaskUV:U(new T.Vector4()),atmoMaskMix:U(0),
      atmoFog:U(fogColor),atmoDensity:U(new T.Vector3()),atmoRidgeAmount:U(.94)};
    const dome=sky(T,scene,u),cloudSea=inversion(T,scene,u);
    const head=headlight(T,scene),wrapped=new WeakSet();
    const info={id:'noon',timeOfDay:'noon',liveTime:'noon',weather:'clear',dynamic:false,phase:0,
      sunDirection:direction,sunColor:sun.color,sunStrength:sun.intensity,fogColor,skyColor:u.skyTop.value,
      daylight:1,night:0,warmth:0,windStrength:0,precipitation:0,applyMaterial};
    const right=new T.Vector3(),up=new T.Vector3(),focal=new T.Vector3(),point=new T.Vector3(),vertical=new T.Vector3(0,1,0);
    const cloudyDay={sun:0xdce7f5,upper:0xd4e5fb,ground:0xb8cad9,fillTint:0xc6d9ed,sky:0x798da3,
      horizon:0xbdcbd6,fog:0xb1c2d0,cloud:0xcad7e3,shadow:0x8494a5};
    const cloudyNight={sun:0x818eae,upper:0x879bc7,ground:0x616e81,fillTint:0x8c99bd,sky:0x18243a,
      horizon:0x344554,fog:0x39475a,cloud:0x364459,shadow:0x222c41};
    // Mix colours in linear-light space. All 16 stops are immutable, including
    // their wind-specific direct/sky ratio. A moving clock only blends two stops.
    const stops={};
    for(const [weather,w] of Object.entries(weathers)){
      stops[weather]=times.map(name=>{
        const p=palettes[name],stop={...p};
        for(const key of Object.keys(cloudyDay)){
          const grey=new T.Color(cloudyDay[key]).lerp(new T.Color(cloudyNight[key]),p.night);
          stop[key]=new T.Color(p[key]).lerp(grey,w.dim*(p.pink>.5?.78:1));
        }
        stop.power=p.power*(1-.82*w.dim);
        stop.hemi=p.hemi+.31*w.dim*(1-.76*p.night);
        stop.fill=p.fill+w.dim*(.74-.61*p.night);
        return stop;
      });
    }
    let time=0,phase=0;
    function sample(){
      const i=Math.floor(phase),j=(i+1)%times.length,w=weathers[info.weather];
      const a=stops[info.weather][i],b=stops[info.weather][j],f=phase-i,blend=f*f*(3-2*f);
      const number=key=>a[key]+(b[key]-a[key])*blend;
      const color=(dest,key)=>dest.lerpColors(a[key],b[key],blend);
      const elevation=radians(number('elevation')),az=radians(number('azimuth'));
      direction.set(Math.sin(az)*Math.cos(elevation),Math.sin(elevation),-Math.cos(az)*Math.cos(elevation));
      right.crossVectors(vertical,direction).normalize();up.crossVectors(direction,right).normalize();
      color(u.skyTop.value,'sky');color(u.skyRim.value,'horizon');color(u.skyCloud.value,'cloud');color(u.skyBaseCloud.value,'shadow');
      color(fogColor,'fog');scene.background.copy(fogColor);
      color(sun.color,'sun');color(fill.color,'fillTint');color(hemi.color,'upper');color(hemi.groundColor,'ground');
      sun.intensity=number('power');fill.intensity=number('fill');hemi.intensity=number('hemi');
      renderer.toneMappingExposure=number('exposure');
      info.night=number('night');info.warmth=number('warmth')*(1-w.dim);
      info.daylight=(1-.84*info.night)*(1-.44*w.dim);
      info.sunStrength=sun.intensity;info.windStrength=w.wind;info.precipitation=w.snow;
      info.phase=phase;info.liveTime=times[blend<.5?i:j];
      info.id=info.liveTime==='aurora'?'aurora':info.weather==='storm'?'overcast':info.liveTime;
      u.skyNight.value=info.night;u.skyWarmth.value=info.warmth;u.skyPink.value=number('pink')*(1-.66*w.dim);
      u.skyCover.value=w.cover;u.skyWind.value=w.wind;
      u.atmoDensity.value.set(w.density,w.thickness,w.base);u.cloudBase.value=w.base;cloudSea.visible=w.bank;
      u.atmoMaskUV.value.set((i%2)*.5,Math.floor(i/2)*.5,(j%2)*.5,Math.floor(j/2)*.5);
      u.atmoMaskMix.value=blend;u.atmoRidgeAmount.value=(1-w.dim*.9)*(.93-.54*info.night);
      head.spot.intensity=195*info.night**2;head.spot.shadow.autoUpdate=info.night>.045;
    }
    function conditions(timeOfDay='noon',weather='clear',dynamic=false){
      if(!Object.hasOwn(palettes,timeOfDay))timeOfDay='noon';
      if(!Object.hasOwn(weathers,weather))weather='clear';
      if(timeOfDay!==info.timeOfDay||!dynamic)phase=times.indexOf(timeOfDay);
      info.timeOfDay=timeOfDay;info.weather=weather;info.dynamic=!!dynamic;sample();
      return info;
    }
    function set(id){
      if(id==='overcast')return conditions('noon','storm');
      if(id==='aurora')return conditions('aurora','inversion');
      if(id==='noon'||id==='alpenglow')return conditions(id,'clear');
      return conditions('sunset','inversion');
    }
    function applyMaterial(m,exterior=false){
      if(!m||wrapped.has(m)||m.isShaderMaterial)return m;
      wrapped.add(m);const old=m.onBeforeCompile,oldKey=m.customProgramCacheKey.bind(m),key=oldKey();
      m.customProgramCacheKey=()=>key+'-valley-atmosphere-6'+(exterior?'-exterior':'');
      m.onBeforeCompile=function(shader,webgl){
        old.call(this,shader,webgl);
        if(exterior)shader.uniforms.skyNoise=u.skyNoise;
        for(const name of ['atmoBounds','atmoRidge','atmoMaskUV','atmoMaskMix','atmoFog','atmoDensity','atmoRidgeAmount','skySunRay','skyWarmth','skyTop','skyRim'])shader.uniforms[name]=u[name];
        shader.vertexShader=`varying vec4 atmoWorldShade;uniform sampler2D atmoRidge;uniform vec4 atmoMaskUV,atmoBounds;uniform float atmoRidgeAmount,atmoMaskMix;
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
          vec2 posUV=(clamp((ap.xz-atmoBounds.xy)/atmoBounds.zw,0.,1.)*256.+.5)/514.;
          vec2 packedH=texture2D(atmoRidge,posUV+atmoMaskUV.xy).rg;
          vec2 unpack=vec2(65280.,255.)*(1600./65535.);
          float occlusion=smoothstep(.55,6.2,dot(packedH,unpack)-200.-ap.y);
          if(atmoMaskMix>.001){
            float nextH=dot(texture2D(atmoRidge,posUV+atmoMaskUV.zw).rg,unpack)-200.;
            occlusion=mix(occlusion,smoothstep(.55,6.2,nextH-ap.y),atmoMaskMix);
          }
          atmoWorldShade=vec4(ap.xyz,1.-atmoRidgeAmount*occlusion);`}`);
        const direct=T.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );',`getDirectionalLightInfo( directionalLight, directLight );
          #if ( UNROLLED_LOOP_INDEX == 0 )
          directLight.color*=atmoWorldShade.w;
          #endif`);
        shader.fragmentShader=`varying vec4 atmoWorldShade;uniform vec3 atmoFog,atmoDensity,skySunRay,skyTop,skyRim;uniform float skyWarmth;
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
          // Seen from above, the damp valley floor scatters light well before
          // the distant ridgeline. Keep this continuous across the map seam.
          float descent=smoothstep(68.,290.,cameraPosition.y-atmoWorldShade.y);
          float basinAir=1.-smoothstep(baseAir-30.,baseAir+325.,atmoWorldShade.y);
          opticalDepth+=.00032*rangeAir*smoothstep(400.,1580.,rangeAir)*descent*basinAir;
          vec3 ray=airPath/max(rangeAir,.01);
          vec3 horizon=mix(skyRim,skyTop,smoothstep(-.11,.68,ray.y));
          vec3 airTint=atmoFog;
          if(skyWarmth>.001){
            float forward=pow(max(0.,dot(ray,skySunRay)),8.)*skyWarmth;
            airTint=mix(airTint,vec3(.98,.54,.29),.41*forward);
            horizon+=vec3(.94,.43,.14)*.31*forward;
          }
          airTint=mix(airTint,horizon,.50*distantColumn);
          outgoingLight=mix(airTint,outgoingLight,exp(-opticalDepth));
          #include <opaque_fragment>`);
      };
      m.needsUpdate=true;return m;
    }
    function update(s,dt,model,lens=camera){
      const step=Math.max(0,Math.min(dt,.16));time+=step;
      if(info.dynamic&&step>0){phase=(phase+4*step/daySeconds)%4;sample()}
      u.skyTime.value=time;dome.position.copy(lens.position);
      const v=s.velocity,h=Math.hypot(v.x,v.z),p=s.position;
      focal.set(p.x+(h>1?v.x/h*10:0),p.y,p.z+(h>1?v.z/h*10:0));
      const texel=2*extent/resolution;
      const x=Math.round(focal.dot(right)/texel)*texel,y=Math.round(focal.dot(up)/texel)*texel;
      point.copy(right).multiplyScalar(x).addScaledVector(up,y).addScaledVector(direction,focal.dot(direction));
      sun.target.position.copy(point);sun.position.copy(point).addScaledVector(direction,182);
      head.move(s,model,terrain,time,s.passenger?0:info.night**2);
    }
    conditions();return {conditions,set,update,applyMaterial,info};
  }
  globalThis.ValleyAtmosphere={create};
})();
