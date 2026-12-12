/* Subalpine stands, circulating gondolas and snow dye all share the playable height field. */
(() => {
  'use strict';
  if(typeof require==='function'&&!globalThis.ValleyCableway)require('./cableway.js');
  const tau=2*Math.PI, snowline=728, slopeLimit=Math.cos(Math.PI/6);
  const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
  function randomSequence(seed){
    return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  }
  const placementCache=new WeakMap();
  function placements(terrain){
    if(placementCache.has(terrain))return placementCache.get(terrain);
    const rand=randomSequence(814724), list=[],buckets=new Map(),normal={};
    const data=terrain.getMeshData(),row=data.segments+1,stops=ValleyCableway.stations(terrain);
    const key=(a,b)=>a+','+b;
    function plant(x,z,strength){
      if(ValleyRanch.clearTrees(x,z)||ValleyCrag.contains(x,z))return;
      if(x<=-970||x>=970||z<=(terrain.minZ??terrain.min)+30||z>=(terrain.maxZ??terrain.max)-30)return;
      const y=terrain.getHeight(x,z);
      const localLine=snowline-14*(.5+.5*Math.sin(x*.011+z*.003));
      if(y>=localLine||rand()>clamp((localLine-y)/27,0,1))return;
      const surface=terrain.getSurfaceType(x,z);
      if(terrain.getNormal(x,z,normal).y<=slopeLimit||terrain.park.clearTrees(x,z))return;
      if(surface!=='powder'&&!(surface==='dirt'&&z< -170))return;
      const gx=Math.round((x-terrain.min)/data.spacing),gz=Math.round((z-(terrain.minZ??terrain.min))/data.spacing);
      if(data.grooming[gz*row+gx]>.22||(z>stops[0].z-15&&z<stops.at(-1).z+15&&Math.abs(x-ValleyCableway.centerX(stops,z))<9.4)||stops.some(s=>Math.abs(z-s.z)<16&&Math.abs(x-s.x)<12))return;
      // Partially retain the exposed central shoulder of the eastern couloir.
      const basin=(x-212)**2/55**2+(z-423)**2/140**2;
      if(basin<1.0)return;
      for(const lip of terrain.lips)if(Math.abs(z-lip.z)<97&&Math.abs(x-lip.x)<lip.halfWidth+9)return;
      const h=(5.2+rand()*8.3+rand()*4.6)*(.70+.30*clamp((localLine-y+12)/70,0,1))*(.83+.17*strength);
      const stretch=.78+rand()*.39, minGap=1.5+h*stretch*.15;
      const bx=Math.floor(x/9),bz=Math.floor(z/9);
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const p of buckets.get(key(bx+i,bz+j))||[]){
        if((x-p.x)**2+(z-p.z)**2<(minGap+p.gap)**2)return;
      }
      const tree={x,y,z,h,w:h*stretch,yaw:rand()*tau,type:Math.floor(rand()*4),gap:minGap,ny:normal.y};
      list.push(tree);const bin=key(bx,bz);if(!buckets.has(bin))buckets.set(bin,[]);buckets.get(bin).push(tree);
    }
    function grove(cx,cz,radius,n){
      const angle=rand()*tau,stretch=.44+rand()*.45,ca=Math.cos(angle),sa=Math.sin(angle);
      for(let i=0;i<n;i++){
        const a=rand()*tau,r=radius*Math.sqrt(rand())*(.3+.7*rand());
        const px=Math.cos(a)*r,pz=Math.sin(a)*r*stretch;
        plant(cx+px*ca-pz*sa,cz+px*sa+pz*ca,1-r/radius);
      }
    }
    for(const [x,z,r,n] of [[-72,741,44,100],[82,710,62,128],[-91,597,63,130],[99,540,50,105],[-62,450,45,100],[91,348,62,110],[-248,-3,50,75],[147,447,31,43],[280,396,39,53]])grove(x,z,r,n);
    for(let z=-185;z> -657;z-=47){
      const x=terrain.park.trailX(z);grove(x-23,z,25,48);grove(x+25,z-17,31,57);
    }
    for(let i=0;i<175;i++)grove((rand()-.5)*1790,rand()*1830-965,32+rand()*112,31+rand()*78);
    for(let z=910;z<terrain.maxZ-100;z+=56){
      const trail=terrain.trails?.find(t=>t.id==='cirques');
      if(!trail)break;
      const p=trail.points.reduce((best,s)=>Math.abs(s.z-z)<Math.abs(best.z-z)?s:best);
      if(terrain.getHeight(p.x,p.z)>snowline)break;
      grove(p.x-29,z,32,59);grove(p.x+29,z+21,26,41);
    }
    for(let i=0;i<121&&terrain.maxZ>1100;i++)grove((rand()-.5)*1680,910+rand()*1030,29+rand()*90,28+rand()*68);
    // Windbreaks on the old mill's west bank and rear ridge. Append these
    // after the mountain groves to preserve every existing seeded tree.
    for(const [x,z,radius] of [[-123,-785,43],[-109,-859,41],[-129,-934,44],[-57,-961,58],[33,-965,51]]){
      grove(x,z,radius,27);
    }
    ValleyRanch.groves(grove);
    globalThis.ValleySurf?.groves?.(grove);
    list.canopyDistance=p=>{
      if(p.y>snowline+30)return Infinity;
      let nearest=Infinity;const bx=Math.floor(p.x/9),bz=Math.floor(p.z/9);
      for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){
        const bin=buckets.get(key(bx+i,bz+j));if(!bin)continue;
        for(const tree of bin){
          const radial=Math.hypot(tree.x-p.x,tree.z-p.z);
          const t=clamp((p.y-tree.y)/tree.h,0,1);
          const r=tree.w*.21,dy=p.y-tree.y;
          // Distance in the axial section of the actual tapered crown.
          const along=clamp(((r-radial)*r+dy*tree.h)/(r*r+tree.h*tree.h),0,1);
          const distance=dy>=0&&dy<=tree.h&&radial<=(1-t)*r?0:Math.hypot(radial-(1-along)*r,dy-along*tree.h);
          nearest=Math.min(nearest,distance);
        }
      }
      return nearest;
    };
    placementCache.set(terrain,list);
    return list;
  }
  function boughGeometry(T,type){
    const rand=randomSequence(491+type*473),p=[],uv=[],index=[],normals=[];
    const levels=[11,11,13,10][type],width=[.206,.228,.180,.247][type],tilt=(rand()-.5)*.006;
    const heightGain=[.50,.82,.61,.75][type],eddy=randomSequence(269+type*21);
    function band(angle,r,stem,spread,hang,tile,twist){
      // Separate the tips of the outer whorl from the heavier hanging inner fans.
      const c=Math.cos(angle),s=Math.sin(angle),first=p.length/3;
      const bend=(eddy()-.5)*r*.35,lift=eddy()*Math.min(.039,r*.46);
      const breadth=.61+.44*eddy();
      for(let k=0;k<4;k++){
        const u=[0,.34,.72,1][k],ww=spread*breadth*[.30,.96,.89,.72][k];
        const yy=stem+[.014,.009,-.51*hang,-hang+lift][k],out=r*u;
        for(let side=-1;side<=1;side+=2){
          const w=ww*side;
          const cross=w+bend*u*u;
          p.push(tilt*stem+c*out-s*cross,yy+w*twist,s*out+c*cross);
          // Each curved bough shades independently, including snow facing up and drooping tips.
          const rise=.56+.28*(1-u),length=Math.hypot(c*.58-s*side*.40,rise,s*.58+c*side*.40);
          normals.push((c*.58-s*side*.40)/length,rise/length,(s*.58+c*side*.40)/length);
          const tx=tile%2,ty=1-Math.floor(tile/2);
          uv.push((tx+(side<0?.008:.992))*.5,(ty+.008+.984*u)*.5);
        }
      }
      for(let k=0;k<3;k++){const a=first+k*2;index.push(a,a+1,a+3,a,a+3,a+2);}
    }
    let phase=rand()*tau;
    for(let l=0;l<levels;l++){
      const u=l/(levels-1), count=Math.round(9-3.3*u),stem=.10+u*.855;
      phase+=1.63+rand()*.75;
      for(let j=0;j<count;j++){
        const a=phase+j*tau/count+(rand()-.5)*.32;
        const radius=width*(.76+rand()*.44)*Math.pow(1-u*.94,.75)*(.75+.26*Math.min(1,l*.63));
        const down=(.038+.092*(1-u))*(.43+rand()*1.03)*heightGain;
        const stemY=stem+(rand()-.5)*.072;
        band(a,radius,stemY,radius*(.29+rand()*.15),down,(l+j+type)%4,(rand()-.5)*.82);
        // Suspended secondary fans fill the inside of a spruce and leave open space at the tips.
        if(u<.95&&rand()>.16)band(a+.19,radius*(.63+.12*rand()),stemY+.024,radius*.48,down*1.84,(l+j+2)%4,(rand()-.5)*1.45);
      }
    }
    for(let i=0;i<4;i++)band(tau*i/4,.021,.995,.012,.067,i,.27);
    const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(p,3));geom.setAttribute('normal',new T.Float32BufferAttribute(normals,3));geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geom.setIndex(index);return geom;
  }
  function silhouette(T,type){
    // Tapered crossing planes reduce transparent fill; the atlas contains the entire tree.
    const positions=[],uv=[],normals=[],indices=[],tx=type%2,ty=1-Math.floor(type/2);
    const bands=[[0,.42],[.17,1],[.46,.89],[.76,.52],[1,.14]];
    for(let j=0;j<2;j++){
      const a=j*Math.PI/2,c=Math.cos(a),s=Math.sin(a),start=positions.length/3;
      for(const [y,w] of bands)for(const side of [-1,1]){
        const xx=.27*side*w;
        positions.push(xx*c,y,xx*s);normals.push(.46*side*c,.887,.46*side*s);
        uv.push((tx+.5+.488*side*w)*.5,(ty+.004+.992*y)*.5);
      }
      for(let i=0;i<bands.length-1;i++){const k=start+2*i;indices.push(k,k+1,k+3,k,k+3,k+2)}
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);return geo;
  }
  function standMaterial(T,texture,atmosphere,impostor=false){
    const m=new T.MeshStandardMaterial({map:texture,side:T.DoubleSide,roughness:.91,metalness:0,alphaTest:.29});
    m.onBeforeCompile=shader=>{
      shader.vertexShader='varying float branchSnow, crownHeight, needleTint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        crownHeight=position.y;
        vec2 treeCell=instanceMatrix[3].xz*.019;
        needleTint=fract(17.34*dot(treeCell,vec2(5.11,1.21)));
        branchSnow=(.48+.47*sin(treeCell.x*3.83+treeCell.y*4.14))*smoothstep(-360.,-90.,instanceMatrix[3].z);`);
      // Needle clusters transmit skylight through both sides. Keep the outward
      // crown normal on the reverse of a card, with a softer response underneath.
      shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal*=faceDirection;');
      shader.fragmentShader='varying float branchSnow, crownHeight, needleTint;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
        float frost=smoothstep(.13,.64,dot(diffuseColor.rgb,vec3(.21,.72,.07)));
        float crown=smoothstep(.10,.96,crownHeight);
        float retained=branchSnow*(.74+.26*crown);
        float pigment=(.56+.67*clamp(diffuseColor.g*5.,0.,1.))*(.78+.43*needleTint);
        // Lower stands retain older, warm green needles below the snow line.
        vec3 needles=mix(vec3(.021,.039,.016),vec3(.075,.11,.042),crown)*pigment;
        needles*=mix(vec3(.72,.94,1.21),vec3(1.27,1.,.78),needleTint);
        diffuseColor.rgb=mix(needles,diffuseColor.rgb,.25+.75*min(1.,retained*2.));

        diffuseColor.rgb*=mix(vec3(.69,.85,.75),vec3(1.),frost);
        diffuseColor.rgb=mix(diffuseColor.rgb,needles,frost*(1.-retained)*.94);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.83,.89,.91),frost*retained*.38);
        // The distant crossed planes cannot cast branch shadows onto each other.
        ${impostor?'diffuseColor.rgb*=mix(.42,.82,crown);':'diffuseColor.rgb*=gl_FrontFacing?1.:.64;'}`);
    };
    m.customProgramCacheKey=()=>'valley-conifer-'+(impostor?'crown':'branch');
    atmosphere.applyMaterial(m);return m;
  }
  function treeStand(T,terrain,scene,atmosphere){
    const list=placements(terrain),dummy=new T.Object3D(),matNear=standMaterial(T,RidgeAlpineMaps.texture(T,'branch'),atmosphere);
    const matFar=standMaterial(T,ValleyForestAtlas.texture(T),atmosphere,true);
    const bark=new T.MeshStandardMaterial({color:0x594a39,roughness:.94});atmosphere.applyMaterial(bark);
    const trunkGeo=new T.CylinderGeometry(.004,.019,.92,7,1);trunkGeo.translate(0,.46,0);
    const names=['Alpine fir','Mountain spruce','Narrow fir','Old spruce'];
    const counts=[0,0,0,0];for(const tree of list)counts[tree.type]++;
    function group(geometry,material,max,name){
      const m=new T.InstancedMesh(geometry,material,Math.max(1,max));m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      m.name=name;m.count=0;m.castShadow=m.receiveShadow=true;
      m.boundingSphere=new T.Sphere(new T.Vector3(0,350,650),2150);scene.add(m);return m;
    }
    const trunk=group(trunkGeo,bark,list.length,'Near conifer trunks');
    const close=names.map((name,i)=>group(boughGeometry(T,i),matNear,counts[i],name+' branches'));
    const distant=names.map((name,i)=>group(silhouette(T,i),matFar,counts[i],name+' crowns'));
    const matrix=new Float32Array(list.length*16);
    for(let i=0;i<list.length;i++){
      const tree=list[i];dummy.position.set(tree.x,tree.y-.095,tree.z);
      // Lean the whole instance so the spine, branch tips, shadows and LOD stay together.
      dummy.rotation.set(.024*Math.sin(tree.x*.076),tree.yaw,.021*Math.cos(tree.z*.076),'YXZ');
      dummy.scale.set(tree.w,tree.h,tree.w);dummy.updateMatrix();
      matrix.set(dummy.matrix.elements,i*16);
    }
    const batch=[trunk,...close,...distant],stats={trees:list.length,snowline,nearTrees:0,farTrees:0,highest:Math.max(...list.map(t=>t.y)),maxSlope:Math.acos(Math.min(...list.map(t=>t.ny)))*180/Math.PI};
    let lastX=Infinity,lastZ=Infinity;
    function update(p){
      if((p.x-lastX)**2+(p.z-lastZ)**2<10**2)return;lastX=p.x;lastZ=p.z;
      for(const m of batch)m.count=0;
      function write(m,index){
        const arr=m.instanceMatrix.array,offset=m.count++*16;
        for(let k=0;k<16;k++)arr[offset+k]=matrix[index+k];
      }
      for(let i=0;i<list.length;i++){
        const o=list[i],d2=(o.x-p.x)**2+(o.z-p.z)**2;
        if(d2>1350**2)continue;
        // Vary switching distances by tree so an entire clump never changes at once.
        const radius=91+o.h*2.1;
        if(d2<radius*radius){write(trunk,i*16);write(close[o.type],i*16)}
        else write(distant[o.type],i*16);
      }
      for(const m of batch){
        m.visible=m.count>0;m.instanceMatrix.needsUpdate=true;
      }
      stats.nearTrees=trunk.count;stats.farTrees=distant.reduce((n,m)=>n+m.count,0);
    }
    return {update,stats};
  }
  function lift(T,terrain,scene,atmosphere,relief){
    const line=ValleyCableway.create(terrain,relief),up=new T.Vector3(0,1,0);
    const geometry={beam:new T.BoxGeometry(),tube:new T.CylinderGeometry(1,1,1,8),pylon:new T.CylinderGeometry(.72,1,1,10)};
    const material=new T.MeshStandardMaterial({color:0xffffff,roughness:.67,metalness:.28});atmosphere.applyMaterial(material);
    const buckets={beam:[],tube:[],pylon:[]},d=new T.Vector3(),m=new T.Object3D(),V=(x,y,z)=>new T.Vector3(x,y,z);
    function box(x,y,z,w,h,l,col,yaw=0){
      m.position.set(x,y,z);m.rotation.set(0,yaw,0);m.scale.set(w,h,l);m.updateMatrix();
      buckets.beam.push([m.matrix.clone(),col]);
    }
    function rod(shape,a,b,r,col){
      d.subVectors(b,a);const len=d.length();m.position.copy(a).lerp(b,.5);m.quaternion.setFromUnitVectors(up,d.normalize());m.scale.set(r,len,r);m.updateMatrix();
      buckets[shape].push([m.matrix.clone(),col]);
    }
    for(const t of line.supports){
      if(t.station>=0)continue;
      const head=V(t.x,t.y-.32,t.z);
      box(t.x,t.base+.17,t.z,1.85,.55,1.98,'#999c91');
      rod('pylon',V(t.x,t.base+.35,t.z),head,.50,'#829296');
      rod('beam',V(t.x-line.half-.55,t.y-.42,t.z),V(t.x+line.half+.55,t.y-.42,t.z),.38,'#667a7d');
      for(const side of [-1,1]){
        const x=t.x+side*line.half;
        rod('tube',V(t.x,t.y-2.5,t.z),V(x,t.y-.40,t.z),.115,'#73878a');
        box(x,t.y-.48,t.z,.30,.26,2.96,'#465559');
        for(const dz of [-1.15,-.41,.41,1.15])rod('tube',V(x-.14,t.y-.28,t.z+dz),V(x+.14,t.y-.28,t.z+dz),.25,'#475355');
      }
    }
    const pa=new T.Vector3(),pb=new T.Vector3();
    for(const s of line.spans)for(const side of [-1,1]){
      line.sample(s,0,side,pa);
      const steps=Math.max(1,Math.ceil(s.length/11));
      for(let j=1;j<=steps;j++){line.sample(s,j/steps,side,pb);rod('tube',pa,pb,.055,'#34444a');pa.copy(pb)}
    }
    for(const begin of [line.length,2*line.length+Math.PI*line.half]){
      line.poseAt(begin,pa);
      for(let i=1;i<=20;i++){line.poseAt(begin+Math.PI*line.half*i/20,pb);rod('tube',pa,pb,.055,'#34444a');pa.copy(pb)}
    }
    const signP=[],signUV=[],signIndex=[],label=document.createElement('canvas');label.width=768;label.height=128*line.stations.length;
    const ctx=label.getContext('2d');
    for(const [i,stop] of line.stations.entries()){
      const deck=line.platformHeight(stop),cx=stop.ax,z=stop.az,y=deck+3.75;
      // The access platform runs beside the uphill cabin. The floor of the carrier clears its deck.
      box(cx+5.55,deck-.19,z,3.7,.36,15.2,'#929c92');box(cx+3.87,deck+.013,z,.24,.04,14.9,'#d0a854');
      for(const dz of [-5.9,0,5.9]){
        for(const dx of [-3.95,4.0,7.0]){
          const base=terrain.getHeight(cx+dx,z+dz)-.32,h=Math.max(.24,deck-base);
          box(cx+dx,base+h*.5,z+dz,.40,h,.47,'#8c9388');
          box(cx+dx,base+.17,z+dz,.72,.53,.82,'#a3a59a');
        }
        box(cx+7,deck+2.04,z+dz,.21,4.1,.23,'#425754');
        box(cx-3.95,deck+2.06,z+dz,.22,4.5,.24,'#405652');
        for(const dx of [6.97,-3.95]){
          rod('tube',V(cx+dx,y-.5,z+dz),V(cx+dx+(dx>0?-1.13:1.13),y+.53,z+dz),.075,'#586966');
        }
      }
      box(cx+1.48,y+.73,z,12.0,.26,16.9,'#526461');
      box(cx+1.48,y+.98,z,12.24,.25,17.12,'#dce6ec');
      // Fascia, larch windbreak and railings share the station's existing batches.
      for(const face of [-1,1]){
        box(cx+1.48,y+.39,z+face*8.38,11.94,.48,.20,'#995634');
        box(cx+1.48,y+.11,z+face*8.38,11.94,.08,.20,'#dfaa69');
      }
      for(let plank=0;plank<19;plank++){
        box(cx+7.08,deck+1.99,z-5.73+plank*.30,.145,3.95,.226,
          ['#b67d55','#996441','#c28b57','#a36d49'][plank%4]);
      }
      for(const railY of [.42,1.08])box(cx+7,deck+railY,z+3.8,.096,.092,7.6,'#68766d');
      for(const dz of [1.9,3.8,7.55])box(cx+7,deck+.53,z+dz,.075,1.1,.075,'#50625e');
      if(stop.terminal){
        box(cx+1.48,y+1.15,z,12.25,.21,17.11,'#edf2f6');
        for(let col=0;col<7;col++)box(cx-3.70+col*1.70,y+1.28,z,.065,.07,17.11,'#d3dfe7');
      }
      // Sheltered ticket hut, glazing and the uphill access ramp.
      const hutX=cx-3.97,hutZ=z-2.9;
      let footing=Infinity;
      for(const dx of [-1.05,1.05])for(const dz of [-1.86,1.86])footing=Math.min(footing,terrain.getHeight(hutX+dx,hutZ+dz)-.19);
      box(hutX,(deck+footing)*.5,hutZ,2.18,Math.max(.24,deck-footing),3.72,'#818b83');
      box(hutX,deck+.77,hutZ,2.0,1.56,3.5,'#b2a189');
      box(cx-3.97,deck+2.04,z-2.9,1.96,.98,3.43,'#435e66');
      box(cx-3.97,deck+2.72,z-2.9,2.34,.23,3.92,'#75867f');
      for(const dz of [-4.5,-2.9,-1.3])box(cx-2.96,deck+2.04,z+dz,.07,1.04,.09,'#c0c9bb');
      const entryX=stop.x-1.3,endZ=z+7.36,approach=terrain.getHeight(entryX,endZ+7)+relief(entryX,endZ+7);
      const yaw=Math.atan2(4.5,7),length=Math.hypot(4.5,7),steps=Math.max(12,Math.ceil(Math.abs(approach-deck)/.19));
      for(let j=0;j<steps;j++){
        const f=(j+.5)/steps,h=approach+(deck-approach)*f;
        box(entryX-4.5*f,h-.11,endZ+7-f*7,2.68,.22,length/steps+.018,j%2?'#b49168':'#aa8059',yaw);
      }
      for(const side of [-1.23,1.23]){
        const dx=side*Math.cos(yaw),dz=-side*Math.sin(yaw);
        const foot=V(entryX+dx,approach-.27,endZ+7+dz),head=V(entryX-4.5+dx,deck-.27,endZ+dz);
        rod('beam',foot,head,.19,'#5f665e');
        for(const f of [.1,.55,.96]){
          const a=foot.clone().lerp(head,f),base=terrain.getHeight(a.x,a.z);
          if(a.y>base+.2)rod('beam',V(a.x,base-.2,a.z),a,.16,'#6d7267');
        }
        for(const f of [.02,.26,.5,.74,.98]){const a=foot.clone().lerp(head,f);rod('tube',a,a.clone().addScaledVector(up,1.24),.037,'#576565')}
        rod('tube',foot.addScaledVector(up,1.24),head.addScaledVector(up,1.24),.048,'#ca8d56');
      }
      for(const offset of [-6.2,1.7,4.65])box(cx+6.64,y+.52,z+offset,.21,.09,1.42,'#f3e4b6');
      // Station signs are one atlas and one draw call, with type facing both approaches.
      const ry=i*128;ctx.fillStyle='#24413e';ctx.fillRect(0,ry,768,128);ctx.fillStyle='#dfbe77';ctx.fillRect(12,ry+14,8,100);
      ctx.textBaseline='middle';ctx.fillStyle='#f5f3e7';ctx.font='700 73px system-ui,sans-serif';ctx.textAlign='left';ctx.fillText(stop.name,48,ry+64);
      ctx.fillStyle='#f6d5a4';ctx.font='600 41px system-ui,sans-serif';ctx.textAlign='right';ctx.fillText(stop.terminal?'SUMMIT':'GONDOLA  ↑',739,ry+64);
      for(const face of [-1,1]){
        const start=signP.length/3;
        for(const [xx,yy] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
          signP.push(cx+1.48+face*xx*3.6,y+.51+yy*.60,z+face*8.62);
          signUV.push(xx<0?.003:.997,1-(i+(yy<0?.993:.007))/line.stations.length);
        }
        signIndex.push(start,start+1,start+2,start,start+2,start+3);
      }
    }
    const tex=new T.CanvasTexture(label);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
    const signMat=new T.MeshStandardMaterial({map:tex,roughness:.86});atmosphere.applyMaterial(signMat);
    const sg=new T.BufferGeometry();sg.setAttribute('position',new T.Float32BufferAttribute(signP,3));sg.setAttribute('uv',new T.Float32BufferAttribute(signUV,2));sg.setIndex(signIndex);sg.computeVertexNormals();
    const stationSigns=new T.Mesh(sg,signMat);stationSigns.name='Gondola station nameplates';scene.add(stationSigns);
    for(const [shape,list] of Object.entries(buckets)){
      const mesh=new T.InstancedMesh(geometry[shape],material,list.length);mesh.name='Gondola infrastructure '+shape;
      for(let i=0;i<list.length;i++){mesh.setMatrixAt(i,list[i][0]);mesh.setColorAt(i,new T.Color(list[i][1]))}
      mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh);
    }
    const cabinMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.45,metalness:.23});atmosphere.applyMaterial(cabinMat);
    const cabins=new T.InstancedMesh(buildCabin(T),cabinMat,line.count);
    cabins.name='Circulating enclosed gondolas';cabins.instanceMatrix.setUsage(T.DynamicDrawUsage);cabins.castShadow=cabins.receiveShadow=true;
    cabins.frustumCulled=false;scene.add(cabins);
    const inside=passengerCompartment(T);inside.name='Occupied gondola interior';inside.visible=false;scene.add(inside);
    const carrier={},eye=new T.Vector3(),target=new T.Vector3(),platformEye=new T.Vector3();
    function update(dt){
      const arrival=line.advance(dt);m.scale.setScalar(1);
      for(let i=0;i<line.count;i++){
        line.cabinPose(i,carrier);m.position.set(carrier.x,carrier.y,carrier.z);
        m.rotation.set(0,carrier.yaw,carrier.roll,'YXZ');
        // One instanced shell is exchanged for its cutaway interior while occupied.
        if(line.info?.cabin===i&&!line.info.waiting)m.scale.setScalar(0);
        m.updateMatrix();cabins.setMatrixAt(i,m.matrix);m.scale.setScalar(1);
      }
      cabins.instanceMatrix.needsUpdate=true;inside.visible=!!line.info&&!line.info.waiting;
      return arrival;
    }
    function cameraPose(camera){
      const r=line.info,s=r.station,deck=line.platformHeight(s);
      platformEye.set(s.ax+5.26,deck+1.52,s.az-.4);
      if(r.waiting){
        line.cabinPose(r.cabin,carrier);camera.position.copy(platformEye);
        target.set(carrier.x,carrier.y-2.64,carrier.z);
        camera.lookAt(target);return;
      }
      line.cabinPose(r.cabin,carrier);inside.position.set(carrier.x,carrier.y,carrier.z);inside.rotation.set(0,carrier.yaw,carrier.roll,'YXZ');
      eye.set(.27,-2.58,.045).applyQuaternion(inside.quaternion).add(inside.position);
      target.set(-.31,-.19,1).applyQuaternion(inside.quaternion).add(eye);
      const ease=r.boarding*r.boarding*(3-2*r.boarding);
      camera.position.copy(platformEye).lerp(eye,ease);
      // Align to the valley as the doors slide shut. Keep the vertical stable through pylon saddles.
      camera.lookAt(target);
    }
    return {line,update,cameraPose,count:line.count,towerCount:line.supports.length};
  }

  function passengerCompartment(T){
    const parts=[],d=new T.Object3D();
    function panel(x,y,z,w,h,l,color){
      d.position.set(x,y,z);d.scale.set(w,h,l);d.updateMatrix();parts.push([d.matrix.clone(),color]);
    }
    // Sightlines pass through the front and side windows of the occupied car.
    panel(0,-3.60,0,2.49,.13,2.05,'#454b47');panel(0,-1.98,0,2.48,.11,2.04,'#d3ceba');
    for(const x of [-1.19,1.19]){
      panel(x,-3.41,0,.08,.34,2.02,'#ad5b46');panel(x,-3.18,0,.10,.105,2.05,'#384748');
      for(const z of [-.92,.92])panel(x,-2.67,z,.066,1.33,.066,'#46575a');
    }
    for(const z of [-.991,.991]){
      panel(0,-3.40,z,2.42,.37,.10,'#ad5b46');panel(0,-3.174,z,2.41,.083,.12,'#314347');
      panel(0,-2.08,z,2.44,.11,.09,'#637273');
    }
    panel(-1.10,-2.94,.25,.047,.047,1.19,'#bcc8c6');
    panel(.78,-2.62,.969,.041,1.02,.044,'#526266');
    panel(-.76,-2.06,.83,.78,.045,.043,'#9aa8a5');
    for(const x of [-.48,-.405])panel(x,-2.176,.83,.018,.22,.021,'#8d8873');
    panel(-.443,-2.286,.83,.092,.028,.036,'#c1b993');
    panel(0,-3.29,-.68,2.09,.22,.37,'#48635e');panel(0,-3.04,-.87,2.11,.38,.11,'#465d59');
    const material=new T.MeshStandardMaterial({color:0xffffff,roughness:.64,metalness:.17,emissive:0x292c29,emissiveIntensity:.22});
    const mesh=new T.InstancedMesh(new T.BoxGeometry(),material,parts.length);
    for(const [i,[matrix,color]] of parts.entries()){mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,new T.Color(color))}
    mesh.frustumCulled=false;return mesh;
  }
  function buildCabin(T){
    const p=[],n=[],color=[],idx=[],v=new T.Vector3(),q=new T.Quaternion(),matrix=new T.Matrix4(),normalMat=new T.Matrix3();
    function part(g,xyz,scale,col,rotation=[0,0,0]){
      q.setFromEuler(new T.Euler(...rotation));matrix.compose(new T.Vector3(...xyz),q,new T.Vector3(...scale));normalMat.getNormalMatrix(matrix);
      const gpos=g.attributes.position,gn=g.attributes.normal,start=p.length/3,c=new T.Color(col);
      for(let i=0;i<gpos.count;i++){v.fromBufferAttribute(gpos,i).applyMatrix4(matrix);p.push(v.x,v.y,v.z);v.fromBufferAttribute(gn,i).applyMatrix3(normalMat).normalize();n.push(v.x,v.y,v.z);color.push(c.r,c.g,c.b)}
      for(let i=0;i<(g.index?g.index.count:gpos.count);i++)idx.push(start+(g.index?g.index.getX(i):i));g.dispose();
    }
    function shell(y,rx,ry,rz,top,bottom,col){
      const g=new T.CylinderGeometry(top,bottom,1,12,1,false,Math.PI/12);part(g,[0,y,0],[rx,ry,rz],col);
    }
    shell(-3.21,1.29,.57,1.07,1,.80,'#ad452d');shell(-2.67,1.3,.67,1.055,.94,1,'#354f5d');
    shell(-2.26,1.27,.19,1.035,.89,.95,'#c2cecf');shell(-3.55,1.04,.15,.89,.99,.89,'#384145');
    for(let i=0;i<8;i++){
      const a=i*tau/8;part(new T.BoxGeometry(),[1.25*Math.sin(a),-2.66,1.015*Math.cos(a)],[.045,.73,.051],'#25363c',[0,a,0]);
    }
    part(new T.BoxGeometry(),[0,-2.08,0],[1.15,.20,.68],'#69787a');
    part(new T.CylinderGeometry(.068,.078,1,7),[.29,-1.25,0],[1,1.72,1],'#535e60',[0,0,-.19]);
    part(new T.BoxGeometry(),[.25,-.30,0],[.48,.18,.42],'#6f7f7c');part(new T.BoxGeometry(),[.11,-.10,0],[.25,.16,.58],'#2d3a3e');
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('color',new T.Float32BufferAttribute(color,3));g.setIndex(idx);return g;
  }
  function parkDye(T,terrain,scene,atmosphere,relief){
    const size=128,canvas=document.createElement('canvas');canvas.width=size;canvas.height=size;
    const ctx=canvas.getContext('2d'),pixels=ctx.createImageData(size,size),bytes=pixels.data,rand=randomSequence(49176);
    for(let j=0;j<size;j++)for(let i=0;i<size;i++){
      const x=(i+.5)/size*2-1,y=(j+.5)/size;const grain=rand(),edge=.63+.065*Math.sin(tau*y*2)+.026*Math.sin(tau*y*5)+.07*grain;
      const fall=clamp(1-(Math.abs(x)-edge)/.24,0,1),a=fall*fall*(.55+.44*grain);
      const k=(j*size+i)*4;bytes[k]=59+Math.round(grain*35);bytes[k+1]=158+Math.round(grain*44);bytes[k+2]=192+Math.round(grain*32);bytes[k+3]=Math.round(a*224);
    }
    ctx.putImageData(pixels,0,0);const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    const mat=new T.MeshStandardMaterial({color:0xffffff,map,roughness:.93,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-3});atmosphere.applyMaterial(mat);
    const parts=[],up=new T.Vector3(),side=new T.Vector3(),dir=new T.Vector3(),m=new T.Matrix4(),sc=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3();
    function point(lip,out,across,along){
      const c=Math.cos(lip.heading),s=Math.sin(lip.heading),x=lip.x+s*along+c*across,z=lip.z-c*along+s*across;
      return out.set(x,terrain.getHeight(x,z)+relief(x,z)+.012,z);
    }
    function stroke(lip,x0,d0,x1,d1,width){
      const steps=Math.ceil(Math.hypot(x1-x0,d1-d0)/.60);point(lip,a,x0,d0);
      for(let i=1;i<=steps;i++){
        const t=i/steps;point(lip,b,x0+(x1-x0)*t,d0+(d1-d0)*t);
        dir.subVectors(b,a);const len=dir.length();dir.normalize();
        const x=(a.x+b.x)*.5,z=(a.z+b.z)*.5;
        terrain.getNormal(x,z,up);dir.addScaledVector(up,-dir.dot(up)).normalize();side.crossVectors(up,dir).normalize();
        m.makeBasis(side,up,dir).scale(sc.set(width,1,len+.025));m.setPosition(x,terrain.getHeight(x,z)+relief(x,z)+.012,z);
        parts.push(m.clone());a.copy(b);
      }
    }
    for(const lip of terrain.lips)for(const sign of [-1,1]){
      const margin=sign*(lip.halfWidth-2.45);
      for(let i=0;i<4;i++){const start=(-38+i*6.1)*lip.length;stroke(lip,margin,start,margin,start+2.8,.47)}
      stroke(lip,margin,-11*lip.length,margin,1.3*lip.length,.50);
      stroke(lip,margin,1.3*lip.length,margin-sign*Math.min(6,lip.halfWidth*.36),1.3*lip.length,.54);
      // The receiving slope is marked down its edges and remains clear through the middle.
      for(let i=0;i<3;i++){const d=(28+9*i)*lip.length;stroke(lip,margin+sign*2,d,margin+sign*2,d+3.2,.40)}
    }
    const g=new T.PlaneGeometry(1,1);g.rotateX(-Math.PI/2);
    const mesh=new T.InstancedMesh(g,mat,parts.length);mesh.name='Blue-dyed lip and landing edges';mesh.receiveShadow=true;mesh.renderOrder=2;parts.forEach((part,i)=>mesh.setMatrixAt(i,part));scene.add(mesh);
    return parts.length;
  }
  function create(T,terrain,scene,atmosphere,relief=()=>0){
    const stand=treeStand(T,terrain,scene,atmosphere),gondolas=lift(T,terrain,scene,atmosphere,relief),paint=parkDye(T,terrain,scene,atmosphere,relief);
    const stats=stand.stats;stats.cabins=gondolas.count;stats.towers=gondolas.towerCount;stats.paintStamps=paint;
    return {stats,cableway:gondolas.line,passengerCamera:gondolas.cameraPose,trees:stand.update,advanceCabins:gondolas.update,
      update(state,dt){stand.update(state.position);gondolas.update(dt)}};
  }
  globalThis.ValleyEcology={create,placements};
})();
