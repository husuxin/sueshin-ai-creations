/* Original sky and mountain weather for the ski courses. */
(() => {
  'use strict';

  const light = {
    day:     {top:'#237aa6', horizon:'#c2dce6', glow:'#fff0d0', cloud:'#edf4f1', fog:'#b3cfda', land:'#ffffff', road:'#ffffff', rock:'#ffffff', fill:'#f2fcff', key:'#ffe6c5', direction:[-18,32,-12], power:2.1},
    sunset:  {top:'#4c5594', horizon:'#fba16f', glow:'#fff2b6', cloud:'#f8d4ae', fog:'#ceb4ab', land:'#fae9de', road:'#fff1e0', rock:'#edd0c8', fill:'#d5d3fa', key:'#ffb67a', direction:[-21,6,-26], power:2.5},
    bluehour:{top:'#17254c', horizon:'#c18ea5', glow:'#dce7f5', cloud:'#8f93ae', fog:'#7d83a4', land:'#c2cbdf', road:'#dcdde8', rock:'#9caaca', fill:'#b3c7ec', key:'#efc3c0', direction:[14,7,-27], power:1.55},
    night:   {top:'#15192c', horizon:'#36485e', glow:'#bfebde', cloud:'#73889c', fog:'#30435e', land:'#ffffff', road:'#ffffff', rock:'#47627e', fill:'#a8c8e4', key:'#c4d8ee', direction:[-16,22,-18], power:.84}
  };
  const weather = {
    clear:    {fog:.0047, flakes:0, wind:0, rate:0},
    flurry:   {fog:.0061, flakes:330, wind:.72, rate:1.4},
    snowfall: {fog:.0110, flakes:2150,wind:2.1,rate:2.6},
    inversion:{fog:.0036, flakes:0, wind:0,rate:0}
  };
  const noise = `
    float hash(vec2 p) {return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float noise2(vec2 p) {vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
  `;

  function twilightSky(T) {
    const material = new T.ShaderMaterial({
      side:T.BackSide,depthWrite:false,depthTest:false,fog:false,
      uniforms:{top:{value:new T.Color()},bottom:{value:new T.Color()},glow:{value:new T.Color()},
        cloud:{value:new T.Color()},sunDir:{value:new T.Vector3()},clock:{value:0},dusk:{value:0},overcast:{value:0}},
      vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec3 dir;uniform vec3 top,bottom,glow,cloud,sunDir;uniform float clock,dusk,overcast;${noise}
        void main(){vec3 p=normalize(dir);float h=max(-.16,p.y);
          vec3 col=mix(bottom,top,smoothstep(-.09,.64,h));float s=max(0.,dot(p,normalize(sunDir)));
          col=mix(col,glow,pow(s,13.)*.42+pow(s,95.)*.29);
          float elev=max(.055,h+.115);vec2 uv=p.xz/elev+vec2(clock*.0025,0.);
          float streak=.57*noise2(uv*vec2(1.1,5.))+.27*noise2(uv*vec2(2.9,11.))+.16*noise2(uv*vec2(8.,24.));
          float veil=smoothstep(.52-overcast*.13,.77,streak)*smoothstep(-.02,.18,h);
          col=mix(col,mix(cloud,bottom,.28),overcast*.51);
          col=mix(col,cloud,veil*(.51+overcast*.29));
          float orb=smoothstep(.99968,.99986,s);col=mix(col,glow,orb*(1.-.55*veil));
          float az=atan(p.x,-p.z);vec2 st=vec2(az*62.,h*119.);vec2 cell=floor(st);
          float star=(1.-smoothstep(.024,.09,length(fract(st)-(.2+.6*vec2(hash(cell),hash(cell+37.))))))*step(.84,hash(cell+26.3));
          col+=vec3(.37,.45,.58)*star*dusk*smoothstep(.12,.48,h)*(1.-veil);
          gl_FragColor=vec4(col,1.);
          #include <colorspace_fragment>
        }`
    });
    const dome=new T.Mesh(new T.SphereGeometry(625,30,15),material);
    dome.renderOrder=-1000;dome.frustumCulled=false;
    return dome;
  }

  function snowfall(T) {
    const count=weather.snowfall.flakes;
    const positions=new Float32Array(count*3), jitter=new Float32Array(count);
    let state=113728;
    const next=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296};
    for(let i=0;i<count;i++){
      positions[i*3]=48*next();positions[i*3+1]=21*next();positions[i*3+2]=48*next();jitter[i]=next();
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.BufferAttribute(positions,3));geometry.setAttribute('flake',new T.BufferAttribute(jitter,1));
    const material=new T.ShaderMaterial({transparent:true,depthWrite:false,
      uniforms:{clock:{value:0},wind:{value:0},rate:{value:0},size:{value:1},bright:{value:1},liquid:{value:0}},
      vertexShader:`attribute float flake;uniform float clock,wind,rate,size;varying float alpha,vSeed;
        void main(){vec3 v=position;
          v.x+=clock*wind*(.55+flake*.55)+sin(clock*.86+flake*34.)*.24;
          v.y-=clock*rate*(.66+flake*.74);v.z+=sin(clock*.66+position.x)*.3;
          vec3 bounds=vec3(48.,21.,48.);vec3 local=mod(v-cameraPosition+bounds*.5,bounds)-bounds*.5;
          vec4 eye=viewMatrix*vec4(cameraPosition+local,1.);gl_Position=projectionMatrix*eye;
          gl_PointSize=clamp((30.+flake*69.)*size/max(-eye.z,1.1),1.1,9.);
          alpha=smoothstep(.55,2.3,-eye.z)*(1.-smoothstep(15.,27.,length(local)))*(.31+.55*flake);vSeed=flake;
        }`,
      fragmentShader:`varying float alpha,vSeed;uniform float bright,liquid;void main(){
        vec2 q=gl_PointCoord-.5;q.x+=q.y*.25;q.x*=1.35+3.6*liquid;
        float a=(1.-smoothstep(.21,.52,length(q)))*alpha;if(a<.018)discard;
        vec3 ice=mix(vec3(.63,.73,.84),vec3(1.),bright*.68+vSeed*.26);
        gl_FragColor=vec4(ice*(1.-.12*smoothstep(.10,.49,length(q))),a);
      }`});
    const group=new T.Points(geometry,material);group.frustumCulled=false;group.renderOrder=15;return group;
  }

  function cloudLayer(T,index) {
    const geometry=new T.CylinderGeometry(1,1,1,64,1,true);
    const material=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,
      uniforms:{clock:{value:0},layer:{value:index},tint:{value:new T.Color()},shadow:{value:new T.Color()}},
      vertexShader:`varying vec3 loc;void main(){loc=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec3 loc;uniform vec3 tint,shadow;uniform float clock,layer;${noise}
        void main(){float az=atan(loc.z,loc.x);vec2 xy=loc.xz*(9.2+layer*2.1)+vec2(clock*.003,3.7*layer);
          float hills=noise2(xy)*.52+noise2(xy*2.9)*.29+noise2(xy*7.1)*.19;
          float top=-.31+hills*.82+.04*sin(az*9.+layer);
          float a=smoothstep(-.51,-.30,loc.y)*(1.-smoothstep(top-.15,top+.07,loc.y));
          float rim=smoothstep(top-.34,top+.02,loc.y);
          vec3 col=mix(shadow,tint,.29+.35*hills+.34*rim);
          gl_FragColor=vec4(col,a*(.73+.08*layer));
          #include <colorspace_fragment>
        }`});
    const mesh=new T.Mesh(geometry,material);mesh.frustumCulled=false;mesh.renderOrder=1+(2-index)*.05;
    const radius=129+index*55;mesh.scale.set(radius,19+index*5,radius);
    return mesh;
  }

  function create(T,scene) {
    const sky=twilightSky(T), flakes=snowfall(T), sea=[0,1,2].map(i=>cloudLayer(T,i));
    const effects=[sky,flakes,...sea];
    for(const effect of effects){effect.visible=false;scene.add(effect)}
    let lastKey='',lastSurface=null,lastSky=null;
    function update(v,e) {
      const snow=v.sport==='ski';
      const kind=Object.prototype.hasOwnProperty.call(light,v.light)?v.light:'day';
      const climate=Object.prototype.hasOwnProperty.call(weather,v.weather)?v.weather:'clear';
      const t=light[kind],w=weather[climate],midnight=kind==='night',time=v.time||0;
      sky.visible=(!snow&&midnight)||kind==='sunset'||kind==='bluehour'||(kind==='day'&&w.flakes>0);e.sky.visible=!sky.visible;
      sky.position.copy(e.camera.position);
      const key=v.sport+'/'+kind+'/'+climate, skyU=sky.material.uniforms,flakeU=flakes.material.uniforms;
      if(key!==lastKey||lastSurface!==e.roadMat||lastSky!==e.sky) {
        lastKey=key;lastSurface=e.roadMat;lastSky=e.sky;
        e.farMat.color.set(t.rock);e.flatMat.color.set(t.land);e.roadMat.color.set(t.road);
        e.sun.position.set(...t.direction);e.sun.color.set(t.key);e.sun.intensity=t.power;
        e.ambient.color.set(t.fill);e.ambient.intensity=midnight?.75:kind==='bluehour'?1.25:1.65;
        scene.fog.color.set(t.fog);
        if(climate==='snowfall')scene.fog.color.lerp(new T.Color(midnight?'#61768a':'#c4d3dc'),.30);
        scene.fog.density=w.fog+(midnight?.0009:0);
        skyU.top.value.set(t.top);skyU.bottom.value.set(t.horizon);skyU.glow.value.set(t.glow);skyU.cloud.value.set(t.cloud);
        skyU.sunDir.value.set(...t.direction).normalize();skyU.dusk.value=kind==='bluehour'||midnight?1:0;
        skyU.overcast.value=climate==='snowfall'?.9:climate==='flurry'?.36:.08;
        flakes.visible=w.flakes>0&&(snow||climate==='snowfall');flakeU.liquid.value=snow?0:1;flakes.geometry.setDrawRange(0,w.flakes);
        flakeU.wind.value=w.wind;flakeU.rate.value=w.rate*(snow?1:3.7);flakeU.size.value=climate==='snowfall'?1.18:.76;
        flakeU.bright.value=midnight?.33:.92;
        sea.forEach(layer=>{
          layer.visible=climate==='inversion';layer.material.uniforms.tint.value.set(t.cloud);
          layer.material.uniforms.shadow.value.set(kind==='sunset'?'#a494aa':t.fog).multiplyScalar(midnight?.58:.72);
        });
      }
      skyU.clock.value=time;flakeU.clock.value=time;
      if(climate==='inversion')sea.forEach((layer,i)=>{
        layer.position.copy(e.camera.position);layer.position.y-=10.5+i*1.5;
        layer.material.uniforms.clock.value=time;
      });
    }
    function dispose(){for(const effect of effects){scene.remove(effect);effect.geometry.dispose();effect.material.dispose()}}
    return {update,dispose};
  }
  window.RidgeAtmosphere={create};
})();
