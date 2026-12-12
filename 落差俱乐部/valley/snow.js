/* The snow stores ski compression in a sparse world-space height map. Colours, wind relief
   and the two banks of each groove share the terrain's actual lighting and shadow pass. */
(() => {
  'use strict';
  const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
  const tileMeters=8,tilePixels=256,slotsAcross=8,texelMeters=tileMeters/tilePixels;
  const grooveRange=.18;
  function smooth(a,b,v){const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)}

  // The relief grid uses the same triangle diagonal as the collision field. It
  // is used only by the renderer and never writes to the terrain's contact data.
  function snowpack(terrain,trees){
    const data=terrain.getMeshData(),n=data.segments+1,rows=(data.segmentsZ??data.segments)+1,step=data.spacing,origin=data.min,originZ=terrain.minZ??origin;
    const reliefGrid=new Float32Array(n*rows),reliefNormals=new Float32Array(n*rows*3);
    for(let iz=0;iz<rows;iz++)for(let ix=0;ix<n;ix++){
      const i=iz*n+ix;
      if(data.surfaceIds[i]>1)continue;
      const x=origin+ix*step,z=originZ+iz*step,g=data.grooming[i],ny=data.normals[3*i+1];
      const retained=smooth(.819,.91,ny),wild=1-smooth(.15,.89,g);
      const wind=x*.43+z*.32+1.9*Math.sin(z*.044-x*.035)+1.6*Math.sin(x*.076+z*.013);
      const crest=(.5+.5*Math.cos(wind))**3;
      const envelope=.50+.50*Math.sin(z*.062-x*.023)**2;
      const windSlab=(.015+.24*wild)*envelope*crest;
      const bank=.31*(1-smooth(.05,.39,Math.abs(g-.42)))*(.76+.24*Math.cos(z*.23+x*.027));
      reliefGrid[i]=(windSlab+bank)*retained;
    }
    // Accumulate snow around the actual tree stems. The leeward side of each
    // collar extends farther than its upwind rim. Adjacent collars can merge.
    for(const stem of trees){
      if(terrain.getSurfaceType(stem.x,stem.z)!=='powder')continue;
      const radius=3.0+.16*stem.h,height=.25+.025*stem.h;
      const x0=Math.max(0,Math.floor((stem.x-radius-origin)/step)),x1=Math.min(n-1,Math.ceil((stem.x+radius-origin)/step));
      const z0=Math.max(0,Math.floor((stem.z-radius-originZ)/step)),z1=Math.min(rows-1,Math.ceil((stem.z+radius-originZ)/step));
      for(let iz=z0;iz<=z1;iz++)for(let ix=x0;ix<=x1;ix++){
        const i=iz*n+ix;if(data.surfaceIds[i]!==1)continue;
        const dx=origin+ix*step-stem.x-.45,dz=originZ+iz*step-stem.z-.24;
        const l=(.84*dx+.54*dz)/radius,w=(.84*dz-.54*dx)/(radius*.80);
        const cap=Math.max(0,1-l*l-w*w);
        reliefGrid[i]+=height*cap*cap;
      }
    }
    for(let iz=0;iz<rows;iz++)for(let ix=0;ix<n;ix++){
      const i=iz*n+ix,k=i*3,x0=Math.max(0,ix-1),x1=Math.min(n-1,ix+1),z0=Math.max(0,iz-1),z1=Math.min(rows-1,iz+1);
      const gx=(reliefGrid[iz*n+x1]-reliefGrid[iz*n+x0])/((x1-x0)*step);
      const gz=(reliefGrid[z1*n+ix]-reliefGrid[z0*n+ix])/((z1-z0)*step);
      const y=data.normals[k+1],nx=data.normals[k]-gx*y,nz=data.normals[k+2]-gz*y,inv=1/Math.hypot(nx,y,nz);
      reliefNormals[k]=nx*inv;reliefNormals[k+1]=y*inv;reliefNormals[k+2]=nz*inv;
    }
    function relief(x,z){
      const gx=clamp((x-origin)/step,0,n-1),gz=clamp((z-originZ)/step,0,rows-1);
      const ix=Math.min(Math.floor(gx),n-2),iz=Math.min(Math.floor(gz),rows-2),a=gx-ix,b=gz-iz,i=iz*n+ix;
      return reliefGrid[i]*(1-Math.max(a,b))+reliefGrid[i+(a>=b?1:n)]*Math.abs(a-b)+reliefGrid[i+n+1]*Math.min(a,b);
    }
    let sink=0;
    function sinkDepth(s){
      return (s.gear==='ski'||s.gear==='snowboard')&&s.grounded&&s.surface==='powder'?
        (.065+.033*(1-smooth(4,21,s.speed))+.033*clamp(s.compression||0,0,1))*smooth(.819,.858,s.normal?.y??1):0;
    }
    function visualOffset(s,dt){
      const target=sinkDepth(s);
      sink+=(target-sink)*(-Math.expm1(-Math.max(0,dt)*(target>sink?9:14)));
      return -sink;
    }
    return {reliefGrid,reliefNormals,relief,sinkDepth,visualOffset,resetSink(){sink=0}};
  }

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
  // A low-resolution footprint of the real canopy keeps the far tree LOD
  // attached to the ground beyond the moving 74 m shadow camera.
  function canopyCover(T,terrain,trees,webgl2){
    const width=1024,height=2048,channels=webgl2?1:4;
    const pixels=new Uint8Array(width*height*channels);
    const scale=width/(terrain.max-terrain.min);
    for(const tree of trees){
      const x=(tree.x-terrain.min)*scale-.5,z=(tree.z-terrain.minZ)*scale-.5;
      const radius=Math.max(1.35,tree.w*.38*scale);
      for(let j=Math.max(0,Math.ceil(z-radius));j<=Math.min(height-1,z+radius);j++){
        for(let i=Math.max(0,Math.ceil(x-radius));i<=Math.min(width-1,x+radius);i++){
          const weight=1-((i-x)**2+(j-z)**2)/(radius*radius);
          if(weight<=0)continue;
          const k=channels*(j*width+i);
          pixels[k]=Math.max(pixels[k],Math.round(255*weight*weight));
        }
      }
    }
    const map=texture(T,pixels,width,height,webgl2?T.RedFormat:T.RGBAFormat,T.LinearFilter);
    map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;return map;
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
    const zOrigin=terrain.minZ??terrain.min,rows=Math.ceil(((terrain.maxZ??terrain.max)-zOrigin)/tileMeters);
    const packed=renderer?.capabilities.isWebGL2,channels=packed?2:4,format=packed?T.RGFormat:T.RGBAFormat;
    const tableData=new Uint8Array(tileCount*rows*4),table=texture(T,tableData,tileCount,rows,T.RGBAFormat,T.NearestFilter);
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
      const minZ=Math.floor((Math.min(z0,z1)-radius-zOrigin)/texelMeters);
      const maxX=Math.ceil((Math.max(x0,x1)+radius-terrain.min)/texelMeters);
      const maxZ=Math.ceil((Math.max(z0,z1)+radius-zOrigin)/texelMeters);
      const xFirst=clamp(Math.floor(minX/tilePixels),0,tileCount-1),xLast=clamp(Math.floor(maxX/tilePixels),0,tileCount-1);
      const zFirst=clamp(Math.floor(minZ/tilePixels),0,rows-1),zLast=clamp(Math.floor(maxZ/tilePixels),0,rows-1);
      for(let tz=zFirst;tz<=zLast;tz++)for(let tx=xFirst;tx<=xLast;tx++){
        const tile=getTile(tx,tz),data=tile.data;
        const xBegin=Math.max(minX,tx*tilePixels),xEnd=Math.min(maxX,(tx+1)*tilePixels-1);
        const zBegin=Math.max(minZ,tz*tilePixels),zEnd=Math.min(maxZ,(tz+1)*tilePixels-1);
        for(let iz=zBegin;iz<=zEnd;iz++)for(let ix=xBegin;ix<=xEnd;ix++){
          const x=terrain.min+(ix+.5)*texelMeters-x0,z=zOrigin+(iz+.5)*texelMeters-z0;
          const t=clamp((x*dx+z*dz)/lengthSq,0,1);
          const rx=x-t*dx,rz=z-t*dz,r=Math.sqrt(rx*rx+rz*rz)/radius;
          if(r>=1)continue;
          const floor=1-smooth(.06,.61,r),wall=1-smooth(.04,.28,Math.abs(r-.74));
          const shape=(-floor+.38*wall)*depth;
          const offset=((iz-tz*tilePixels)*tilePixels+ix-tx*tilePixels)*channels;
          const old=data[offset]-128,value=Math.round(127*shape/grooveRange);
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
      const p=s.position,cx=Math.floor((p.x-terrain.min)/tileMeters),cz=Math.floor((p.z-zOrigin)/tileMeters);
      if(cx!==oldCellX||cz!==oldCellZ){
        // Recover old crossings on return, including after a long detour. A small neighbourhood
        // avoids pushing the trails under the skier out of the GPU cache.
        for(let z=Math.max(0,cz-3);z<=Math.min(rows-1,cz+3);z++){
          for(let x=Math.max(0,cx-3);x<=Math.min(tileCount-1,cx+3);x++){
            const tile=entries.get(z*tileCount+x);if(tile)makeResident(tile);
          }
        }
        oldCellX=cx;oldCellZ=cz;
      }
      const kind=s.surface||terrain.getSurfaceType(p.x,p.z);
      if((s.gear&&s.gear!=='ski'&&s.gear!=='snowboard')||!s.grounded||(kind!=='groomed'&&kind!=='powder')||s.normal?.y<.819){last=null;flush();return}
      const heading=s.heading,lean=s.lean||0,skid=clamp(s.speedCheck||0,0,1);
      const current={x:p.x,z:p.z,h:heading,land:s.landingCount,gear:s.gear};
      if(last&&last.land===current.land&&last.gear===current.gear){
        const distance=Math.hypot(p.x-last.x,p.z-last.z);
        if(distance<.085){flush();return}
        if(distance<7){
          const powder=kind==='powder',centerDepth=powder?.13:.032;
          if(s.gear==='snowboard')stroke(last.x,last.z,p.x,p.z,.16+.10*skid+(powder?.08:0),.92,centerDepth);
          else for(const side of [-1,1]){
            const load=clamp(.73-side*Math.sin(lean)*1.10,.02,1);
            const engaged=clamp((load-.11)/.28,0,1);
            if(engaged===0)continue;
            const width=(.077+.037*load+(powder?.11:0)+skid*.22)*(1-.15*Math.abs(Math.sin(lean)));
            const oldX=last.x+side*.14*Math.cos(last.h),oldZ=last.z+side*.14*Math.sin(last.h);
            const x=p.x+side*.14*Math.cos(heading),z=p.z+side*.14*Math.sin(heading);
            stroke(oldX,oldZ,x,z,width,load*engaged,centerDepth*(.38+.79*load)*engaged);
          }
          if(skid>.32)stroke(last.x,last.z,p.x,p.z,.16+.29*skid,.36+.42*skid,centerDepth*(.33+.41*skid));
        }
      }
      last=current;flush();
    }
    return {atlas,table,tileCount,rows,update,reset};
  }

  // Rubber is baked once in yard coordinates. The broad paired tracks belong to
  // the mill's loading vehicles; shorter, narrower arcs cluster around the rails.
  function yardRubber(T){
    const c=document.createElement('canvas');c.width=c.height=1024;
    const ctx=c.getContext('2d');ctx.fillStyle='#000';ctx.fillRect(0,0,1024,1024);
    ctx.setTransform(1024/132,0,0,-1024/174,1024*27/132,1024*-695/174);
    ctx.strokeStyle='#eee';ctx.lineCap='round';ctx.lineJoin='round';
    function stroke(ax,az,cx,cz,bx,bz,width,alpha){
      ctx.beginPath();ctx.moveTo(ax,az);ctx.quadraticCurveTo(cx,cz,bx,bz);ctx.lineWidth=width;ctx.globalAlpha=alpha;ctx.stroke();
    }
    for(const off of [-.76,.76]){
      stroke(20+off,-707,14+off,-727,17+off,-743,.28,.67);
      stroke(17+off,-743,20+off,-758,49+off,-764,.28,.64);
      stroke(-8+off,-728,-1+off,-764,-11+off,-793,.25,.55);
      stroke(80+off,-840,95+off,-818,101+off,-797,.24,.56);
    }
    for(let i=0;i<40;i++){
      const angle=i*2.39996,cx=[8,29,52,64][i%4],cz=[-728,-755,-774,-814][i%4];
      const x=cx+Math.sin(5.9*i+1)*6,z=cz+Math.cos(2.7*i)*8,length=1.1+1.8*Math.sin(6.7*i)**2;
      stroke(x,z,x+length*Math.cos(angle),z+length*Math.sin(angle),x+2.4*length*Math.cos(angle+.28),
        z+2.4*length*Math.sin(angle+.28),.12+.06*(i%2),.36+.12*(i%3));
    }
    const map=new T.CanvasTexture(c);map.flipY=false;map.anisotropy=4;return map;
  }
  // One periodic height sample of tilted, jointed bedrock. The red/green channels
  // encode its derivatives. Broken ledges are baked once rather than searching a
  // neighbourhood of Voronoi cells in every terrain fragment.
  function brokenRock(T){
    const side=256,cells=9,h=new Float32Array(side*side),data=new Uint8Array(side*side*4);
    let seed=0x5b3421;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const points=Array.from({length:cells*cells},()=>[rand()*.72+.14,rand()*.72+.14,rand(),rand()]);
    for(let j=0;j<side;j++)for(let i=0;i<side;i++){
      const u=i/side,v=j/side,a=2*Math.PI;
      const bend=.49*Math.sin(a*(v+u))+.24*Math.cos(a*(2*u-v));
      const x=cells*u+bend+.23*Math.sin(a*(v*3+u)+bend*2),y=cells*v+.45*Math.sin(a*(u*2-v)+bend)+.18*Math.sin(a*(4*v+u*2));
      const ix=Math.floor(x),iy=Math.floor(y);
      let d1=8,d2=8,cell,dx1,dy1;
      for(let cy=iy-1;cy<=iy+1;cy++)for(let cx=ix-1;cx<=ix+1;cx++){
        const n=points[(cy+2*cells)%cells*cells+(cx+2*cells)%cells];
        const dx=x-cx-n[0],dy=y-cy-n[1],d=dx*dx+dy*dy;
        if(d<d1){d2=d1;d1=d;cell=n;dx1=dx;dy1=dy}else if(d<d2)d2=d;
      }
      const joint=Math.exp(-10.4*(Math.sqrt(d2)-Math.sqrt(d1)));
      const band=Math.sin(a*(13*v+u+.41*Math.sin(a*u)+.20*Math.sin(a*(3*u+v)))+cell[2]*1.5);
      const ledge=Math.max(0,band-.13)**1.6;
      const height=.35+.25*cell[2]+dx1*(cell[3]-.5)*.56+dy1*.22+.13*ledge-joint*.15;
      const n=j*side+i;h[n]=height;
      data[n*4+2]=255*clamp(.29+.47*cell[2]+.22*ledge-.18*joint,0,1);
      data[n*4+3]=255*joint;
    }
    for(let j=0;j<side;j++)for(let i=0;i<side;i++){
      const k=4*(j*side+i);
      data[k]=Math.round(128+127*clamp(2.8*(h[j*side+(i+1)%side]-h[j*side+(i+side-1)%side]),-1,1));
      data[k+1]=Math.round(128+127*clamp(2.8*(h[((j+1)%side)*side+i]-h[((j+side-1)%side)*side+i]),-1,1));
    }
    const map=texture(T,data,side,side,T.RGBAFormat,T.LinearFilter);
    map.wrapS=map.wrapT=T.RepeatWrapping;map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;map.anisotropy=4;return map;
  }
  const declarations=`
    varying vec3 snowWorld,snowWorldNormal;
    varying vec4 snowSurface;
    varying float snowGroom;
    uniform sampler2D weatheringMap,stoneColour,stoneRelief,trackPages,trackHeight,trailColour,trailRelief,needleCover,tyreMap,jointedRock,canopyMap;
    uniform vec3 crystalSun,crystalColour,wetHorizon;uniform vec4 skiFootprint;uniform vec2 skiAxis;
    uniform float crystalStrength;uniform vec2 mapTiles,mapMin;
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
    const trees=globalThis.ValleyEcology?.placements(terrain)||[],pack=snowpack(terrain,trees);
    const grey=texture(T,new Uint8Array([28,28,28,255]),1,1,T.RGBAFormat,T.LinearFilter);
    const flat=texture(T,new Uint8Array([128,128,255,255]),1,1,T.RGBAFormat,T.LinearFilter);
    const uniforms={
      skiFootprint:{value:new T.Vector4()},skiAxis:{value:new T.Vector2()},weatheringMap:{value:noise},stoneColour:{value:grey},
      canopyMap:{value:canopyCover(T,terrain,trees,renderer.capabilities.isWebGL2)},
      stoneRelief:{value:flat},trailColour:{value:grey},trailRelief:{value:flat},needleCover:{value:forestLitter(T)},trackPages:{value:tracks.table},trackHeight:{value:tracks.atlas},
      crystalSun:{value:new T.Vector3(-.5,.24,-.72).normalize()},crystalColour:{value:new T.Color(0xffdba5)},
      crystalStrength:{value:1},mapTiles:{value:new T.Vector2(tracks.tileCount,tracks.rows)},mapMin:{value:new T.Vector2(terrain.min,terrain.minZ??terrain.min)},
      tyreMap:{value:yardRubber(T)},jointedRock:{value:brokenRock(T)},wetHorizon:{value:new T.Color(0x969ead)}
    };
    // Immutable WebGL texture storage must see the decoded scan's real dimensions on first upload.
    const ready=ParkScans.ready(T,'rock-diff','rock-nor','trail-diff','trail-nor').then(()=>{
      uniforms.stoneColour.value=ParkScans.texture(T,'rock-diff');
      uniforms.stoneRelief.value=ParkScans.texture(T,'rock-nor');
      uniforms.trailColour.value=ParkScans.texture(T,'trail-diff');
      uniforms.trailRelief.value=ParkScans.texture(T,'trail-nor');
      grey.dispose();flat.dispose();
    });
    const material=new T.MeshStandardMaterial({color:0xffffff,roughness:.86,metalness:0});
    // Reproduce parkland's smooth interpolation for both the service road and
    // the winding timed trail. The wear should turn with each berm and bridge.
    function centrelineShader(name,guide){
      const curves=guide.slice(1).map((b,i)=>{
        const a=guide[i];
        return 'x+='+ (b.x-a.x).toFixed(1)+'*smoothstep('+(-a.z).toFixed(1)+','+(-b.z).toFixed(1)+',-z);';
      });
      return 'float '+name+'(float z){float x='+guide[0].x.toFixed(1)+';'+curves.join('')+'return x;}\n';
    }
    const trailFunction=centrelineShader('serviceTrack',terrain.park.guide)+
      centrelineShader('forestTrack',terrain.park.forestGuide)+ValleyRanch.trackGLSL();
    material.name='风蚀积雪与层理岩壁';
    material.customProgramCacheKey=()=>'valley-wind-slab-and-ice-7';
    material.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,uniforms);
      shader.vertexShader='attribute vec4 surfaceMix;attribute float grooming;varying vec3 snowWorld,snowWorldNormal;varying vec4 snowSurface;varying float snowGroom;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        snowWorld=(modelMatrix*vec4(transformed,1.)).xyz;snowWorldNormal=normal;snowSurface=surfaceMix;snowGroom=grooming;`);
      shader.fragmentShader=trailFunction+declarations+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        vec3 wn=normalize(snowWorldNormal),pos=snowWorld;
        float dist=distance(cameraPosition,pos);
        float macro=flNoise(pos.xz*.018)*.63+flNoise(pos.xz*.071+17.)*.37;
        // Scour above the piste. A narrow transition on gentle slopes keeps
        // the white run readable, while vertical ribs retain small snowfields.
        float strike=pos.x*.37+pos.z*.64;
        vec2 fallLine=vec2(strike,pos.y+strike*.11);
        float foldNoise=flNoise(fallLine*vec2(.042,.018)+macro);
        vec2 stratumUV=vec2(.8*pos.x+.56*pos.z,.29*pos.x+pos.y-.17*pos.z);
        vec3 deposition=texture2D(weatheringMap,stratumUV*vec2(.0017,.0036)+.026*vec2(macro,foldNoise)).rgb;
        float ledge=(deposition.g-.5)*.22+(deposition.r-.5)*.17;
        float windCatch=ledge+.058*(macro-.5)+.067*(foldNoise-.5)+.034*(flNoise(pos.xz*.13)-.5);
        float rock=1.-smoothstep(.792,.864,wn.y+windCatch);
        // Keep a powder floor in the sheltered bowl, bounded by the same
        // surface classification that drives the board's contact and spray.
        float basin=1.-smoothstep(.41,1.,length((pos.xz-vec2(215.,325.))/vec2(94.,258.)));
        rock*=1.-.95*basin*snowSurface.y;
        float concrete=clamp(1.-dot(snowSurface,vec4(1.)),0.,1.);
        float dirt=snowSurface.w;
        // The bridleway is cut into a cliff. Keep its steep perimeter on
        // triplanar rock instead of stretching grass up the canyon walls.
        if(pos.x< -290.&&pos.z< -180.&&pos.z> -890.)dirt*=smoothstep(.65,.86,wn.y);
        rock*=1.-max(dirt,concrete);
        float cover=clamp(1.-rock-dirt-concrete,0.,1.);
        float close=1.-smoothstep(35.,130.,dist);
        vec3 albedo=mix(vec3(.884,.944,.977),vec3(.959,.981,.998),macro);
        albedo*=.987+.013*snowGroom;
        vec3 weights=layerWeights(wn),cliffGradient=vec3(0.);
        float dampPaving=0.;
        vec2 paddockGradient=vec2(0.);
        if(rock>.002){
          // Offset the bedding by two independent fault fields. Fixed sine
          // waves turn into a regular ladder on the steep east cirque.
          vec2 slopeUV=vec2(pos.x*.79+pos.z*.54,pos.y+pos.x*.23-pos.z*.068);
          vec2 crossUV=vec2(.56*pos.x-.81*pos.z,.65*pos.y-.36*pos.z-.29*pos.x);
          vec3 split=texture2D(weatheringMap,crossUV*vec2(.00126,.00038)).rgb;
          slopeUV+=vec2(12.,18.)*(split.gr-.5);
          vec3 fault=texture2D(weatheringMap,(slopeUV*vec2(.032,.056)+vec2(foldNoise,macro))/128.).rgb;
          vec2 seam=slopeUV*vec2(.071,.129)+fault.rg*1.18;
          vec3 fractures=texture2D(weatheringMap,seam/128.).rgb;
          vec2 bed=seam*vec2(.58,1.7)+fractures.rg*.95;
          float bedding=texture2D(weatheringMap,bed/128.).b;
          float channel=smoothstep(.22,.73,.43*fault.g+.33*fractures.g+.24*foldNoise);
          float seamShade=smoothstep(.27,.80,.66*bedding+.34*fractures.b);
          vec3 cliff=mix(vec3(.056,.068,.086),vec3(.228,.215,.199),channel);
          cliff*=mix(.58,1.27,seamShade)*(.63+.72*macro);
          vec2 outcrop=slopeUV*vec2(.0086,.0131)+.097*fault.rg;
          vec4 large=texture2D(jointedRock,outcrop);
          vec4 small=texture2D(jointedRock,mat2(.74,.67,-.67,.74)*outcrop*2.37+.15*fractures.gb);
          vec4 crag=mix(large,small,.22+.41*macro);
          cliff*=mix(.57,1.42,crag.b)*(1.-.28*crag.a);
          float snowShelf=smoothstep(.52,.82,.47*fractures.r+.31*fault.b+.22*crag.b);
          cliff=mix(cliff,vec3(.62,.68,.73),snowShelf*smoothstep(.43,.82,wn.y)*.73);
          vec3 stone=stoneSample(stoneColour,pos*.245+fault*.46,weights);
          float tonal=clamp(dot(stone,vec3(.2126,.7152,.0722))/.12,.35,2.);
          // Match the physical rock scan to a larger outcrop and retain shelves
          // at a distance where the four-metre sample is smaller than one pixel.
          vec3 blocks=stoneSample(stoneColour,pos*.025+fractures*.12,weights);
          vec3 beds=stoneSample(stoneColour,(pos+vec3(0.,pos.x*.2,0.))*.0061+fault*.09,weights);
          vec3 rifts=stoneSample(stoneRelief,pos*.023+fault*.13,weights)*2.-1.;
          float facies=dot(mix(blocks,beds,.47),vec3(.2126,.7152,.0722));
          cliff*=clamp(.40+4.6*facies,.41,1.62)*mix(1.,.46+.54*tonal,close);
          float ledgeSnow=smoothstep(.63,.89,wn.y+.23*rifts.g+.18*(bedding-.5)+ledge);
          cliff=mix(cliff,vec3(.61,.70,.79),ledgeSnow*.79);
          vec2 edge=crag.rg*2.-1.;
          vec2 splitUV=crossUV*vec2(.0041,.0027)+.095*split.gb;
          vec3 faults=texture2D(stoneColour,splitUV).rgb;
          float erosion=smoothstep(.14,.63,split.g*.62+split.b*.23+.92*faults.g);
          cliff*=mix(.41,1.16,erosion);
          float chute=smoothstep(.61,.79,.45*split.r+.21*split.g+.28*erosion+.53*faults.r);
          cliff=mix(cliff,vec3(.67,.74,.83),chute*smoothstep(.32,.8,wn.y)*.63);
          cliffGradient=-.55*rifts+vec3(1.,.33,-.7)*(split.r-.47)+vec3(.79,0.,.54)*(edge.x+fractures.r-.5)
            +vec3(.23,1.,-.068)*(edge.y+.84*(fractures.b-.5));
          albedo=mix(albedo,cliff,rock);
        }
        vec2 parkUV=pos.xz*.41+vec2(flNoise(pos.xz*.025),flNoise(pos.xz*.022+8.))*.29;
        if(dirt>.004){
          vec3 earth=texture2D(trailColour,parkUV).rgb;
          float pine=flNoise(pos.xz*.074+vec2(.2,.81));
          vec3 needle=vec3(.106,.070,.040)*(.80+.50*macro);
          vec3 soil=mix(needle,earth*vec3(.86,.79,.69),.68);
          float road=abs(pos.x-serviceTrack(pos.z))+12.*(smoothstep(-186.,-108.,pos.z)+smoothstep(690.,715.,-pos.z));
          float trailDistance=abs(pos.x-forestTrack(pos.z))+12.*smoothstep(575.,594.,-pos.z);
          float lateral=min(road,trailDistance);
          float pasture=0.;
          if(pos.x< -290.&&pos.z< -231.&&pos.z> -825.){
            pasture=smoothstep(290.,355.,-pos.x)*smoothstep(231.,263.,-pos.z)*(1.-smoothstep(788.,825.,-pos.z));
            float hoofpath=abs(pos.x-bridleway(pos.z))*.88+10.*smoothstep(776.,796.,-pos.z);
            hoofpath+=.69*(flNoise(pos.xz*.71)-.5)+.72*(flNoise(pos.xz*2.7)-.5);
            lateral=min(lateral,hoofpath);
          }
          float verge=lateral+1.8*(flNoise(pos.xz*.16)-.5);
          float trail=1.-smoothstep(3.25,7.5,verge);
          vec3 forest=mix(soil*.84,vec3(.044,.063,.027),.38+.24*pine);
          float meadow=flNoise(pos.xz*.030+vec2(5.,8.))*.62+pine*.38;
          forest*=mix(vec3(.63,.73,.73),vec3(1.25,1.28,.93),smoothstep(.25,.80,meadow));
          if(pasture>.001){
            float heath=flNoise(pos.xz*.33+pine*.56)*.43+flNoise(pos.xz*.108)*.57;
            vec3 turf=mix(vec3(.043,.073,.026),vec3(.181,.146,.052),smoothstep(.31,.69,heath));
            forest=mix(forest,turf*(.27+1.24*meadow+.46*pine)*(.75+.50*earth.r),.82*pasture);
          }
          float talus=(1.-smoothstep(.69,.91,wn.y))*(.45+.55*foldNoise);
          forest=mix(forest,vec3(.17,.15,.123)*(.46+macro+.30*pine),talus);
          vec3 mineral=mix(soil*vec3(1.24,1.13,1.03),vec3(.25,.183,.112),.32);
          soil=mix(forest,mineral,trail);
          if(close>.002){
            vec2 litter=texture2D(needleCover,pos.xz*.77).rg;
            soil+=vec3(.20,.112,.038)*litter.r*(.70-.46*trail)*close;
            soil+=vec3(.17,.16,.14)*litter.g*(.32+.67*trail)*close;
            float grooves=(lateral-1.15+.32*(pine-.5))/.28;
            float wheelRut=exp(-grooves*grooves);
            soil*=1.-.21*wheelRut*trail*close*(1.-pasture);
            if(pasture>.001){
              // Worn loam, gravel shoulders and shallow hoof impressions.
              // Both scan layers and the litter masks are already resident.
              vec2 clayUV=mat2(.84,.54,-.54,.84)*pos.xz*.137+macro*.13;
              vec3 loam=texture2D(trailColour,clayUV).rgb;
              vec2 bed=texture2D(trailRelief,clayUV).rg*2.-1.;
              float churn=flNoise(pos.xz*1.72)*.49+flNoise(pos.xz*.41)*.34+flNoise(pos.xz*6.3)*.17;
              float damp=smoothstep(.48,.74,churn)*(.41+.59*pine);
              float chips=texture2D(needleCover,clayUV*1.8).g;
              float aggregate=flNoise(pos.xz*16.7);
              vec3 colour=soil*mix(vec3(.78,.79,.71),vec3(1.21,1.10,.96),churn);
              colour*=.70+.55*smoothstep(.21,.72,aggregate);
              colour=mix(colour,loam*vec3(.94,.85,.73),.34*trail);
              colour*=1.-damp*.54;
              colour+=vec3(.17,.15,.13)*chips*(1.2-trail*.46);
              vec2 cell=pos.xz*vec2(2.,1.31);
              vec3 seed=flHash3(floor(cell));
              vec2 delta=(fract(cell)-.5+(seed.xy-.5)*.51)*vec2(.50,.76);
              delta.x+=delta.y*(seed.z-.5);
              float shoe=length(delta*vec2(1.15,.89))*(.91+seed.x*.23)+.031*(aggregate-.5);
              float worn=(1.-smoothstep(.064,.104,shoe))*smoothstep(.78,.97,seed.z)*trail;
              worn*=smoothstep(.28,.62,churn)*(1.-smoothstep(.012,.074,delta.y));
              float rim=smoothstep(.036,.067,shoe)*worn;
              colour*=1.-worn*.16-rim*.21;
              colour*=1.-.19*smoothstep(3.1,5.6,verge);
              soil=mix(soil,colour,pasture*close);
              paddockGradient=mat2(.84,-.54,.54,.84)*bed*.84+delta*(rim*8.-worn*1.8);
              paddockGradient*=pasture*close;
            }
          }
          albedo=mix(albedo,soil,dirt);
        }
        if(concrete>.004){
          vec2 slab=pos.xz/vec2(4.8,5.6);
          slab.x+=mod(floor(slab.y),2.)*.5;
          vec2 joint=abs(fract(slab+.5)-.5)*vec2(4.8,5.6);
          float jointDist=min(joint.x,joint.y),jointAA=max(.006,min(.09,fwidth(pos.x)+fwidth(pos.z)));
          float seam=(1.-smoothstep(.005,.025+jointAA*.55,jointDist))*close;
          float slabEdge=(1.-smoothstep(.015,.105+jointAA,jointDist))*close;
          float age=flNoise(pos.xz*.15+36.)*.25+flNoise(pos.xz*5.5)*.12;
          vec3 paving=mix(vec3(.31,.337,.316),vec3(.49,.48,.42),macro+age-.17);
          float bu=(pos.z+803.)/25.;
          float rad=length(vec2((pos.x-59.-2.5*sin(bu*2.8))/(19.*(1.+.12*clamp(bu,-1.5,1.5))),bu));
          float pool=1.-smoothstep(.98,1.01,rad);
          float tile=smoothstep(.80,.86,rad)*(1.-smoothstep(.95,.985,rad));
          paving=mix(paving,vec3(.29,.40,.372)*(.95+.18*age),pool*.81);
          paving=mix(paving,vec3(.103,.224,.203)*(.81+.26*macro),tile*.86);
          float flake=flNoise(pos.xz*18.);paving*=1.+.14*close*(flake-.5);
          vec2 tyreUV=vec2((pos.x+27.)/132.,(-pos.z-695.)/174.);
          float rubber=texture2D(tyreMap,tyreUV).r*(1.-pool);
          float pores=flNoise(pos.xz*.95+43.);
          float depression=.53*flNoise(pos.xz*.25+13.)+.33*flNoise(pos.xz*.81+93.)+.14*pores;
          float yardWet=smoothstep(.54,.73,depression)*(.45+.55*pores);
          dampPaving=concrete*clamp(yardWet*(1.-tile)+slabEdge*.045*yardWet,0.,1.);
          paving*=1.-clamp(rubber*(.63+.24*flake)+slabEdge*.26+seam*.40,0.,.75)*(1.-pool*.87);
          paving*=1.-.30*dampPaving;
          albedo=mix(albedo,paving,concrete);
        }
        vec2 traceGradient=vec2(0.);float polished=0.,trough=0.;
        if(dist<200.&&cover>.30){
          vec2 cell=(pos.xz-vec2(mapMin))/8.;
          vec3 page=texture2D(trackPages,(floor(cell)+.5)/mapTiles).rgb;
          if(page.b>.5){
            vec2 origin=(floor(page.rg*255.+.5)*${tilePixels}.+.5)/${tilePixels*slotsAcross}.;
            vec2 uv=origin+clamp(fract(cell)*${tilePixels}.-.5,0.,${tilePixels-1}.)/${tilePixels*slotsAcross}.;
            vec2 track=texture2D(trackHeight,uv).rg;
            vec2 xy=1./vec2(${tilePixels*slotsAcross}.);vec2 last=origin+${tilePixels-1}.*xy;
            // Continuous world-space compression: use the measured groove gradient
            // directly. Discrete ray-layer hits at grazing angles alias into wedges.
            polished=track.g;trough=(track.r*255.-128.)/127.;
            if(polished>.003){
              traceGradient=vec2(stamp(min(uv+vec2(xy.x,0.),last)).r-stamp(max(uv-vec2(xy.x,0.),origin)).r,
                                 stamp(min(uv+vec2(0.,xy.y),last)).r-stamp(max(uv-vec2(0.,xy.y),origin)).r)*2.36*smoothstep(.0,.14,polished);
              albedo*=mix(vec3(1.),vec3(.82,.875,.92),polished*cover);
              albedo*=vec3(1.)-vec3(.16,.13,.095)*max(0.,-trough);
              albedo=mix(albedo,vec3(1.,.999,.995),smoothstep(.015,.36,trough)*.54);
            }
          }
        }
        diffuseColor.rgb*=albedo;
      `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=mix(mix(.84,.91,rock),mix(.84,.32,dampPaving),concrete)-polished*.28;
      `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        vec3 grad=vec3(traceGradient.x,0.,traceGradient.y)+cliffGradient*rock;
        if(cover>.005){
          // Broken 3–7 m wind ribs cross the 8–12 m drift geometry. Filter
          // by pixel footprint instead of switching the normal off at 130 m.
          vec2 lee=vec2(.86,.51),along=vec2(-lee.y,lee.x);
          float longitudinal=dot(pos.xz,along),crossSlope=dot(pos.xz,lee);
          float waves=crossSlope*1.13+.91*sin(longitudinal*.20)+.65*sin(pos.z*.071)+3.8*macro+2.4*foldNoise;
          float shortWaves=crossSlope*1.97+.66*sin(longitudinal*.24+waves*.32)+5.2*macro;
          float fin=.5+.5*cos(waves),windPocket=smoothstep(.14,.78,macro);
          vec2 slabs=-lee*(sin(waves)*fin*fin*.245*band(waves)
            +sin(shortWaves)*.083*band(shortWaves))*(.46+.62*windPocket);
          grad.xz+=slabs*mix(1.,.29,snowGroom)*cover*(1.-.78*polished);
        }
        if(close>.001&&cover>.005){
          // Two wind scales cross obliquely. The highest frequencies fade with their pixel footprint.
          vec2 lead=vec2(.87,.493),crossWind=vec2(-.49,.872);
          float ripple1=dot(pos.xz,lead)*10.3+1.9*sin(dot(pos.xz,crossWind)*.88)+6.2*macro;
          float ripple2=dot(pos.xz,vec2(.66,.75))*25.+1.6*sin(ripple1*.23);
          vec2 wind=(lead*cos(ripple1)*.078*band(ripple1)+vec2(.66,.75)*cos(ripple2)*.032*band(ripple2));
          float comb=pos.x*46.+.60*sin(pos.z*.22+1.);
          float tread=pos.x*1.64+.58*sin(pos.z*.054)+.3*macro;
          vec2 corduroy=vec2(cos(comb)*.093*band(comb)+sin(tread)*.015*band(tread),0.);
          wind=mix(wind,wind*.32+corduroy,snowGroom*.85);
          grad.xz+=wind*(.43+.76*macro)*close*cover*(1.-polished*.86);
        }
        if(dirt*close>.01){
          vec3 grit=texture2D(trailRelief,parkUV).rgb*2.-1.;
          grad-=vec3(grit.x,0.,grit.y)*.65*close*dirt;
          grad.xz-=paddockGradient*dirt;
        }
        if(rock*close>.01){
          vec3 nX=texture2D(stoneRelief,pos.zy*.245).rgb*2.-1.;
          vec3 nY=texture2D(stoneRelief,pos.xz*.245).rgb*2.-1.;
          vec3 nZ=texture2D(stoneRelief,pos.xy*.245).rgb*2.-1.;
          grad-=rock*close*.53*(vec3(0.,nX.y,nX.x)*weights.x+vec3(nY.x,0.,nY.y)*weights.y+vec3(nZ.x,nZ.y,0.)*weights.z);
        }
        normal=normalize(normal-mat3(viewMatrix)*(grad-wn*dot(grad,wn)));
      `).replace('#include <opaque_fragment>',`
        if(cover>.003){
          vec3 N=normalize(inverseTransformDirection(normal,viewMatrix));
          vec3 V=normalize(cameraPosition-pos);
          float nl=dot(N,crystalSun),nv=clamp(dot(N,V),0.,1.);
          float limb=1.-smoothstep(.06,.76,abs(nl));
          float backlight=pow(clamp(dot(-V,crystalSun),0.,1.),2.);
          float exposed=clamp(max(0.,nl)*2.,0.,1.);
          float daylight=clamp(crystalStrength,0.,1.35);
          float skyEnergy=clamp(dot(reflectedLight.indirectDiffuse,vec3(.21,.72,.07))*2.7,0.,1.);
          // Short-wavelength transmission is strongest through the terminal
          // slope and the thin upwind lip. The ice crust reflects the sky at grazing angles.
          vec3 glacial=vec3(.044,.131,.225)*daylight*(.16+.90*limb+.30*(1.-exposed))*
            (.58+.85*backlight)*(.61+.39*skyEnergy);
          float fresnel=.022+.78*pow(1.-nv,4.);
          fresnel*=1.-.60*max(0.,-trough);
          vec3 skyReturn=vec3(.32,.58,.82)*(.38*daylight+.60*skyEnergy);
          float shoulder=smoothstep(.02,.32,trough),powder=snowSurface.y;
          outgoingLight+=(glacial*(1.-.76*polished)+skyReturn*fresnel*(.44+.54*snowGroom+.26*polished)
            +shoulder*vec3(.16,.19,.23)*(.30+.75*daylight)*powder)*cover;
        }
        if(pos.y<744.&&concrete<.99){
          vec2 forestUV=(pos.xz-mapMin)/(mapTiles*8.);
          float canopy=texture2D(canopyMap,forestUV).r;
          vec2 shadeOffset=crystalSun.xz*(4.1/max(.41,crystalSun.y))/(mapTiles*8.);
          float projected=texture2D(canopyMap,forestUV+shadeOffset).r;
          float farShadow=projected*smoothstep(49.,84.,dist)*clamp(crystalStrength,0.,1.);
          outgoingLight*=1.-vec3(.84,.77,.65)*max(canopy*.87,farShadow*.72);
        }
        if(skiFootprint.w>0.&&dist<55.){
          vec2 ds=pos.xz-skiFootprint.xz;
          float along=dot(ds,skiAxis),across=dot(ds,vec2(-skiAxis.y,skiAxis.x));
          float occluded=exp(-along*along*2.6-across*across*7.3);
          float edgeDist=abs(across)-.14;
          float blade=exp(-edgeDist*edgeDist*105.)*(1.-smoothstep(.49,.95,abs(along)));
          outgoingLight*=1.-skiFootprint.w*(vec3(.21,.18,.14)*occluded+blade*vec3(.36,.33,.28));
        }
        if(dampPaving>.015){
          float grazing=1.-clamp(dot(wn,normalize(cameraPosition-pos)),0.,1.);
          outgoingLight+=wetHorizon*dampPaving*(.013+.26*grazing*grazing*grazing);
        }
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
      if(info.fogColor)uniforms.wetHorizon.value.copy(info.fogColor);
      if(info.sunDirection)uniforms.crystalSun.value.copy(info.sunDirection).normalize();
      if(info.sunColor)uniforms.crystalColour.value.copy(info.sunColor);
      uniforms.crystalStrength.value=Math.min(1.5,Math.max(0,(info.sunStrength??2)/2));
    }
    function contact(foot,s){
      uniforms.skiFootprint.value.set(foot.x,foot.y,foot.z,s.gear==='ski'&&s.grounded&&!s.grinding?1:0);
      uniforms.skiAxis.value.set(Math.sin(s.heading),-Math.cos(s.heading));
    }
    return {...pack,material,ready,contact,prime(){for(const u of Object.values(uniforms))if(u.value?.isTexture)renderer.initTexture(u.value)},update:tracks.update,reset(){tracks.reset();pack.resetSink()},setAtmosphere};
  }
  globalThis.ValleySnow={create,snowpack};
})();
