/* The snow stores ski compression in a sparse world-space height map. Colours, wind relief
   and the two banks of each groove share the terrain's actual lighting and shadow pass. */
(() => {
  'use strict';
  const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
  const tileMeters=8,tilePixels=160,slotsAcross=8,texelMeters=tileMeters/tilePixels;

  function texture(T,data,w,h,format,filter){
    const tex=new T.DataTexture(data,w,h,format,T.UnsignedByteType);
    tex.minFilter=tex.magFilter=filter;tex.generateMipmaps=false;tex.unpackAlignment=1;
    tex.colorSpace=T.NoColorSpace;tex.needsUpdate=true;return tex;
  }
  function weathering(T){
    const side=128,pixels=new Uint8Array(side*side*4);let seed=1733453;
    for(let i=0;i<pixels.length;i+=4){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      pixels[i]=seed>>>24;pixels[i+1]=seed>>>16&255;pixels[i+2]=seed>>>8&255;pixels[i+3]=255;
    }
    const tex=texture(T,pixels,side,side,T.RGBAFormat,T.LinearFilter);
    tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;
    return tex;
  }
  // One metre of fallen needles and scattered aggregate, generated once. Two
  // independent channels allow the tyre line to expose mineral grit underneath.
  function forestLitter(T){
    const size=384,c=document.createElement('canvas');c.width=size;c.height=size;
    const ctx=c.getContext('2d');ctx.fillStyle='black';ctx.fillRect(0,0,size,size);
    let seed=60194;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
    ctx.lineCap='round';
    for(let i=0;i<1050;i++){
      const x=random()*size,y=random()*size,a=random()*Math.PI*2,len=4+random()*13;
      ctx.strokeStyle='rgb('+Math.round(60+random()*165)+',0,0)';ctx.lineWidth=.65+random()*1.4;
      ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+Math.cos(a-.13)*len*.51,y+Math.sin(a-.13)*len*.51,x+Math.cos(a)*len,y+Math.sin(a)*len);ctx.stroke();
    }
    for(let i=0;i<600;i++){
      const x=random()*size,y=random()*size,r=.55+2.5*random()**2;
      ctx.fillStyle='rgb(0,'+Math.round(50+random()*145)+',0)';ctx.beginPath();ctx.ellipse(x,y,r,r*.62,random()*3.14,0,Math.PI*2);ctx.fill();
    }
    const map=new T.CanvasTexture(c);map.colorSpace=T.NoColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;return map;
  }
  function makeHistory(T,terrain,renderer){
    const tileCount=Math.ceil((terrain.max-terrain.min)/tileMeters),slots=slotsAcross*slotsAcross;
    const packed=renderer?.capabilities.isWebGL2,channels=packed?2:4,format=packed?T.RGFormat:T.RGBAFormat;
    const tableData=new Uint8Array(tileCount*tileCount*4),table=texture(T,tableData,tileCount,tileCount,T.RGBAFormat,T.NearestFilter);
    const atlasSize=tilePixels*slotsAcross;
    const atlas=texture(T,new Uint8Array(atlasSize*atlasSize*channels),atlasSize,atlasSize,format,T.LinearFilter);
    const upload=texture(T,null,tilePixels,tilePixels,format,T.LinearFilter),destination=new T.Vector2();
    const entries=new Map(),resident=new Array(slots).fill(null),dirty=new Set();
    const maxHistory=700;
    let last=null,clock=0,tableDirty=false,oldCellX=-1,oldCellZ=-1;
    function mapSlot(entry,id){
      const offset=entry.key*4;
      tableData[offset]=id<0?0:id%slotsAcross;
      tableData[offset+1]=id<0?0:Math.floor(id/slotsAcross);
      tableData[offset+2]=id<0?0:255;
      entry.slot=id;tableDirty=true;
    }
    function makeResident(entry){
      if(entry.slot>=0){entry.used=clock;return}
      let chosen=0;
      for(let i=0;i<slots;i++){
        if(!resident[i]){chosen=i;break}
        if(resident[i].used<resident[chosen].used)chosen=i;
      }
      if(resident[chosen])mapSlot(resident[chosen],-1);
      resident[chosen]=entry;mapSlot(entry,chosen);entry.used=clock;dirty.add(entry);
    }
    function getTile(x,z){
      const key=z*tileCount+x;
      let tile=entries.get(key);if(tile)return tile;
      if(entries.size>=maxHistory){
        let oldest;
        for(const candidate of entries.values()){
          if(candidate.slot===-1&&(!oldest||candidate.used<oldest.used))oldest=candidate;
        }
        if(oldest)entries.delete(oldest.key);
      }
      const data=new Uint8Array(tilePixels*tilePixels*channels);
      for(let i=0;i<data.length;i+=channels)data[i]=128;
      tile={x,z,key,data,slot:-1,used:clock};entries.set(key,tile);return tile;
    }
    function stroke(x0,z0,x1,z1,radius,press,depth){
      const dx=x1-x0,dz=z1-z0,lengthSq=dx*dx+dz*dz;
      if(lengthSq<.0004||press<.10)return;
      const minX=Math.floor((Math.min(x0,x1)-radius-terrain.min)/texelMeters);
      const minZ=Math.floor((Math.min(z0,z1)-radius-terrain.min)/texelMeters);
      const maxX=Math.ceil((Math.max(x0,x1)+radius-terrain.min)/texelMeters);
      const maxZ=Math.ceil((Math.max(z0,z1)+radius-terrain.min)/texelMeters);
      const xFirst=clamp(Math.floor(minX/tilePixels),0,tileCount-1),xLast=clamp(Math.floor(maxX/tilePixels),0,tileCount-1);
      const zFirst=clamp(Math.floor(minZ/tilePixels),0,tileCount-1),zLast=clamp(Math.floor(maxZ/tilePixels),0,tileCount-1);
      for(let tz=zFirst;tz<=zLast;tz++)for(let tx=xFirst;tx<=xLast;tx++){
        const tile=getTile(tx,tz),data=tile.data;
        const xBegin=Math.max(minX,tx*tilePixels),xEnd=Math.min(maxX,(tx+1)*tilePixels-1);
        const zBegin=Math.max(minZ,tz*tilePixels),zEnd=Math.min(maxZ,(tz+1)*tilePixels-1);
        for(let iz=zBegin;iz<=zEnd;iz++)for(let ix=xBegin;ix<=xEnd;ix++){
          const x=terrain.min+(ix+.5)*texelMeters-x0,z=terrain.min+(iz+.5)*texelMeters-z0;
          const t=clamp((x*dx+z*dz)/lengthSq,0,1);
          const rx=x-t*dx,rz=z-t*dz,r=Math.sqrt(rx*rx+rz*rz)/radius;
          if(r>=1)continue;
          const floor=Math.max(0,1-r*r*2.85),wall=Math.max(0,1-Math.abs(r-.74)*4.3);
          const shape=(-floor*floor+.43*wall*wall)*depth;
          const offset=((iz-tz*tilePixels)*tilePixels+ix-tx*tilePixels)*channels;
          const old=data[offset]-128,value=Math.round(127*shape/.09);
          if(value<0)data[offset]=Math.max(1,128+Math.min(old,value));
          else if(old>=0)data[offset]=Math.min(254,128+Math.max(old,value));
          const compression=press*(Math.max(0,1-r*r)+wall*.13);
          data[offset+1]=Math.max(data[offset+1],Math.min(255,Math.round(compression*245)));
        }
        makeResident(tile);dirty.add(tile);
      }
    }
    function flush(){
      for(const tile of dirty){
        if(tile.slot<0)continue;
        destination.set(tile.slot%slotsAcross*tilePixels,Math.floor(tile.slot/slotsAcross)*tilePixels);
        upload.image.data=tile.data;renderer.copyTextureToTexture(destination,upload,atlas);
      }
      dirty.clear();
      if(tableDirty){table.needsUpdate=true;tableDirty=false}
    }
    function reset(){
      entries.clear();resident.fill(null);tableData.fill(0);table.needsUpdate=true;
      dirty.clear();last=null;oldCellX=oldCellZ=-1;
    }
    function update(s){
      if(!renderer)return;
      clock++;
      const p=s.position,cx=Math.floor((p.x-terrain.min)/tileMeters),cz=Math.floor((p.z-terrain.min)/tileMeters);
      if(cx!==oldCellX||cz!==oldCellZ){
        // Recover old crossings on return, including after a long detour. A small neighbourhood
        // avoids pushing the trails under the skier out of the GPU cache.
        for(let z=Math.max(0,cz-3);z<=Math.min(tileCount-1,cz+3);z++){
          for(let x=Math.max(0,cx-3);x<=Math.min(tileCount-1,cx+3);x++){
            const tile=entries.get(z*tileCount+x);if(tile)makeResident(tile);
          }
        }
        oldCellX=cx;oldCellZ=cz;
      }
      const kind=s.surface||terrain.getSurfaceType(p.x,p.z);
      if((s.gear&&s.gear!=='ski')||!s.grounded||(kind!=='groomed'&&kind!=='powder')){last=null;flush();return}
      const heading=s.heading,lean=s.lean||0,skid=clamp(s.speedCheck||0,0,1);
      const current={x:p.x,z:p.z,h:heading,land:s.landingCount};
      if(last&&last.land===current.land){
        const distance=Math.hypot(p.x-last.x,p.z-last.z);
        if(distance<.085){flush();return}
        if(distance<7){
          const powder=kind==='powder',centerDepth=powder?.052:.032;
          for(const side of [-1,1]){
            const load=clamp(.73-side*Math.sin(lean)*1.10,.02,1);
            const engaged=clamp((load-.11)/.28,0,1);
            if(engaged===0)continue;
            const width=(.077+.037*load+(powder?.024:0)+skid*.22)*(1-.15*Math.abs(Math.sin(lean)));
            const oldX=last.x+side*.14*Math.cos(last.h),oldZ=last.z+side*.14*Math.sin(last.h);
            const x=p.x+side*.14*Math.cos(heading),z=p.z+side*.14*Math.sin(heading);
            stroke(oldX,oldZ,x,z,width,load*engaged,centerDepth*(.38+.79*load)*engaged);
          }
          if(skid>.32)stroke(last.x,last.z,p.x,p.z,.16+.29*skid,.36+.42*skid,centerDepth*(.33+.41*skid));
        }
      }
      last=current;flush();
    }
    return {atlas,table,tileCount,update,reset};
  }

  const declarations=`
    varying vec3 snowWorld,snowWorldNormal;
    varying vec4 snowSurface;
    varying float snowGroom;
    uniform sampler2D weatheringMap,stoneColour,stoneRelief,trackPages,trackHeight,trailColour,trailRelief,needleCover;
    uniform vec3 crystalSun,crystalColour;
    uniform float crystalStrength,mapTiles,mapMin;
    float flNoise(vec2 p){return texture2D(weatheringMap,p/128.).r;}
    vec3 flHash3(vec2 cell){
      vec3 p=fract(vec3(cell.xyx)*vec3(.1031,.11369,.13787));
      p+=dot(p,p.yxz+19.19);return fract((p.xxy+p.yzz)*p.zyx);
    }
    float band(float phase){float fw=fwidth(phase);return 1.-smoothstep(.55,2.8,fw);}
    vec3 layerWeights(vec3 n){vec3 w=pow(abs(n),vec3(4.));return w/max(.001,dot(w,vec3(1.)));}
    vec3 stoneSample(sampler2D map,vec3 p,vec3 w){
      return texture2D(map,p.zy).rgb*w.x+texture2D(map,p.xz).rgb*w.y+texture2D(map,p.xy).rgb*w.z;
    }
    vec3 stamp(vec2 uv){return texture2D(trackHeight,uv).rgb;}
  `;
  function create(T,terrain,scene,renderer){
    const tracks=makeHistory(T,terrain,renderer),noise=weathering(T);
    const grey=texture(T,new Uint8Array([28,28,28,255]),1,1,T.RGBAFormat,T.LinearFilter);
    const flat=texture(T,new Uint8Array([128,128,255,255]),1,1,T.RGBAFormat,T.LinearFilter);
    const uniforms={
      weatheringMap:{value:noise},stoneColour:{value:grey},
      stoneRelief:{value:flat},trailColour:{value:grey},trailRelief:{value:flat},needleCover:{value:forestLitter(T)},trackPages:{value:tracks.table},trackHeight:{value:tracks.atlas},
      crystalSun:{value:new T.Vector3(-.5,.24,-.72).normalize()},crystalColour:{value:new T.Color(0xffdba5)},
      crystalStrength:{value:1},mapTiles:{value:tracks.tileCount},mapMin:{value:terrain.min}
    };
    // Immutable WebGL texture storage must see the decoded scan's real dimensions on first upload.
    ParkScans.ready(T,'rock-diff','rock-nor','trail-diff','trail-nor').then(()=>{
      uniforms.stoneColour.value=ParkScans.texture(T,'rock-diff');
      uniforms.stoneRelief.value=ParkScans.texture(T,'rock-nor');
      uniforms.trailColour.value=ParkScans.texture(T,'trail-diff');
      uniforms.trailRelief.value=ParkScans.texture(T,'trail-nor');
      grey.dispose();flat.dispose();
    });
    const material=new T.MeshStandardMaterial({color:0xffffff,roughness:.86,metalness:0});
    // Generated from the surveyed trail anchors so the visible worn line and berms coincide.
    const guide=terrain.park.guide;
    const trailFunction='float forestTrack(float z){float x='+guide[0].x.toFixed(1)+';'+guide.slice(1).map((b,i)=>{
      const a=guide[i];return 'x+='+ (b.x-a.x).toFixed(1)+'*smoothstep('+(-a.z).toFixed(1)+','+(-b.z).toFixed(1)+',-z);';
    }).join('')+'return x;}\n';
    material.name='风蚀积雪与层理岩壁';
    material.customProgramCacheKey=()=>'valley-snow-bed-v2';
    material.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,uniforms);
      shader.vertexShader='attribute vec4 surfaceMix;attribute float grooming;varying vec3 snowWorld,snowWorldNormal;varying vec4 snowSurface;varying float snowGroom;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        snowWorld=(modelMatrix*vec4(transformed,1.)).xyz;snowWorldNormal=normal;snowSurface=surfaceMix;snowGroom=grooming;`);
      shader.fragmentShader=trailFunction+declarations+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        vec3 wn=normalize(snowWorldNormal),pos=snowWorld;
        float dist=distance(cameraPosition,pos);
        float macro=flNoise(pos.xz*.018)*.63+flNoise(pos.xz*.071+17.)*.37;
        // Rock reaches full exposure at 35 degrees. Wind scours the narrow transition below it.
        float rock=1.-smoothstep(.819152,.858,wn.y+.008*(macro-.5));
        float concrete=clamp(1.-dot(snowSurface,vec4(1.)),0.,1.);
        float dirt=snowSurface.w;
        rock*=1.-max(dirt,concrete);
        float cover=clamp(1.-rock-dirt-concrete,0.,1.);
        float close=1.-smoothstep(35.,130.,dist);
        vec3 albedo=mix(vec3(.78,.826,.864),vec3(.88,.90,.907),macro);
        albedo*=.965+.035*snowGroom;
        vec3 weights=layerWeights(wn);
        if(rock>.002){
          float wallX=pos.x*.31+pos.z*.91;
          float warp=flNoise(vec2(wallX*.046,pos.y*.085))*2.3+flNoise(vec2(wallX*.16,pos.y*.22))*.45;
          float phase=pos.y*1.58+wallX*.17+warp*3.;
          float vein=smoothstep(.57,.98,.5+.5*sin(phase))*band(phase);
          vec3 stone=stoneSample(stoneColour,pos*.245,weights);
          float tonal=clamp(dot(stone,vec3(.2126,.7152,.0722))/.12,.35,2.);
          vec3 cliff=mix(vec3(.074,.08,.088),vec3(.21,.205,.205),macro);
          cliff*=mix(.96,1.05-vein*.42,band(phase))*(.55+.45*tonal);
          float bedding=sin(phase*.29)*.5+.5;
          cliff+=vec3(.023,.021,.019)*bedding*macro;
          albedo=mix(albedo,cliff,rock);
        }
        vec2 parkUV=pos.xz*.41+vec2(flNoise(pos.xz*.025),flNoise(pos.xz*.022+8.))*.29;
        if(dirt>.004){
          vec3 earth=texture2D(trailColour,parkUV).rgb;
          float pine=flNoise(pos.xz*.074+vec2(.2,.81));
          vec3 needle=vec3(.106,.070,.040)*(.80+.50*macro);
          vec3 soil=mix(needle,earth*vec3(.86,.79,.69),.68);
          float lateral=abs(pos.x-forestTrack(pos.z))+1.8*(flNoise(pos.xz*.16)-.5);
          float trail=(1.-smoothstep(3.25,7.5,lateral))*smoothstep(104.,187.,-pos.z);
          vec3 forest=mix(soil*.84,vec3(.044,.063,.027),.38+.24*pine);
          vec3 mineral=mix(soil*vec3(1.24,1.13,1.03),vec3(.25,.183,.112),.32);
          soil=mix(forest,mineral,trail);
          if(close>.002){
            vec2 litter=texture2D(needleCover,pos.xz*.77).rg;
            soil+=vec3(.20,.112,.038)*litter.r*(.70-.46*trail)*close;
            soil+=vec3(.17,.16,.14)*litter.g*(.32+.67*trail)*close;
            float wheelRut=exp(-pow((lateral-1.15)/.30,2.));
            soil*=1.-.12*wheelRut*trail*close;
          }
          albedo=mix(albedo,soil,dirt);
        }
        if(concrete>.004){
          vec2 slab=pos.xz/vec2(4.8,5.6);
          slab.x+=mod(floor(slab.y),2.)*.5;
          vec2 joint=abs(fract(slab+.5)-.5)*vec2(4.8,5.6);
          float seam=(1.-smoothstep(.006,.019+fwidth(pos.x)*.70,min(joint.x,joint.y)))*close;
          float age=flNoise(pos.xz*.15+36.)*.25+flNoise(pos.xz*5.5)*.12;
          vec3 paving=mix(vec3(.31,.337,.316),vec3(.49,.48,.42),macro+age-.17);
          float bu=(pos.z+803.)/25.;
          float rad=length(vec2((pos.x-59.-2.5*sin(bu*2.8))/(19.*(1.+.12*clamp(bu,-1.5,1.5))),bu));
          float pool=1.-smoothstep(.98,1.01,rad);
          float tile=smoothstep(.80,.86,rad)*(1.-smoothstep(.95,.985,rad));
          paving=mix(paving,vec3(.29,.40,.372)*(.95+.18*age),pool*.81);
          paving=mix(paving,vec3(.103,.224,.203)*(.81+.26*macro),tile*.86);
          float flake=flNoise(pos.xz*18.);paving*=1.+.14*close*(flake-.5);
          albedo=mix(albedo,paving*(1.-seam*.35*(1.-.88*pool)),concrete);
        }
        vec2 traceGradient=vec2(0.);float polished=0.,trough=0.;
        if(dist<200.&&cover>.30){
          vec2 cell=(pos.xz-vec2(mapMin))/8.;
          vec3 page=texture2D(trackPages,(floor(cell)+.5)/mapTiles).rgb;
          if(page.b>.5){
            vec2 origin=(floor(page.rg*255.+.5)*160.+.5)/1280.;
            vec2 uv=origin+clamp(fract(cell)*160.-.5,0.,159.)/1280.;
            vec2 track=texture2D(trackHeight,uv).rg;
            polished=track.g;trough=(track.r*255.-128.)/127.;
            if(polished>.003){
              vec2 xy=1./vec2(1280.);vec2 last=origin+159.*xy;
              traceGradient=vec2(stamp(min(uv+vec2(xy.x,0.),last)).r-stamp(max(uv-vec2(xy.x,0.),origin)).r,
                                 stamp(min(uv+vec2(0.,xy.y),last)).r-stamp(max(uv-vec2(0.,xy.y),origin)).r)*1.807;
              albedo*=mix(vec3(1.),vec3(.82,.875,.92),polished*cover);
              albedo*=1.+min(0.,trough)*.15;
            }
          }
        }
        diffuseColor.rgb*=albedo;
      `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=mix(mix(.84,.91,rock),.72,concrete)-polished*.28;
      `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        vec3 grad=vec3(traceGradient.x,0.,traceGradient.y);
        if(close>.001&&cover>.005){
          // Two wind scales cross obliquely. The highest frequencies fade with their pixel footprint.
          vec2 lead=vec2(.87,.493),crossWind=vec2(-.49,.872);
          float ripple1=dot(pos.xz,lead)*10.3+1.9*sin(dot(pos.xz,crossWind)*.88)+6.2*macro;
          float ripple2=dot(pos.xz,vec2(.66,.75))*25.+1.6*sin(ripple1*.23);
          vec2 wind=(lead*cos(ripple1)*.078*band(ripple1)+vec2(.66,.75)*cos(ripple2)*.032*band(ripple2));
          float comb=pos.x*46.+.60*sin(pos.z*.22+1.);
          wind=mix(wind,wind*.32+vec2(cos(comb)*.046*band(comb),0.),snowGroom*.85);
          grad.xz+=wind*(.43+.76*macro)*close*cover*(1.-polished*.86);
        }
        if(dirt*close>.01){
          vec3 grit=texture2D(trailRelief,parkUV).rgb*2.-1.;
          grad-=vec3(grit.x,0.,grit.y)*.65*close*dirt;
        }
        if(rock*close>.01){
          vec3 nX=texture2D(stoneRelief,pos.zy*.245).rgb*2.-1.;
          vec3 nY=texture2D(stoneRelief,pos.xz*.245).rgb*2.-1.;
          vec3 nZ=texture2D(stoneRelief,pos.xy*.245).rgb*2.-1.;
          grad-=rock*close*.53*(vec3(0.,nX.y,nX.x)*weights.x+vec3(nY.x,0.,nY.y)*weights.y+vec3(nZ.x,nZ.y,0.)*weights.z);
        }
        normal=normalize(normal-mat3(viewMatrix)*(grad-wn*dot(grad,wn)));
      `).replace('#include <opaque_fragment>',`
        if(cover>.35&&close>.01&&crystalStrength>.001){
          vec3 viewRay=normalize(cameraPosition-pos);
          vec3 halfRay=normalize(crystalSun+viewRay);
          vec2 space=pos.xz*21.;
          vec3 seed=flHash3(floor(space));
          vec2 local=fract(space)-(.13+.74*seed.xy);
          vec2 footprint=fwidth(space);
          float aa=max(.035,max(footprint.x,footprint.y));
          float spot=(1.-smoothstep(.036,.060+aa*.62,length(local)))*min(1.,.24/aa);
          vec3 facet=normalize(wn+vec3(seed.x-.5,0.,seed.y-.5)*1.74);
          float flash=pow(max(0.,dot(facet,halfRay)),105.);
          float illumination=clamp(dot(reflectedLight.directDiffuse,vec3(.21,.72,.07))*3.7,0.,1.);
          outgoingLight+=crystalColour*(spot*flash*step(.43,seed.z)*crystalStrength*illumination*close*cover*(1.-polished*.6)*3.8);
        }
        #include <opaque_fragment>`);
    };
    function setAtmosphere(info){
      if(info.sunDirection)uniforms.crystalSun.value.copy(info.sunDirection).normalize();
      if(info.sunColor)uniforms.crystalColour.value.copy(info.sunColor);
      uniforms.crystalStrength.value=Math.min(1.5,Math.max(0,(info.sunStrength??2)/2));
    }
    return {material,update:tracks.update,reset:tracks.reset,setAtmosphere};
  }
  globalThis.ValleySnow={create};
})();
