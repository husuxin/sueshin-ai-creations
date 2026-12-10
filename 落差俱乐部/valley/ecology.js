/* Subalpine stands, circulating gondolas and snow dye all share the playable height field. */
(() => {
  'use strict';
  const tau=2*Math.PI, snowline=476, slopeLimit=Math.cos(Math.PI/6);
  const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
  function randomSequence(seed){
    return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  }
  const placementCache=new WeakMap();
  function placements(terrain){
    if(placementCache.has(terrain))return placementCache.get(terrain);
    const rand=randomSequence(814724), list=[],buckets=new Map(),normal={};
    const data=terrain.getMeshData(),row=data.segments+1;
    const key=(a,b)=>a+','+b;
    function plant(x,z,strength){
      if(x<=-970||x>=970||z<=-970||z>=950)return;
      const y=terrain.getHeight(x,z);
      const localLine=snowline-14*(.5+.5*Math.sin(x*.011+z*.003));
      if(y>=localLine||rand()>clamp((localLine-y)/27,0,1))return;
      const surface=terrain.getSurfaceType(x,z);
      if(terrain.getNormal(x,z,normal).y<=slopeLimit||terrain.park.clearTrees(x,z))return;
      if(surface!=='powder'&&!(surface==='dirt'&&z< -170))return;
      const gx=Math.round((x-terrain.min)/data.spacing),gz=Math.round((z-terrain.min)/data.spacing);
      if(data.grooming[gz*row+gx]>.22||Math.abs(x-lineX(z))<7.2)return;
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
    placementCache.set(terrain,list);
    return list;
  }
  function boughGeometry(T,type){
    const rand=randomSequence(491+type*473),p=[],uv=[],index=[],normals=[];
    const levels=[11,11,13,10][type],width=[.206,.228,.180,.247][type],tilt=(rand()-.5)*.047;
    function band(angle,r,stem,spread,hang,tile,twist){
      const c=Math.cos(angle),s=Math.sin(angle),first=p.length/3;
      for(let k=0;k<4;k++){
        const u=[0,.34,.72,1][k],ww=spread*[.30,.96,.86,.58][k],yy=stem+[.014,.005,-.37*hang,-hang][k],out=r*u;
        for(let side=-1;side<=1;side+=2){
          const w=ww*side;
          p.push(tilt*stem+c*out-s*w,yy+w*twist,s*out+c*w);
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
        const down=(.055+.082*(1-u))*(.68+rand()*.68);
        const stemY=stem+(rand()-.5)*.041;
        band(a,radius,stemY,radius*(.38+rand()*.12),down,(l+j+type)%4,(rand()-.5)*.38);
        // Suspended secondary fans fill the inside of a spruce and leave open space at the tips.
        if(u<.95&&rand()>.16)band(a+.19,radius*(.63+.12*rand()),stemY+.024,radius*.52,down*1.46,(l+j+2)%4,(rand()-.5)*.69);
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
      shader.vertexShader='varying float branchSnow;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        vec2 treeCell=instanceMatrix[3].xz*.019;branchSnow=(.48+.47*sin(treeCell.x*3.83+treeCell.y*4.14))*smoothstep(-360.,-90.,instanceMatrix[3].z);`);
      if(impostor)shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal*=faceDirection;');
      shader.fragmentShader='varying float branchSnow;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
        float frost=smoothstep(.13,.64,dot(diffuseColor.rgb,vec3(.21,.72,.07)));
        diffuseColor.rgb*=mix(vec3(.69,.85,.75),vec3(1.),frost);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.095,.18,.12),frost*(1.-branchSnow)*.82);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.83,.89,.91),frost*branchSnow*.38);`);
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
      m.boundingSphere=new T.Sphere(new T.Vector3(0,250,0),1550);scene.add(m);return m;
    }
    const trunk=group(trunkGeo,bark,list.length,'Near conifer trunks');
    const close=names.map((name,i)=>group(boughGeometry(T,i),matNear,counts[i],name+' branches'));
    const distant=names.map((name,i)=>group(silhouette(T,i),matFar,counts[i],name+' crowns'));
    const matrix=new Float32Array(list.length*16);
    for(let i=0;i<list.length;i++){
      const tree=list[i];dummy.position.set(tree.x,tree.y-.095,tree.z);
      dummy.rotation.set(0,tree.yaw,0);dummy.scale.set(tree.w,tree.h,tree.w);dummy.updateMatrix();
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
  const lineX=z=>-67+(z-480)*.071;
  function lift(T,terrain,scene,atmosphere){
    const towerZ=[909,779,652,514,382,243,107,-43,-190,-327,-471,-615,-760,-888];
    const along=new T.Vector3(-.071,0,-1).normalize(),right=new T.Vector3(-along.z,0,along.x),yUp=new T.Vector3(0,1,0);
    const trackHalf=2.37,sag=3.5;
    const towers=towerZ.map((z,i)=>{const x=lineX(z),base=terrain.getHeight(x,z);return {x,z,base,y:base+16.1+1.7*Math.sin(i*2.04)}});
    // Reserve headroom under both seats and hangers even over a convex shoulder.
    for(let i=1;i<towers.length;i++){
      const a=towers[i-1],b=towers[i];let extra=0;
      for(let j=1;j<16;j++){
        const t=j/16,xx=a.x+(b.x-a.x)*t,zz=a.z+(b.z-a.z)*t;
        const wire=a.y+(b.y-a.y)*t-4*sag*t*(1-t);
        extra=Math.max(extra,terrain.getHeight(xx,zz)+9.4-wire);
      }
      a.y+=extra;b.y+=extra;
    }
    const geometry={beam:new T.BoxGeometry(1,1,1),tube:new T.CylinderGeometry(1,1,1,7,1),taper:new T.CylinderGeometry(.71,1,1,8,1)};
    const material=new T.MeshStandardMaterial({color:0xffffff,roughness:.70,metalness:.28});atmosphere.applyMaterial(material);
    const bucket={beam:[],tube:[],taper:[]},direction=new T.Vector3(),center=new T.Vector3(),dummy=new T.Object3D();
    function rod(shape,a,b,r,color){
      direction.subVectors(b,a);const len=direction.length();dummy.position.copy(a).lerp(b,.5);dummy.quaternion.setFromUnitVectors(yUp,direction.normalize());dummy.scale.set(r,len,r);dummy.updateMatrix();
      bucket[shape].push([dummy.matrix.clone(),color]);
    }
    function box(pos,sizes,color,yaw=0){
      dummy.position.copy(pos);dummy.rotation.set(0,yaw,0);dummy.scale.fromArray(sizes);dummy.updateMatrix();bucket.beam.push([dummy.matrix.clone(),color]);
    }
    const loc=(x,y,z)=>new T.Vector3(x,y,z);
    const yaw=Math.atan2(-along.x,-along.z);
    for(let i=0;i<towers.length;i++){
      const t=towers[i],foot=loc(t.x,t.base-.19,t.z),head=loc(t.x,t.y-.36,t.z);
      box(loc(t.x,t.base+.10,t.z),[1.8,.55,1.85],'#82857c',yaw);
      rod('taper',foot,head,.48,'#738286');
      const left=head.clone().addScaledVector(right,-trackHalf-0.35),rt=head.clone().addScaledVector(right,trackHalf+0.35);
      rod('beam',left,rt,.40,'#64757a');
      for(const sign of [-1,1]){
        const bracket=head.clone().addScaledVector(right,sign*trackHalf);
        rod('tube',head.clone().addScaledVector(yUp,-2.4),bracket,.14,'#596c70');
        const beam=bracket.clone().addScaledVector(along,-1.52),far=bracket.clone().addScaledVector(along,1.52);
        rod('beam',beam,far,.29,'#48565a');
        for(const u of [-1.22,-.42,.42,1.22]){
          const wheel=bracket.clone().addScaledVector(along,u).addScaledVector(yUp,.10);
          rod('tube',wheel.clone().addScaledVector(right,-.17),wheel.clone().addScaledVector(right,.17),.25,'#3a4444');
        }
      }
      if(i===0||i===towers.length-1){
        box(head.clone().addScaledVector(yUp,.94),[7.6,.63,8.2],'#575f61',yaw);
        box(head.clone().addScaledVector(yUp,.50),[7,.38,7.7],'#a6b2af',yaw);
      }
    }
    function cableAt(i,t,side,out){
      const a=towers[i],b=towers[i+1];return out.set(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t-4*sag*t*(1-t),a.z+(b.z-a.z)*t).addScaledVector(right,side*trackHalf);
    }
    const spanLengths=[],cumulative=[0],ca=new T.Vector3(),cb=new T.Vector3();
    for(let i=0;i<towers.length-1;i++){
      const a=towers[i],b=towers[i+1],length=Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);spanLengths.push(length);cumulative.push(cumulative[i]+length);
      for(const side of [-1,1]){
        cableAt(i,0,side,ca);
        for(let j=1;j<=12;j++){cableAt(i,j/12,side,cb);rod('tube',ca,cb,.061,'#323e42');ca.copy(cb)}
      }
    }
    const runLength=cumulative[cumulative.length-1],turnLength=trackHalf*Math.PI,loop=2*(runLength+turnLength);
    for(const [i,endSign] of [[0,-1],[towers.length-1,1]]){
      const t=towers[i];ca.set(t.x,t.y,t.z).addScaledVector(right,trackHalf);
      for(let j=1;j<=12;j++){
        const a=Math.PI*j/12;cb.set(t.x,t.y,t.z).addScaledVector(right,trackHalf*Math.cos(a)).addScaledVector(along,endSign*trackHalf*Math.sin(a));
        rod('tube',ca,cb,.061,'#323e42');ca.copy(cb);
      }
    }
    for(const type of Object.keys(bucket)){
      const entries=bucket[type],m=new T.InstancedMesh(geometry[type],material,entries.length);
      m.name='Lift '+type;m.castShadow=m.receiveShadow=true;
      for(let i=0;i<entries.length;i++){m.setMatrixAt(i,entries[i][0]);m.setColorAt(i,new T.Color(entries[i][1]))}
      scene.add(m);
    }
    const cabinGeometry=buildCabin(T);
    const cabinMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.46,metalness:.23});atmosphere.applyMaterial(cabinMat);
    const count=Math.floor(loop/94),cabins=new T.InstancedMesh(cabinGeometry,cabinMat,count);
    cabins.name='Circulating enclosed gondolas';cabins.instanceMatrix.setUsage(T.DynamicDrawUsage);cabins.castShadow=cabins.receiveShadow=true;
    cabins.boundingSphere=new T.Sphere(new T.Vector3(-90,260,0),1120);scene.add(cabins);
    function place(distance,out){
      const u=distance%loop;
      if(u<runLength||u>runLength+turnLength&&u<2*runLength+turnLength){
        const returning=u>=runLength,side=returning?-1:1,d=returning?2*runLength+turnLength-u:u;
        let idx=0;while(idx<spanLengths.length-1&&cumulative[idx+1]<d)idx++;
        cableAt(idx,(d-cumulative[idx])/spanLengths[idx],side,out);return yaw+(returning?Math.PI:0);
      }
      const bottom=u<=runLength+turnLength,start=bottom?runLength:2*runLength+turnLength,a=(u-start)/trackHalf;
      const tower=bottom?towers[towers.length-1]:towers[0],sign=bottom?1:-1;
      out.set(tower.x,tower.y,tower.z).addScaledVector(right,sign*trackHalf*Math.cos(a)).addScaledVector(along,sign*trackHalf*Math.sin(a));
      return yaw+a+(bottom?0:Math.PI);
    }
    let travel=0;
    function update(dt){
      travel=(travel+dt*4.15)%loop;
      dummy.scale.setScalar(1);
      for(let i=0;i<count;i++){
        const phase=i*loop/count+travel+44;
        const heading=place(phase,center);
        dummy.position.copy(center);dummy.rotation.set(.004*Math.sin(phase*.08),heading,.014*Math.sin(i*3.4+travel*.22),'YXZ');dummy.updateMatrix();cabins.setMatrixAt(i,dummy.matrix);
      }
      cabins.instanceMatrix.needsUpdate=true;
    }
    return {update,count,towerCount:towers.length};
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
    const stand=treeStand(T,terrain,scene,atmosphere),gondolas=lift(T,terrain,scene,atmosphere),paint=parkDye(T,terrain,scene,atmosphere,relief);
    const stats=stand.stats;stats.cabins=gondolas.count;stats.towers=gondolas.towerCount;stats.paintStamps=paint;
    return {stats,update(state,dt){stand.update(state.position);gondolas.update(dt)}};
  }
  globalThis.ValleyEcology={create,placements};
})();
