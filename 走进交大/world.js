// Common drawing tools for the two campus scale models.
window.createCampusTools = function(T, scene) {
  const materials=new Map(), bricks=new Map(), cylinders=new Map();
  const cube=new T.BoxGeometry(), orb=new T.SphereGeometry(1,18,12);
  const horizontal=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  function random(seed){
    let value=seed>>>0;
    return ()=>((value=(1664525*value+1013904223)>>>0)/4294967296);
  }
  function material(color){
    if(color?.isMaterial)return color;
    const id=new T.Color(color??0xffffff).getHex();
    if(!materials.has(id))materials.set(id,new T.MeshStandardMaterial({color:id,roughness:.84}));
    return materials.get(id);
  }
  function group(parent,x=0,y=0,z=0){
    const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g;
  }
  function mesh(parent,geometry,color,x=0,y=0,z=0){
    const m=new T.Mesh(geometry,material(color));m.position.set(x,y,z);
    m.castShadow=m.receiveShadow=true;parent.add(m);return m;
  }
  function box(p,c,x,y,z,w,h,d){
    const o=mesh(p,cube,c,x,y,z);o.scale.set(w,h,d);return o;
  }
  function sphere(p,c,x,y,z,rx,ry=rx,rz=rx){
    const o=mesh(p,orb,c,x,y,z);o.scale.set(rx,ry,rz);return o;
  }
  function cyl(p,c,x,y,z,rt,rb,h,n=24){
    const radius=Math.max(rt,rb,.0001),k=[rt/radius,rb/radius,n].join('/');
    if(!cylinders.has(k))cylinders.set(k,new T.CylinderGeometry(rt/radius,rb/radius,1,n));
    const o=mesh(p,cylinders.get(k),c,x,y,z);o.scale.set(radius,h,radius);return o;
  }
  function texture(w,h,draw){
    const can=document.createElement('canvas');can.width=w;can.height=h;draw(can.getContext('2d'),w,h);
    const t=new T.CanvasTexture(can);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
    return t;
  }
  const sharedImages=new Map(), surfaceLoader=new T.TextureLoader();
  function textureLayer(name,channel,rx,ry){
    const key=name+'/'+channel;
    if(!sharedImages.has(key)){
      const src=surfaceLoader.load(window.campusSurfaceMaps[name][channel],()=>{
        dispatchEvent(new Event('surface-loaded'));
      });
      src.wrapS=src.wrapT=T.RepeatWrapping;
      src.anisotropy=8;
      if(channel==='map')src.colorSpace=T.SRGBColorSpace;
      sharedImages.set(key,src);
    }
    const tex=sharedImages.get(key).clone();tex.repeat.set(rx,ry);tex.needsUpdate=true;
    return tex;
  }
  function finish(name,color,rx=1,ry=1,strength=.5){
    const key=[name,color,rx,ry,strength].join('/');
    if(!bricks.has(key)){
      const packed=textureLayer(name,'orm',rx,ry);
      bricks.set(key,new T.MeshStandardMaterial({
        color:new T.Color(color).multiplyScalar(1.22),
        map:textureLayer(name,'map',rx,ry),normalMap:textureLayer(name,'normal',rx,ry),
        normalScale:new T.Vector2(strength,strength),roughness:1,metalness:1,
        metalnessMap:packed,roughnessMap:packed,envMapIntensity:.38
      }));
    }
    return bricks.get(key);
  }
  function brick(color,mortar,rx=1,ry=1){
    return finish('facebrick',color,rx,ry,.66);
  }
  // Project aggregate in metres so the road surface keeps its scale on a 550 m
  // boulevard, a short bridge ramp, and the paving beside the old gate.
  const asphaltByTint=new Map();
  function asphaltSurface(color){
    const tint=new T.Color(color).getHex();
    if(asphaltByTint.has(tint))return asphaltByTint.get(tint);
    const mat=new T.MeshStandardMaterial({color:tint,roughness:.92,envMapIntensity:.22});
    mat.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 vPavingWorld;\n'+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
        vec4 p=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          p=instanceMatrix*p;
        #endif
        vPavingWorld=(modelMatrix*p).xyz;`);
      shader.fragmentShader=`varying vec3 vPavingWorld;
        float roadHash(vec2 p){vec3 v=fract(vec3(p.xyx)*.1031);v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}
        float roadNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(roadHash(i),roadHash(i+vec2(1,0)),f.x),mix(roadHash(i+vec2(0,1)),roadHash(i+1.),f.x),f.y);}
      `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        vec2 p=vPavingWorld.xz;
        float aggregateVariation=roadNoise(p*.22)*.12+roadNoise(p*1.9)*.09;
        float detail=roadNoise(p*91.)-.5;
        float visibleGrain=1.-smoothstep(.2,1.25,length(fwidth(p*91.)));
        float grainBand=(roadNoise(p*12.)-.5)*(1.-smoothstep(.48,1.6,length(fwidth(p*12.))));
        diffuseColor.rgb*=.88+aggregateVariation+grainBand*.22+detail*.40*visibleGrain;
        diffuseColor.rgb+=.045*visibleGrain*smoothstep(.22,.46,detail);`);
    };
    asphaltByTint.set(tint,mat);return mat;
  }
  const pavingCache=new Map(), tiles={};
  function pavement(color,w,d,type){
    if(type==='asphalt')return asphaltSurface(color);
    if(!tiles[type]){
      const r=random(2003);
      tiles[type]=texture(384,384,(ctx)=>{
        ctx.fillStyle=type==='asphalt'?'#c6c9ca':'#f2f2ee';ctx.fillRect(0,0,384,384);
        if(type==='pavers'){
          for(let row=0;row<8;row++)for(let col=-1;col<4;col++){
            const v=Math.round(232+r()*18);ctx.fillStyle='rgb('+v+','+v+','+(v-2)+')';
            const x=col*96+row%2*48,y=row*48;
            ctx.fillRect(x,y,96,48);ctx.fillStyle='#b8b9b5';ctx.fillRect(x,y,1.7,48);ctx.fillRect(x,y,96,1.6);
          }
        }
        for(let i=0;i<33000;i++){
          ctx.fillStyle=r()>.49?'rgba(250,252,248,.22)':'rgba(30,36,32,.16)';
          ctx.fillRect(r()*384,r()*384,.35+r()*2.5,.5+r()*1.9);
        }
      });
    }
    const key=[type,color,w,d].join('/');
    if(!pavingCache.has(key)){
      const t=tiles[type].clone();t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(w/4,d/4);t.needsUpdate=true;
      pavingCache.set(key,new T.MeshStandardMaterial({color,map:t,roughness:.95}));
    }
    return pavingCache.get(key);
  }
  function ground(p,c,x,z,w,d,y=0){
    let surface=c;
    if(typeof c==='number' && w>4 && d>3 && y>=0){const red=(c>>16)&255, blue=c&255;
      if(red>=blue && red-blue<64)surface=pavement(c,w,d,red<165?'asphalt':'pavers');
    }
    const o=mesh(p,horizontal,surface,x,y,z);o.scale.set(w,1,d);o.castShadow=false;return o;
  }
  const grassTile=texture(256,256,(ctx,w,h)=>{
    ctx.fillStyle='#96a572';ctx.fillRect(0,0,w,h);
    const r=random(911);
    for(let i=0;i<19000;i++){ctx.fillStyle=r()>.47?'rgba(49,79,49,.2)':'rgba(220,215,160,.22)';ctx.fillRect(r()*w,r()*h,1+r()*1.5,.6+r()*2);}
  });
  const lawnMats=new Map();
  function lawn(p,x,z,w,d){
    const key=w+'/'+d;
    if(!lawnMats.has(key)){
      const m=grassTile.clone();m.wrapS=m.wrapT=T.RepeatWrapping;m.repeat.set(w/3,d/3);m.needsUpdate=true;
      lawnMats.set(key,new T.MeshStandardMaterial({map:m,roughness:.98}));
    }
    return ground(p,lawnMats.get(key),x,z,w,d,.012);
  }
  function path(p,points,width,c,y=.03){
    const pos=[],uv=[],idx=[];let distance=0;
    points.forEach(([x,z],i)=>{
      const prev=points[Math.max(0,i-1)],next=points[Math.min(i+1,points.length-1)];
      const dx=next[0]-prev[0],dz=next[1]-prev[1],n=Math.hypot(dx,dz)||1;
      if(i)distance+=Math.hypot(x-prev[0],z-prev[1]);
      for(const side of [1,-1]){pos.push(x-dz/n*width*.5*side,y,z+dx/n*width*.5*side);uv.push(side>0?0:1,distance/width);}
      if(i){const j=i*2;idx.push(j-2,j,j-1,j-1,j,j+1);}
    });
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setIndex(idx);geo.computeVertexNormals();
    if(geo.attributes.normal.getY(0)<0){idx.reverse();geo.setIndex(idx);geo.computeVertexNormals();}
    const o=mesh(p,geo,c);o.castShadow=false;return o;
  }
  function label(p,text,x,y,z,w,h,opt={}){
    const cw=Math.max(160,Math.min(1024,Math.round(210*w/h)));
    const map=texture(cw,210,(ctx)=>{
      if(opt.bg){ctx.fillStyle=opt.bg;ctx.fillRect(0,0,cw,210);}
      ctx.fillStyle=opt.fg||'#242925';ctx.font=opt.font||'bold 118px "Songti SC",serif';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText(text,cw/2,108,cw*.92);
    });
    const m=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,side:T.DoubleSide});
    const o=new T.Mesh(new T.PlaneGeometry(w,h),m);o.position.set(x,y,z);p.add(o);return o;
  }
  // Each leaf card has a twig and a broken silhouette with light between individual leaves.
  const leafMap=texture(192,192,(ctx,w,h)=>{
    const r=random(112);ctx.strokeStyle='#6f7049';ctx.lineWidth=2;
    function twig(x,y,ang,len,level){
      const ex=x+Math.cos(ang)*len,ey=y+Math.sin(ang)*len;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(ex,ey);ctx.stroke();
      if(level>0)for(let i=0;i<5;i++){
        const t=.28+i*.16;
        for(const s of [-1,1])twig(x+(ex-x)*t,y+(ey-y)*t,ang+s*(.46+r()*.28),len*(.28+r()*.24),level-1);
      }else for(let i=0;i<5;i++){
        const t=.15+i*.2,px=x+(ex-x)*t,py=y+(ey-y)*t;
        ctx.fillStyle='hsl('+(72+r()*27)+','+(21+r()*18)+'%,'+(37+r()*24)+'%)';
        ctx.beginPath();ctx.ellipse(px,py,3.0+r()*1.3,6+r()*2,ang+(i%2?-.82:.82)+1.57,0,Math.PI*2);ctx.fill();
      }
    }
    twig(93,175,-1.54,111,2);twig(94,160,-2.22,75,1);twig(94,160,-.92,83,1);
  });
  function foliageMaterial(map,cutoff){
    const mat=new T.MeshLambertMaterial({map,alphaTest:cutoff,side:T.DoubleSide,vertexColors:true});
    mat.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        #if NUM_DIR_LIGHTS > 0
          float transmitted=pow(max(0.,dot(normalize(vViewPosition),-directionalLights[0].direction)),2.);
          outgoingLight+=diffuseColor.rgb*vec3(.28,.36,.12)*transmitted;
        #endif
        #include <opaque_fragment>`);
    };
    return mat;
  }
  const leaves=foliageMaterial(leafMap,.41);
  const bark=material(0x685d4d),treePrototypes=[];
  function buffer(pos,norm,uv,colors,indices){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    if(uv?.length)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    if(colors?.length)g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.setIndex(indices);if(norm?.length)g.setAttribute('normal',new T.Float32BufferAttribute(norm,3));else g.computeVertexNormals();
    return g;
  }
  function treeModel(seed){
    const r=random(418+seed*37),bp=[],bi=[],lp=[],ln=[],lu=[],lc=[],li=[];
    const V=(x,y,z)=>new T.Vector3(x,y,z);
    function limb(a,b,ra,rb){
      const dir=b.clone().sub(a).normalize();
      const u=dir.clone().cross(V(0,0,1)).normalize(),v=u.clone().cross(dir).normalize(),i=bp.length/3;
      for(const [c,rad] of [[a,ra],[b,rb]])for(let k=0;k<7;k++){
        const angle=2*Math.PI*k/7;
        bp.push(...c.clone().addScaledVector(u,rad*Math.cos(angle)).addScaledVector(v,rad*Math.sin(angle)).toArray());
      }
      for(let k=0;k<7;k++){const m=(k+1)%7;bi.push(i+k,i+7+k,i+m,i+m,i+7+k,i+7+m);}
    }
    function spray(c,scale,angle,tilt){
      const right=V(Math.cos(angle),0,Math.sin(angle)).multiplyScalar(scale*.47);
      const up=V(-Math.sin(angle)*Math.cos(tilt),Math.sin(tilt),Math.cos(angle)*Math.cos(tilt)).multiplyScalar(scale*.5);
      const n=c.clone().sub(V(0,.68,0));n.y=Math.max(.06,n.y);n.normalize();
      const crownExposure=Math.min(1.,Math.hypot(c.x,c.z)*1.65+c.y*.54);
      const b=.51+crownExposure*.38+r()*.22;const i=lp.length/3;
      for(const [s,t] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
        lp.push(...c.clone().addScaledVector(right,s).addScaledVector(up,t).toArray());ln.push(...n.toArray());lc.push(b*.96,b,b*.9);
      }
      lu.push(0,0,1,0,1,1,0,1);li.push(i,i+1,i+2,i,i+2,i+3);
    }
    const mid=V(.012,.33,-.015);limb(V(0,0,0),mid,.025,.016);
    for(let k=0;k<10;k++){
      const a=k*2.40+r()*.4, reach=.16+r()*.18;
      const elbow=V(Math.cos(a)*reach*.45,.43+r()*.13,Math.sin(a)*reach*.45);
      limb(mid,elbow,.014,.009);
      for(let j=0;j<3;j++){
        const ang=a+(j-1)*.49,end=V(Math.cos(ang)*reach,.61+r()*.18,Math.sin(ang)*reach);
        limb(elbow,end,.009,.003);
        for(let q=0;q<11;q++){
          const theta=r()*Math.PI*2,rad=.13*Math.sqrt(r());
          spray(end.clone().add(V(Math.cos(theta)*rad,r()*.16,Math.sin(theta)*rad)),.23+r()*.12,r()*6.28,.48+r()*1.6);
        }
      }
    }
    for(let q=0;q<26;q++)spray(V((r()-.5)*.29,.83+r()*.09,(r()-.5)*.29),.27,r()*6.28,.5+r()*1.5);
    return [buffer(bp,null,null,null,bi),buffer(lp,ln,lu,lc,li)];
  }
  function tree(parent,x,z,height=10,seed=1){
    const index=Math.abs(Math.floor(seed||1))%5,gs=treePrototypes[index]||(treePrototypes[index]=treeModel(index));
    const g=group(parent,x,0,z);g.scale.setScalar(height);g.rotation.y=(seed||0)*2.39996;
    mesh(g,gs[0],bark);const foliage=mesh(g,gs[1],leaves);foliage.userData.foliage=true;return g;
  }
  return {T,scene,group,mesh,box,sphere,cyl,ground,path,lawn,tree,label,brick,material,finish,asphaltSurface,foliageMaterial};
};
