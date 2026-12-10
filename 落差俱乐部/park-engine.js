/* A single GL context serves the original trails and the expedition scenes. */
(() => {
  'use strict';
  const skies={
    day:['#4b92b0','#deece6','#fff5ca','#ffedd1',.74],
    sunset:['#615d96','#f4ac80','#ffd99b','#ffd2a4',.19],
    bluehour:['#293859','#b6a3b7','#efc9ba','#b4c7ed',.10],
    night:['#0c1930','#405975','#cbe2e7','#b6cbeb',.54]
  };
  let weatherNoise;
  function cloudTexture(T){
    if(weatherNoise)return weatherNoise;
    const size=128,rgba=new Uint8Array(size*size*4);
    let seed=87241;
    for(let i=0;i<rgba.length;i+=4){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      rgba[i]=seed>>>24;rgba[i+1]=(seed>>>16)&255;rgba[i+2]=(seed>>>8)&255;rgba[i+3]=255;
    }
    weatherNoise=new T.DataTexture(rgba,size,size);
    weatherNoise.wrapS=weatherNoise.wrapT=T.RepeatWrapping;
    weatherNoise.minFilter=T.LinearMipmapLinearFilter;weatherNoise.magFilter=T.LinearFilter;
    weatherNoise.generateMipmaps=true;weatherNoise.needsUpdate=true;
    return weatherNoise;
  }
  function skyMaterial(T){
    return new T.ShaderMaterial({
      side:T.BackSide,depthWrite:false,depthTest:false,
      uniforms:{top:{value:new T.Color()},rim:{value:new T.Color()},sun:{value:new T.Color()},ray:{value:new T.Vector3()},clock:{value:0},cloud:{value:.2},stars:{value:0},noiseField:{value:cloudTexture(T)}},
      vertexShader:'varying vec3 worldRay;void main(){worldRay=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec3 worldRay;uniform vec3 top,rim,sun,ray;uniform float clock,cloud,stars;uniform sampler2D noiseField;
        float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float density(vec2 p){
          return dot(vec3(texture2D(noiseField,p).r,texture2D(noiseField,p*2.17+.19).g,texture2D(noiseField,p*5.13-.07).b),vec3(.53,.31,.16));
        }
        void main(){vec3 d=normalize(worldRay);float h=d.y;
          vec3 c=mix(rim,top,smoothstep(-.08,.67,h));float light=max(0.,dot(d,ray));
          c+=sun*(.24*pow(light,14.)+.24*pow(light,68.)+.78*smoothstep(.99955,.99984,light));
          vec2 a=d.xz/max(.075,h+.15)*vec2(.023,.035)+vec2(clock*.000046,0.);
          float mass=density(a),shadowMass=density(a+ray.xz*.0019);
          float cover=smoothstep(.57-cloud*.22,.76-cloud*.21,mass)*smoothstep(-.043,.085,h);
          float lit=clamp(.43+(mass-shadowMass)*4.9+.2*light,0.,1.);
          vec3 cloudShade=mix(top*.68,rim*.8,.56),cloudLight=mix(rim,sun,.34+light*.25);
          vec3 billow=mix(cloudShade,cloudLight,lit);
          float silver=pow(light,12.)*(1.-smoothstep(.09,.34,abs(mass-(.64-cloud*.20))))*.15;
          c=mix(c,billow+silver*sun,cover*(.65+.32*cloud));
          vec2 st=vec2(atan(d.x,-d.z),h)*150.;
          c+=stars*(1.-cover)*step(.967,hash(floor(st)))*(1.-smoothstep(.025,.11,length(fract(st)-.5)))*smoothstep(.08,.24,h)*.9;
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }`
    });
  }
  function createWeather(T){
    let seed=7191;const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const p=new Float32Array(700*3);for(let i=0;i<p.length;i++)p[i]=random();
    const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.BufferAttribute(p,3));
    const material=new T.ShaderMaterial({transparent:true,depthWrite:false,
      uniforms:{clock:{value:0},kind:{value:0},light:{value:1}},
      vertexShader:`uniform float clock,kind;varying float a;void main(){vec3 box=vec3(40.,24.,40.);vec3 loc=position*box;float fall=kind<.5?3.5:kind<1.5?13.:-.65;
        loc+=vec3(clock*(kind<1.5?1.5:.5),-clock*fall,-clock*.24);loc=mod(loc-cameraPosition+box*.5,box)-box*.5;
        vec4 eye=viewMatrix*vec4(cameraPosition+loc,1.);gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp((kind<.5?29.:kind<1.5?54.:21.)/max(eye.w-eye.z,.7),1.6,10.);
        a=(1.-smoothstep(9.,22.,length(loc)))*smoothstep(.3,2.,-eye.z);}`,
      fragmentShader:`varying float a;uniform float kind,light;void main(){vec2 p=gl_PointCoord-.5;if(kind>.5&&kind<1.5)p.x=(p.x+p.y*.27)*3.;float soft=1.-smoothstep(.26,.51,length(p));
        gl_FragColor=vec4(mix(vec3(.64,.78,.82),vec3(1.),light),soft*a*(kind>1.5?.36:.7));}`
    });
    const points=new T.Points(geometry,material);points.frustumCulled=false;points.renderOrder=12;return points;
  }
  function disposeTree(root){
    const geo=new Set(),mat=new Set(),textures=new Set();
    root.traverse(o=>{if(o.geometry)geo.add(o.geometry);if(o.material)for(const m of [].concat(o.material))mat.add(m)});
    for(const m of mat){for(const v of Object.values(m))if(v?.isTexture&&!v.userData?.parkShared)textures.add(v);m.dispose()}
    for(const g of geo)g.dispose();for(const t of textures)t.dispose();
  }
  function create(canvas){
    const T=window.THREE,attributes={antialias:true,powerPreference:'high-performance',alpha:false,depth:true,stencil:false};
    const context=canvas.getContext('webgl2',attributes)||canvas.getContext('webgl',attributes);
    if(!context)throw new Error('此设备未提供 WebGL 上下文');
    const renderer=new T.WebGLRenderer({canvas,context,...attributes});
    renderer.outputColorSpace=T.SRGBColorSpace;
    const cache=new Map(), paletteColor=new T.Color();
    let legacy=null,active=null,width=0,height=0,scale=1;
    function setScale(v){
      scale=v;resize();
    }
    function resize(){
      width=Math.max(1,Math.round(canvas.clientWidth));height=Math.max(1,Math.round(canvas.clientHeight));
      const ratio=Math.min(devicePixelRatio||1,1.55)*scale;
      if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio);
      if(canvas.width!==Math.floor(width*ratio)||canvas.height!==Math.floor(height*ratio))renderer.setSize(width,height,false);
      legacy?.setScale(scale);
    }
    function build(id){
      const scene=new T.Scene(),root=new T.Group(),camera=new T.PerspectiveCamera(60,width/height,.09,1900);
      scene.add(root);scene.background=new T.Color();scene.fog=new T.FogExp2('#bbd2cf',.0024);
      const ambient=new T.HemisphereLight(0xedf8ff,0x89836e,1.7),sun=new T.DirectionalLight(0xffe7bf,2);
      const sky=new T.Mesh(new T.SphereGeometry(900,24,14),skyMaterial(T)),precip=createWeather(T);
      sky.frustumCulled=false;sky.renderOrder=-1000;scene.add(ambient,sun,sky,precip);
      const game=ParkSports[id].scene({T,scene,root,camera});
      return {id,scene,root,camera,ambient,sun,sky,precip,game,style:''};
    }
    function discard(e){
      const free=()=>{e.game.dispose?.();disposeTree(e.scene);e.scene.clear()};
      if(e.warming)e.warming.then(free,free);else free();
    }
    function load(id){
      let e=cache.get(id);
      if(e){cache.delete(id);cache.set(id,e);return e}
      if(cache.size>=2){
        const key=[...cache.keys()].find(k=>k!==active)??cache.keys().next().value;
        discard(cache.get(key));cache.delete(key);
      }
      e=build(id);cache.set(id,e);return e;
    }
    function atmosphere(e,s){
      const {sky,precip,ambient,sun,scene}=e,u=sky.material.uniforms,w=s.weather,key=s.light+'/'+w,dive=s.sport==='dive';
      if(e.style!==key){
        e.style=key;const c=skies[s.light]||skies.day,storm=w==='snowfall',fog=w==='inversion',night=s.light==='night';
        sky.visible=!dive;u.top.value.set(c[0]);u.rim.value.set(c[1]);u.sun.value.set(c[2]);
        u.ray.value.set(-.51,c[4],-.81).normalize();u.stars.value=night?1:0;
        u.cloud.value=storm?.96:fog?.8:w==='flurry'?.58:.16;
        paletteColor.set(dive?(night?'#0a343e':s.light==='sunset'?'#287478':'#2f8c98'):(storm?'#a2b5bf':c[1]));
        if(storm||fog){u.top.value.lerp(paletteColor,storm?.58:.26);u.rim.value.lerp(paletteColor,.53)}
        scene.background.set(paletteColor);scene.fog.color.set(paletteColor);
        scene.fog.density=dive?(storm?.031:fog?.024:.013):fog?.0085:storm?.0052:.0019;
        ambient.color.set(night?'#b3c5df':s.light==='bluehour'?'#b8c6df':'#e7eff1');
        ambient.groundColor.set(dive?'#447b75':'#808573');ambient.intensity=night?1.03:storm?1.5:1.85;
        sun.color.set(c[3]);sun.intensity=(night?.85:1.85)*(storm?.60:1);
        sun.position.copy(u.ray.value).multiplyScalar(90);sun.position.y=Math.max(sun.position.y,19);
        precip.visible=dive||storm||(s.sport==='snowmobile'&&w==='flurry');
        precip.geometry.setDrawRange(0,dive?310:storm?700:190);
        precip.material.uniforms.kind.value=dive?2:s.sport==='snowmobile'?0:1;
        precip.material.uniforms.light.value=night?.3:.93;
      }
      u.clock.value=s.time;precip.material.uniforms.clock.value=s.time;
    }
    function setView(e,s){
      const cam=e.camera;
      cam.aspect=width/height;cam.clearViewOffset();atmosphere(e,s);
      e.game.render(s);
      if(s.mode==='preview'&&!s.inspectView){
        const portrait=width<height;
        cam.setViewOffset(width,height,-width*(portrait?.05:.16),height*(portrait?.12:0),width,height);
      }
      if(s.lookYaw)cam.rotateY(-s.lookYaw);if(s.lookPitch)cam.rotateX(s.lookPitch);
      cam.updateProjectionMatrix();e.sky.position.copy(cam.position);
    }
    const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    function legacyWorld(){
      if(!legacy)legacy=RidgeWorld.create(canvas,renderer);
      return legacy;
    }
    async function prepare(s,stillSelected){
      const scanSet={mtb:'trail',skate:'rock',wingsuit:'rock',skydive:'grass',bungee:'rock',horse:'grass',offroad:'rock',climb:'rock'}[s.sport];
      const decoded=scanSet?ParkScans.ready(T,scanSet+'-diff',scanSet+'-nor'):Promise.resolve();
      if(!window.ParkSports?.[s.sport]){
        const old=legacyWorld();
        if(old.prepare)await Promise.all([old.prepare(s,stillSelected),decoded]);
        else{await nextFrame();if(stillSelected())old.render(s)}
        return;
      }
      const e=load(s.sport);
      if(e.warm)return;
      if(e.warming)return e.warming;
      e.warming=(async()=>{
        await nextFrame();if(!stillSelected())return;
        setView(e,s);renderer.shadowMap.enabled=false;
        await Promise.all([decoded,renderer.compileAsync?.(e.scene,e.camera)]);
        await nextFrame();
        if(!stillSelected()||cache.get(s.sport)!==e)return;
        // The atlas covers the canvas while textures and the first draw are issued.
        renderer.render(e.scene,e.camera);e.warm=true;
      })().finally(()=>{e.warming=null});
      return e.warming;
    }
    function render(s){
      if(!window.ParkSports?.[s.sport]){
        const old=legacyWorld();if(active!=='legacy')old.setScale(scale);
        active='legacy';old.render(s);return;
      }
      const e=cache.get(s.sport)||load(s.sport);
      active=s.sport;renderer.shadowMap.enabled=false;
      setView(e,s);renderer.render(e.scene,e.camera);e.warm=true;
    }
    function dispose(){for(const e of cache.values())discard(e);cache.clear();if(legacy)legacy.dispose();else renderer.dispose();}
    resize();return {render,resize,setScale,prepare,dispose,stats:()=>({calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,scale})};
  }
  window.ParkEngine={create};
})();
