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
  // Three different glTF trunk and branch hierarchies. A juvenile variant
  // keeps some of the lower whorls which a closed-canopy fir normally sheds.
  function firGeometry(T,type,detail){
    const tree=ValleyForestAtlas.species[[0,1,2,0,0][type]],seedling=type===4;
    const [base,tri]=tree.stem[detail],hero=detail===0;
    const p=[],normal=[],uv=[],index=[],surface=[];
    const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
    const vert=(xyz,n,x,y,tissue,tip)=>{
      p.push(xyz.x,xyz.y,xyz.z);normal.push(n.x,n.y,n.z);
      uv.push(x,y);surface.push(tissue,tip);
    };
    const pos=(src,i)=>V(src[i]/30000,src[i+1]/30000,src[i+2]/30000);
    const stem=[],nx=[];
    for(let i=0;!seedling&&i<base.length;i+=3){
      const v=pos(base,i);
      // Extend the root skirt below sloped ground so no edge is exposed.
      if(v.y<.008)v.y-=.024*(1-v.y/.008);
      stem.push(v);nx.push(V());
    }
    const ab=V(),ac=V();
    for(let i=0;!seedling&&i<tri.length;i+=3){
      const a=tri[i],b=tri[i+1],c=tri[i+2];
      ab.subVectors(stem[b],stem[a]).cross(ac.subVectors(stem[c],stem[a]));
      nx[a].add(ab);nx[b].add(ab);nx[c].add(ab);
    }
    // World-height bark repeats are resolved in the fragment shader. Split
    // the cylindrical seam once instead of interpolating across the grain.
    const u=stem.map((v,i)=>{
      if(nx[i].lengthSq()<1e-21)nx[i].set(v.x,.003,v.z);
      nx[i].normalize();
      return .5+Math.atan2(v.z,v.x)/tau;
    });
    const ids=new Map();
    for(let i=0;!seedling&&i<tri.length;i+=3){
      const corners=[tri[i],tri[i+1],tri[i+2]];
      const seam=Math.max(...corners.map(k=>u[k]))-Math.min(...corners.map(k=>u[k]))>.5;
      for(const k of corners){
        const wrap=seam&&u[k]<.5,id=k+(wrap?stem.length:0);
        if(!ids.has(id)){
          ids.set(id,p.length/3);
          vert(stem[k],nx[k],u[k]+Number(wrap),stem[k].y*5.3,0,0);
        }
        index.push(ids.get(id));
      }
    }
    function wood(a,b,r1,r2){
      const axis=b.clone().sub(a).normalize(),ref=Math.abs(axis.y)>.98?V(1,0,0):V(0,1,0);
      const s=axis.clone().cross(ref).normalize(),t=s.clone().cross(axis);
      const first=p.length/3;
      for(let j=0;j<=3;j++){
        const n=s.clone().multiplyScalar(Math.cos(j*tau/3)).addScaledVector(t,Math.sin(j*tau/3));
        vert(a.clone().addScaledVector(n,r1),n,j*.08,0,0,0);
        vert(b.clone().addScaledVector(n,r2),n,j*.08,.65,0,0);
        if(j){const q=first+2*j;index.push(q-2,q-1,q,q,q-1,q+1)}
      }
    }
    // Each tuft carries the orthographic projection of an actual twig cluster.
    // Bend the rachis and roll the two edges to avoid broad, flat leaf cards.
    function tuft(a,b,reach,roll,side,up,tile,fold,random){
      const first=p.length/3,tx=tile%2,ty=1-Math.floor(tile/2);
      const along=b.clone().sub(a).normalize();
      const across=side.clone().multiplyScalar(Math.cos(roll)).addScaledVector(up,Math.sin(roll));
      const outer=V(b.x,.075,b.z).normalize();
      const bow=random()*.28-.14,offset=[.54,.47,.64][tile];
      const cols=fold?3:2,rows=fold?3:2;
      for(let j=0;j<rows;j++)for(let k=0;k<cols;k++){
        const v=j/(rows-1),h=k/(cols-1),d=(h-.5+(v-1)*(offset-.5))*2;
        const xyz=a.clone().lerp(b,v).addScaledVector(across,d*reach);
        xyz.y+=reach*(bow*v*(1-v)*4-.22*Math.abs(d));
        const n=outer.clone().addScaledVector(across,d*.52).addScaledVector(along,.24*v);
        n.y+=.21+.21*v+.16*(1-Math.abs(d));
        vert(xyz,n.normalize(),(tx+.008+h*.984)*.5,(ty+.008+v*.984)*.5,1,v);
        if(k&&j){
          const e=first+j*cols+k;
          index.push(e-cols-1,e-cols,e,e-cols-1,e,e-1);
        }
      }
    }
    // The source also includes detached broken tips. Anchor each parent
    // segment to its trunk cross-section and omit the isolated fragments.
    function anchor(v){
      const f=clamp(v.y*40,0,39.99),j=Math.floor(f)*2;
      const a=tree.axis,r=f-Math.floor(f);
      return V((a[j]*(1-r)+a[j+2]*r)/30000,v.y,(a[j+1]*(1-r)+a[j+3]*r)/30000);
    }
    function arm(a,b,c,i){
      if(!seedling)a=anchor(a);
      const random=randomSequence(19753+type*3201+i*19417);
      const n=c.clone().sub(a),len=n.length();
      if(len<.002)return;
      if(seedling)wood(a,c,.0075,.001);
      else if(hero&&a.y<.87){
        const rr=Math.min(.0024,.00042+len*.013);
        wood(a,b,rr,rr*.64);wood(b,c,rr*.64,.00038);
      }
      const axis=n.normalize(),side=axis.clone().cross(V(0,1,0)).normalize(),up=side.clone().cross(axis).normalize();
      const width=(.34+random()*.095)*len;
      const tip=c.clone().addScaledVector(axis,Math.min(.04,len*.22));
      const tilt=(random()-.5)*.72;
      const root=a.clone().lerp(b,-.06);
      // Independent underside and crown fans with twig clusters at the outer whorl.
      tuft(root,tip,width,tilt,side,up,i%2,hero,random);
      const under=b.clone().lerp(tip,.91);
      under.y-=width*(.32+.63*random());
      tuft(a.clone().lerp(b,.19),under,width*.76,tilt+(i%2?1.16:-1.18),side,up,(i+1)%2,hero,random);
      for(const sign of [-1,1]){
        const end=b.clone().lerp(tip,.60+.26*random()).addScaledVector(side,sign*width*(.91+random()*.5));
        end.y+=width*(random()*.87-.71);
        const start=a.clone().lerp(b,.66);
        tuft(start,end,width*.69,tilt+sign*.64,side,up,(i+Number(sign>0))%2,false,random);
        if(hero&&len>.03){
          const tip2=end.clone().lerp(tip,.34).addScaledVector(side,sign*width*.56);
          tip2.y+=width*(random()-.44);
          tuft(b,tip2,width*.51,tilt-sign*.83,side,up,2,false,random);
          const inner=b.clone().addScaledVector(side,sign*width*.77);
          inner.y-=width*(.32+.56*random());
          tuft(root,inner,width*.56,tilt-sign*.89,side,up,2,false,random);
        }
      }
    }
    const arms=seedling?ValleyForestAtlas.sapling:tree.arms;
    for(let i=0;i<arms.length;i+=9){
      const a=pos(arms,i),b=pos(arms,i+3),c=pos(arms,i+6),j=i/9;
      if(seedling&&j===0){a.y=-.09;wood(a,b,.016,.010);wood(b,c,.010,.002);continue}
      if(j>=tree.count){
        const root=anchor(a);
        if(hero&&root.distanceTo(a)<.011&&root.distanceTo(c)>.014&&j%2===0){
          const joint=root.clone().lerp(c,.54);
          joint.lerp(b,.46);joint.y-=.0019+.0013*Math.sin(j);
          wood(root,joint,.00127,.00073);
          wood(joint,c,.00074,.00023);
          if(j%4===0){
            const spur=joint.clone().lerp(c,.59);
            spur.x+=.006*Math.sin(j);spur.z+=.006*Math.cos(j);spur.y+=.003;
            wood(joint,spur,.00056,.00014);
          }
        }
        continue;
      }
      arm(a,b,c,j);
      if(type===3&&a.y>.39&&a.y<.67&&j%2===0){
        const offset=V(.002,-.213,.002);
        arm(a.add(offset),b.add(offset),c.add(offset),j+311);
      }
    }
    // Include the leader and its short terminal sprays above the last branch.
    const stemTop=seedling?pos(arms,6):stem.reduce((a,b)=>a.y>b.y?a:b).clone();
    if(hero)wood(stemTop,V(stemTop.x,.99,stemTop.z),.002,.00042);
    for(let j=0;j<9;j++){
      const a=stemTop.clone();a.y-=seedling?.36-j*.048:.033-j*.009;
      const w=(9-j)*(seedling?.019:.0044),theta=2.39*j;
      const end=V(a.x+w*Math.sin(theta),Math.min(.999,a.y+(seedling?.19:.065)),a.z+w*Math.cos(theta));
      tuft(a,end,seedling?.091:.021,j*.85,V(1,0,0),V(0,0,1),2,false,()=>.5);
    }
    const geometry=new T.BufferGeometry();
    for(const [name,src,size] of [['position',p,3],['normal',normal,3],['uv',uv,2],['sprig',surface,2]]){
      geometry.setAttribute(name,new T.Float32BufferAttribute(src,size));
    }
    geometry.setIndex(index);return geometry;
  }
  function silhouette(T,type){
    // Tapered orthogonal projections baked from the same posed tree.
    const positions=[],uv=[],normals=[],indices=[],tx=type%2,ty=1-Math.floor(type/2);
    const bands=[[0,.39],[.19,.84],[.36,1],[.68,.98],[.88,.62],[1,.31]];
    for(let j=0;j<2;j++){
      const a=[.12,-2.35,-.36,1.2][type]+j*Math.PI/2,c=Math.cos(a),s=Math.sin(a),start=positions.length/3;
      for(const [y,w] of bands)for(const side of [-1,1]){
        const xx=.28345*side*w;
        positions.push(xx*c,y,-xx*s);normals.push(.61*side*c,.79,-.61*side*s);
        uv.push((tx+.5+.494*side*w)*.5,(ty+.011+.978*y)*.5);
      }
      for(let i=0;i<bands.length-1;i++){const k=start+2*i;indices.push(k,k+1,k+3,k,k+3,k+2)}
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);return geo;
  }
  function firMaterial(T,detail,eye,atmosphere){
    const distant=detail===2,map=ValleyForestAtlas.texture(T,distant?'crowns':'spruce');
    const material=new T.MeshStandardMaterial({map,side:T.DoubleSide,roughness:.91,metalness:0,alphaTest:distant?.34:.39});
    const depth=new T.MeshDepthMaterial({map,side:T.DoubleSide,alphaTest:material.alphaTest,depthPacking:T.RGBADepthPacking});
    if(detail===0){
      material.normalMap=ValleyForestAtlas.texture(T,'bark');
      material.normalMap.wrapS=material.normalMap.wrapT=T.RepeatWrapping;
      material.normalScale.set(.81,.81);
    }
    // Complementary screen coverage for each pair, including shadow maps.
    // Choosing by root, not by vertex, keeps a tree in a single transition.
    const fade=[
      'coverage=vec2(0.,1.-fade.x);',
      'coverage=h<3.?vec2(0.,1.-smoothstep(51.,72.,distance(root.xz,forestCenter))):vec2(1.-fade.x,1.-fade.y);',
      'coverage=vec2(1.-fade.y,1.);'
    ][detail];
    function prepare(shader,shadow){
      shader.uniforms.forestCenter=eye;
      const varyings='varying vec2 coverage, wood; varying vec4 forestLight;\n';
      shader.vertexShader=varyings+'uniform vec2 forestCenter;\n'+(distant?'':'attribute vec2 sprig;\n')+
        shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
          vec3 root=instanceMatrix[3].xyz;
          float h=length(instanceMatrix[1].xyz);
          vec2 start=vec2(16.,65.)+h*vec2(.58,1.96);
          vec2 fade=smoothstep(start,start+vec2(9.,20.),vec2(distance(root.xz,forestCenter)));
          ${fade}
          wood=${distant?'vec2(1.,.67)':'sprig'};
          float hue=fract(dot(root.xz,vec2(3.77,1.92)));
          float retained=(.57+.39*sin(dot(root.xz,vec2(.073,.078))))*smoothstep(-334.,-82.,root.z);
          forestLight=vec4(hue,retained,position.y,clamp(length(position.xz)*4.8,0.,1.));`);
      shader.fragmentShader=varyings+shader.fragmentShader.replace('#include <map_fragment>',`
        if(coverage.x>0.||coverage.y<1.){
          float gate=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
          if(gate<coverage.x||gate>=coverage.y)discard;
        }
        ${distant?'#include <map_fragment>':`vec2 atlas=mix(vec2(.507,.006)+fract(vMapUv)*.486,vMapUv,wood.x);
        diffuseColor*=texture2D(map,atlas);`}`);
      if(shadow)return;
      shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>',`#include <alphatest_fragment>
        // Undo dark fringes from the cut-out WebP's transparent mip texels.
        diffuseColor.rgb/=max(.53,diffuseColor.a);
        float crown=smoothstep(.2,1.,forestLight.z);
        float tip=wood.y;
        float green=${distant?'smoothstep(.94,1.035,diffuseColor.g/max(.0001,diffuseColor.r))':'wood.x'};
        vec3 needles=diffuseColor.rgb*mix(vec3(.23,.46,.61),vec3(.56,.71,.56),forestLight.x);
        needles*=mix(.66,1.06,crown)*(.59+.43*tip+.27*forestLight.w);
        float ice=smoothstep(.042,.235,diffuseColor.g)*forestLight.y;
        needles=mix(needles,vec3(.66,.73,.79),ice*(.17+.68*tip));
        // Match the loss of mutual occlusion after switching to a baked crown.
        ${distant?'needles*=mix(vec3(.41,.46,.54),vec3(.70,.74,.77),crown);':''}
        diffuseColor.rgb=mix(diffuseColor.rgb*1.39,needles,green);`)
        .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
          // Scattering across thin needles in the backlit part of a crown.
          float through=max(0.,dot(normalize(atmoWorldShade.xyz-cameraPosition),skySunRay));
          float scatter=through*through*atmoWorldShade.w*(.25+.75*tip);
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*skyRim*
            (green*(.085+.34*scatter)*vec3(1.24,1.,.61)+.037);`)
        .replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal*=faceDirection;');
      if(detail===0)shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',
        'if(wood.x<.5){\n#include <normal_fragment_maps>\n}');
    }
    material.onBeforeCompile=shader=>prepare(shader,false);depth.onBeforeCompile=shader=>prepare(shader,true);
    material.customProgramCacheKey=()=>'valley-fir-'+detail;
    depth.customProgramCacheKey=()=>'valley-fir-shadow-'+detail;
    atmosphere.applyMaterial(material);return {material,depth};
  }
  function treeStand(T,terrain,scene,atmosphere){
    const list=placements(terrain),dummy=new T.Object3D(),eye={value:new T.Vector2()};
    const names=['Tall fir','Mountain fir','Wind-shaped fir','Young fir'];
    const counts=[0,0,0,0];for(const tree of list)counts[tree.type]++;
    const layers=[0,1,2].map(level=>{
      const {material,depth}=firMaterial(T,level,eye,atmosphere);
      return names.map((name,i)=>{
        const geometry=level===2?silhouette(T,i):firGeometry(T,i,level);
        const m=new T.InstancedMesh(geometry,material,Math.max(1,counts[i]));
        m.instanceMatrix.setUsage(T.DynamicDrawUsage);
        m.name=name+' LOD'+level;m.count=0;m.receiveShadow=m.castShadow=true;m.customDepthMaterial=depth;
        m.boundingSphere=new T.Sphere(new T.Vector3(0,350,890),2470);
        scene.add(m);return m;
      });
    });
    const matrix=new Float32Array(list.length*16);
    for(let i=0;i<list.length;i++){
      const tree=list[i];dummy.position.set(tree.x,tree.y-.11,tree.z);
      dummy.rotation.set(.024*Math.sin(tree.x*.076),tree.yaw,.021*Math.cos(tree.z*.076),'YXZ');
      dummy.scale.set(tree.w,tree.h,tree.w);dummy.updateMatrix();
      matrix.set(dummy.matrix.elements,i*16);
    }
    // Sparse regeneration underneath mature stands. Offsets stay inside
    // each existing tree's crown footprint. No change to contacts.
    const seed=randomSequence(7771),pines=[];
    for(const o of list){
      if(o.z> -155||o.ny<.91||seed()>.54)continue;
      const count=seed()>.52?2:1;
      for(let i=0;i<count;i++){
        const angle=seed()*tau,r=o.w*(.078+.085*seed());
        const x=o.x+Math.sin(angle)*r,z=o.z+Math.cos(angle)*r;
        if(terrain.getSurfaceType(x,z)!=='dirt'||terrain.getNormal(x,z,{}).y<=slopeLimit)continue;
        const h=.55+seed()*1.25;
        dummy.position.set(x,terrain.getHeight(x,z)-.028,z);
        dummy.rotation.set(.05*seed(),seed()*tau,-.04*seed(),'YXZ');dummy.scale.set(h,h,h);dummy.updateMatrix();
        pines.push({x,z,m:dummy.matrix.clone()});
      }
    }
    const mid=layers[1][0],saplings=new T.InstancedMesh(firGeometry(T,4,1),mid.material,Math.max(1,pines.length));
    saplings.instanceMatrix.setUsage(T.DynamicDrawUsage);
    saplings.castShadow=saplings.receiveShadow=true;saplings.customDepthMaterial=mid.customDepthMaterial;
    saplings.name='Understorey / pine saplings';saplings.boundingSphere=mid.boundingSphere;saplings.count=0;
    scene.add(saplings);
    const batch=[...layers.flat(),saplings];
    const stats={trees:list.length,snowline,nearTrees:0,farTrees:0,heroTrees:0,
      highest:Math.max(...list.map(t=>t.y)),maxSlope:Math.acos(Math.min(...list.map(t=>t.ny)))*180/Math.PI};
    let lastX=Infinity,lastZ=Infinity;
    function write(m,index){
      const arr=m.instanceMatrix.array,offset=m.count++*16;
      for(let k=0;k<16;k++)arr[offset+k]=matrix[index+k];
    }
    function update(p){
      eye.value.set(p.x,p.z);
      // A four-metre guard band keeps dithered trees resident while moving.
      if((p.x-lastX)**2+(p.z-lastZ)**2<16)return;lastX=p.x;lastZ=p.z;
      for(const m of batch)m.count=0;
      for(let i=0;i<list.length;i++){
        const o=list[i],d2=(o.x-p.x)**2+(o.z-p.z)**2;
        if(d2>1350**2)continue;
        const h=16+o.h*.58,f=65+o.h*1.96;
        if(d2<(h+13.1)**2)write(layers[0][o.type],i*16);
        if(d2>(h-4.1)**2&&d2<(f+24.1)**2)write(layers[1][o.type],i*16);
        if(d2>(f-4.1)**2)write(layers[2][o.type],i*16);
      }
      for(const q of pines)if((p.x-q.x)**2+(p.z-q.z)**2<77**2)saplings.setMatrixAt(saplings.count++,q.m);
      stats.saplings=saplings.count;
      for(const m of batch){
        m.visible=m.count>0;
        if(m.visible){
          m.instanceMatrix.clearUpdateRanges();
          m.instanceMatrix.addUpdateRange(0,m.count*16);
          m.instanceMatrix.needsUpdate=true;
        }
      }
      stats.heroTrees=layers[0].reduce((n,m)=>n+m.count,0);
      stats.nearTrees=layers[1].reduce((n,m)=>n+m.count,0);
      stats.farTrees=layers[2].reduce((n,m)=>n+m.count,0);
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
  globalThis.ValleyEcology={create,placements,treeStand};
})();
