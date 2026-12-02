// Clay figures are sculpted from Bézier silhouettes with domed front and back surfaces.
function buildCloudPostArt(T, scene) {
  const palette = { cream:0xffebcd, ivory:0xfffaf0, rose:0xe8a2ad, cherry:0xc95363, jade:0x8aab86, teal:0x81aebc, ochre:0xc59469 };
  const {cream,ivory,rose,cherry,jade,teal,ochre}=palette;
  let seed=5642;
  const rand=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
  const group=(p,x=0,y=0,z=0)=>{const g=new T.Group();p.add(g);g.position.set(x,y,z);return g;};
  const grainCanvas=document.createElement('canvas');
  grainCanvas.width=grainCanvas.height=192;
  const grainCtx=grainCanvas.getContext('2d');
  const grainPixels=grainCtx.createImageData(192,192);
  for(let i=0;i<grainPixels.data.length;i+=4){
    const v=120+Math.floor(rand()*60);
    grainPixels.data.set([v,v,v,255],i);
  }
  grainCtx.putImageData(grainPixels,0,0);
  const grain=new T.CanvasTexture(grainCanvas);
  grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.repeat.set(3,3);
  const cache=new Map();
  function mat(color){
    if(typeof color==='object')return color;
    if(!cache.has(color))cache.set(color,new T.MeshStandardMaterial({color,roughness:.78,bumpMap:grain,bumpScale:.004}));
    return cache.get(color);
  }
  const sphere=new T.SphereGeometry(1,32,22), smallSphere=new T.SphereGeometry(1,14,10);
  const cube=new T.BoxGeometry(), cylinder=new T.CylinderGeometry(1,1,1,48);
  function mesh(p,g,c,x=0,y=0,z=0,a=1,b=1,d=1){
    const m=new T.Mesh(g,mat(c));p.add(m);m.position.set(x,y,z);m.scale.set(a,b,d);m.castShadow=m.receiveShadow=true;return m;
  }
  const ball=(p,c,x,y,z,a,b=a,d=a)=>mesh(p,Math.max(a,b,d)<.17?smallSphere:sphere,c,x,y,z,a,b,d);
  const box=(p,c,x,y,z,a,b,d)=>mesh(p,cube,c,x,y,z,a,b,d);
  const tube=(p,c,x,y,z,a,b,d=a)=>mesh(p,cylinder,c,x,y,z,a,b,d);
  function curve(p,c,points,r){
    const path=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)));
    return mesh(p,new T.TubeGeometry(path,Math.max(12,points.length*4),r,8,false),c);
  }
  function outline(start,segments){
    const s=new T.Shape();s.moveTo(...start);
    for(const segment of segments)segment.length===2?s.lineTo(...segment):s.bezierCurveTo(...segment);
    s.closePath();return s;
  }
  function bevel(p,c,shape,z,depth,b=.035){
    return mesh(p,new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelThickness:b,bevelSize:b,bevelSegments:4,curveSegments:18}),c,0,0,z);
  }
  // A smooth closed shell. UVs project the painted face onto the curved front.
  function sculpt(p,c,shape,thickness,center=[0,0]){
    const ring=shape.getSpacedPoints(96).slice(0,-1);
    const vertices=[],uv=[],indices=[],n=ring.length,steps=36;
    const bounds=new T.Box2().setFromPoints(ring), span=bounds.getSize(new T.Vector2());
    for(let j=0;j<=steps;j++){
      const angle=Math.PI*j/steps, scale=Math.sin(angle);
      for(const point of ring){
        const x=center[0]+(point.x-center[0])*scale;
        const y=center[1]+(point.y-center[1])*scale;
        vertices.push(x,y,thickness*Math.cos(angle));
        uv.push((x-bounds.min.x)/span.x,(y-bounds.min.y)/span.y);
      }
    }
    const cw=T.ShapeUtils.isClockWise(ring);
    for(let j=0;j<steps;j++)for(let i=0;i<n;i++){
      const a=j*n+i,b=j*n+(i+1)%n;
      if(cw)indices.push(a,b,a+n,b,b+n,a+n);else indices.push(a,a+n,b,b,a+n,b+n);
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();
    if(typeof c==='object' && c.userData.frontPaint){
      const half=indices.length/2;g.addGroup(0,half,0);g.addGroup(half,half,1);
      const obj=new T.Mesh(g,[c,mat(c.userData.base)]);p.add(obj);obj.castShadow=obj.receiveShadow=true;return obj;
    }
    return mesh(p,g,c);
  }
  function painted(base,draw){
    const can=document.createElement('canvas');can.width=768;can.height=512;
    const ctx=can.getContext('2d');ctx.scale(768,512);ctx.fillStyle='#'+base.toString(16).padStart(6,'0');ctx.fillRect(0,0,1,1);
    draw(ctx);
    const map=new T.CanvasTexture(can);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    const m=new T.MeshStandardMaterial({map,roughness:.72,bumpMap:grain,bumpScale:.005});m.userData={frontPaint:true,base};return m;
  }
  function oval(ctx,x,y,rx,ry,col,angle=0){
    ctx.fillStyle=col;ctx.beginPath();ctx.ellipse(x,y,rx,ry,angle,0,Math.PI*2);ctx.fill();
  }
  // Smoothly fused clay volumes. Interpolate a continuous surface and its normal,
  // so a bank of cloud has dimples and shoulders instead of seams between balls.
  function fusedClay(parent,color,lobes,limits,step,blend){
    const [x0,y0,z0,x1,y1,z1]=limits;
    const nx=Math.ceil((x1-x0)/step)+1,ny=Math.ceil((y1-y0)/step)+1,nz=Math.ceil((z1-z0)/step)+1;
    const field=new Float32Array(nx*ny*nz);
    for(const l of lobes){l.push(Math.min(l[3],l[4],l[5]));}
    function distance(x,y,z){
      let d=1e3;
      for(const [cx,cy,cz,rx,ry,rz,scale] of lobes){
        const u=(x-cx)/rx,v=(y-cy)/ry,w=(z-cz)/rz;
        const e=(Math.sqrt(u*u+v*v+w*w)-1)*scale;
        const h=Math.max(0,blend-Math.abs(d-e))/blend;
        d=Math.min(d,e)-h*h*blend*.25;
      }return d;
    }
    const plane=nx*ny;
    for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)
      field[k*plane+j*nx+i]=distance(x0+i*step,y0+j*step,z0+k*step);
    const offsets=[0,1,nx+1,nx,plane,plane+1,plane+nx+1,plane+nx];
    const tetra=[[0,1,2,6],[0,2,3,6],[0,3,7,6],[0,7,4,6],[0,4,5,6],[0,5,1,6]];
    const verts=[],normals=[],indices=[],edgeCache=new Map(),points=[];
    function pointAt(a,b){
      const id=Math.min(a,b)*field.length+Math.max(a,b);
      if(edgeCache.has(id))return edgeCache.get(id);
      const t=field[a]/(field[a]-field[b]);
      const coord=n=>new T.Vector3(x0+n%nx*step,y0+Math.floor(n/nx)%ny*step,z0+Math.floor(n/plane)*step);
      const pt=coord(a).lerp(coord(b),t),{x,y,z}=pt,e=.012;
      const normal=new T.Vector3(distance(x+e,y,z)-distance(x-e,y,z),distance(x,y+e,z)-distance(x,y-e,z),distance(x,y,z+e)-distance(x,y,z-e)).normalize();
      const index=points.length;points.push(pt);verts.push(x,y,z);normals.push(...normal.toArray());edgeCache.set(id,index);return index;
    }
    const ab=new T.Vector3(),ac=new T.Vector3(),out=new T.Vector3();
    function tri(a,b,c){
      ab.subVectors(points[b],points[a]);ac.subVectors(points[c],points[a]);
      out.fromArray(normals,a*3);
      if(ab.cross(ac).dot(out)<0)indices.push(a,c,b);else indices.push(a,b,c);
    }
    for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
      const origin=k*plane+j*nx+i;
      if(!offsets.some(n=>field[origin+n]<0)||!offsets.some(n=>field[origin+n]>=0))continue;
      for(const t of tetra){
        const a=[],b=[];
        for(const v of t){const index=origin+offsets[v];(field[index]<0?a:b).push(index);}
        if(!a.length||!b.length)continue;
        if(a.length===2){const p=pointAt(a[0],b[0]),q=pointAt(a[0],b[1]),r=pointAt(a[1],b[0]),s=pointAt(a[1],b[1]);tri(p,q,r);tri(r,q,s);}
        else{const [one,many]=a.length===1?[a,b]:[b,a];tri(...many.map(v=>pointAt(one[0],v)));}
      }
    }
    const geo=new T.BufferGeometry();geo.setIndex(indices);geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    const uv=[];for(const p of points)uv.push(p.x*.34,p.y*.36+p.z*.24);geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    return mesh(parent,geo,color);
  }
  const landscape=group(scene);
  const plant=(p,x,y,z,s,angle)=>{
    const g=group(p,x,y,z);g.rotation.y=angle;
    for(let i=0;i<3;i++){
      const l=ball(g,i===1?0xa7b78a:jade,(i-1)*s*.24,s*.50,0,s*.19,s*(i===1?.66:.48),s*.115);
      l.rotation.z=(1-i)*.59;
    }
  };
  function daisy(p,x,y,z,s,col=ivory){
    const g=group(p,x,y,z);g.rotation.x=-.32;
    for(let i=0;i<5;i++){
      const a=i*2*Math.PI/5;const petal=ball(g,col,.62*s*Math.sin(a),.62*s*Math.cos(a),0,.38*s,.54*s,.21*s);
      petal.rotation.z=-a;
    }
    ball(g,0xe8b460,0,0,s*.19,s*.33,s*.29,s*.23);
  }
  // Gently uneven island edge with a level, walkable turf top.
  const islandProfile=[[0,-1.05],[1.2,-1],[2.85,-.77],[4,-.43],[4.56,-.12],[4.68,.14],[4.60,.36],[4.38,.46],[3.7,.50],[2.5,.515],[0,.52]];
  const turf=new T.LatheGeometry(islandProfile.map(v=>new T.Vector2(...v)),100);
  mesh(landscape,turf,0xc4c99a,0,0,0,1,1,.67);
  const meadow=document.createElement('canvas');meadow.width=meadow.height=512;
  const mc=meadow.getContext('2d');mc.fillStyle='#d4d6b0';mc.fillRect(0,0,512,512);
  for(let i=0;i<12000;i++){
    mc.fillStyle=i%3?'rgba(142,152,101,.16)':'rgba(255,244,197,.43)';
    mc.beginPath();mc.ellipse(rand()*512,rand()*512,.3+rand()*2,.28+rand()*.9,rand()*3,0,7);mc.fill();
  }
  const turfMap=new T.CanvasTexture(meadow);turfMap.colorSpace=T.SRGBColorSpace;turfMap.wrapS=turfMap.wrapT=T.RepeatWrapping;turfMap.repeat.set(6,2);
  const surface=landscape.children[0].material;surface.color.setHex(0xffffff);surface.map=turfMap;
  const cloudBank=[[0,-.51,0,4.39,.73,2.68]];
  for(let i=0;i<22;i++){
    const a=i*2*Math.PI/22,r=4.07+.10*Math.sin(5*a);
    cloudBank.push([r*Math.cos(a),-.32+.15*Math.sin(3*a),r*.65*Math.sin(a),.73+rand()*.23,.49+rand()*.19,.62+rand()*.16]);
  }
  fusedClay(landscape,0xffede1,cloudBank,[-5.2,-1.45,-3.6,5.2,.55,3.6],.145,.18);
  const cobble=new T.CylinderGeometry(1,1.04,1,7);
  for(let i=0;i<45;i++)for(let j=0;j<3;j++){
    const a=(i+j*.39)*2*Math.PI/45, off=(j-1)*.22;
    const t=mesh(landscape,cobble,[0xf0d4bd,0xebc7b0,0xf3d9c6,0xeccfba][Math.floor(rand()*4)],(3.27+off)*Math.cos(a),.536+rand()*.012,(1.8+off)*Math.sin(a),.15+rand()*.062,.052,.125);
    t.rotation.y=-a+rand()*.8;
  }
  // Soft painted contact shadows anchor props and figures in diffuse sky light.
  const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=96;
  const sc=shadowCanvas.getContext('2d'),gradient=sc.createRadialGradient(48,48,0,48,48,48);
  gradient.addColorStop(0,'rgba(78,46,50,.42)');gradient.addColorStop(.50,'rgba(93,57,52,.20)');gradient.addColorStop(1,'rgba(90,60,50,0)');
  sc.fillStyle=gradient;sc.fillRect(0,0,96,96);
  const shadeMat=new T.MeshBasicMaterial({map:new T.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false});
  function shade(p,x,y,z,w,h){
    const o=new T.Mesh(new T.PlaneGeometry(w,h),shadeMat);o.rotation.x=-Math.PI/2;o.position.set(x,y,z);p.add(o);
  }
  for(const [x,z,w,d] of [[-2,-.50,4.1,3.0],[2.22,-.48,4.0,3.2],[0,1.79,2.0,1.55]])shade(scene,x,.58,z,w,d);
  const house=group(landscape,-2.08,.54,-.53);house.rotation.y=.15;
  function arch(w,base,spring,rise){
    return outline([-w,base],[[w,base],[w,spring],[w,spring+rise*.55,w*.56,spring+rise,0,spring+rise],[-w*.56,spring+rise,-w,spring+rise*.55,-w,spring]]);
  }
  // A deep working service window cut entirely through the front wall.
  const facade=arch(1.41,0,1.47,1.45);
  facade.holes.push(arch(1.10,.48,1.48,1.07));
  bevel(house,cream,facade,.57,.17,.036);
  bevel(house,0xf3dbb8,arch(1.40,0,1.47,1.44),-1.0,.15);
  for(const x of [-1.36,1.36])box(house,cream,x,.72,-.13,.12,1.48,1.68);
  box(house,0xc09a7a,0,.43,-.14,2.68,.12,1.64);
  const trim=arch(1.17,.47,1.48,1.16);trim.holes.push(arch(1.095,.49,1.48,1.065));
  bevel(house,0xf2cbab,trim,.755,.08,.018);
  // Overlapping individually curved barrel tiles with scalloped lower lips.
  function tileGeometry(radius,top,bottom,zcenter,width){
    const pos=[],idx=[],nu=10,nv=10;
    for(let v=0;v<=nv;v++)for(let u=0;u<=nu;u++){
      const t=u/nu,d=v/nv;
      const a=top+(bottom-top)*d+Math.sin(Math.PI*t)*.115*d*d*Math.sign(bottom-top);
      const r=radius+.027*Math.sin(t*Math.PI)+.028*d;
      pos.push(r*Math.sin(a),1.44+r*Math.cos(a),zcenter+(t-.5)*width);
    }
    for(let v=0;v<nv;v++)for(let u=0;u<nu;u++){
      const a=v*(nu+1)+u;idx.push(a,a+1,a+nu+1,a+1,a+nu+2,a+nu+1);
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return g;
  }
  for(const sign of [-1,1])for(let row=0;row<4;row++)for(let j=0;j<6;j++){
    const z=-1.15+(j+.5)*.379;
    const tile=mesh(house,tileGeometry(1.59+.025*(3-row),sign*(row*.36-.04),sign*((row+1)*.36+.09),z,.389),[0xe59aa6,0xe9a5aa,0xde909e,0xf0b0b1][(j+2*row+(sign+1))%4]);
    tile.material.side=T.DoubleSide;
  }
  // The arched eaves have a continuous thickness at the gable end.
  
  // Use an open curved fascia to keep the serving opening clear.
  const arc=[];for(let i=0;i<=28;i++){const a=(i/28-.5)*Math.PI;arc.push([1.57*Math.sin(a),1.45+1.56*Math.cos(a),1.10]);}
  curve(house,0xe5a1a7,arc,.09);
  box(house,0xcc9391,-.73,2.80,-.65,.36,.83,.37);
  box(house,0xeeabb0,-.73,3.23,-.65,.49,.13,.49);
  for(let j=0;j<3;j++)box(house,0xe6b4a4,-.73,2.68+j*.19,-.65,.375,.022,.382);
  box(house,ochre,0,.57,.95,2.47,.13,.66);
  box(house,0xf7cfb0,0,.66,.95,2.52,.075,.70);
  for(let i=0;i<10;i++)ball(house,rose,-1.10+i*.245,.54,1.22,.15,.13,.08);
  const brassPlate=document.createElement('canvas');brassPlate.width=384;brassPlate.height=112;
  const pc=brassPlate.getContext('2d');pc.fillStyle='#e8c89d';pc.fillRect(0,0,384,112);
  pc.strokeStyle='#9d6d58';pc.lineWidth=3;pc.strokeRect(9,9,366,94);
  pc.fillStyle='#79564c';pc.font='bold 62px Georgia';pc.textAlign='center';pc.fillText('P O S T',192,78);
  const tagMap=new T.CanvasTexture(brassPlate);tagMap.colorSpace=T.SRGBColorSpace;
  box(house,ochre,0,.26,.79,.86,.26,.08);
  mesh(house,new T.PlaneGeometry(.83,.24),new T.MeshStandardMaterial({map:tagMap,roughness:.68}),0,.26,.837);
  for(const x of [-.37,.37])ball(house,0xb58c67,x,.26,.85,.022,.022,.009);
  for(const s of [-1,1]){
    for(let j=0;j<3;j++)box(house,0xe6c6a8,s*1.31,.19+j*.28,.78,.22,.085,.026);
    // A lit porthole on either side of the cottage.
    const win=group(house,s*1.43,1.04,-.18);win.rotation.y=s*Math.PI/2;
    ball(win,ochre,0,0,0,.42,.46,.065);ball(win,0xffcf8a,0,0,.048,.36,.40,.04);
    box(win,cream,0,0,.09,.055,.76,.035);box(win,cream,0,0,.09,.67,.052,.035);
  }
  curve(house,jade,[[-1.34,.38,.92],[-1.39,1.10,.86],[-1.34,1.50,.85],[-1.26,1.71,.85],[-1.16,1.92,.84]],.034);
  for(let i=0;i<10;i++){const a=i*.126;const x=-1.39+.17*a*a,y=.57+1.13*a;
    const l=ball(house,jade,x,y,.88,.08,.15,.043);l.rotation.z=(i%2?1:-1)*.7;
    if(i%3===0)daisy(house,x+.11,y+.04,.93,.105);
  }
  // A warm sorting room behind the arch and a panelled door on the back.
  bevel(house,0xc99879,arch(1.28,.30,1.4,1.30),-.82,.038,.012);
  for(let j=0;j<6;j++)box(house,0xd7ac87,-1.04+j*.40,1.38,-.76,.025,1.56,.026);
  box(house,0xaa7a62,.63,1.35,-.51,.94,.085,.51);
  for(let i=0;i<4;i++)box(house,i%2?0xecb8a6:cream,.35+i*.16,1.52,-.50,.11,.28,.20).rotation.z=(i-1)*.05;
  const door=group(house,-.15,0,-1.04);door.rotation.y=Math.PI;
  bevel(door,0xaa7669,arch(.43,0,.74,.43),0,.04);
  bevel(door,0xc99888,arch(.35,.04,.76,.32),.05,.03);
  ball(door,0xf1c67e,.23,.48,.10,.048);
  const melody=group(house,.03,.70,1.19);
  melody.rotation.y=-.18;melody.rotation.x=-.12;
  const hoodColor=0xe995a9, bunny=0xfff3e8;
  ball(melody,bunny,0,.29,0,.36,.38,.31);
  const hood=painted(hoodColor,ctx=>{
    ctx.fillStyle='#fffaed';ctx.beginPath();ctx.moveTo(.085,.70);
    ctx.bezierCurveTo(.075,.44,.30,.385,.51,.40);ctx.bezierCurveTo(.77,.39,.955,.48,.937,.70);
    ctx.bezierCurveTo(.926,.90,.72,.976,.50,.98);ctx.bezierCurveTo(.25,.967,.103,.91,.085,.70);ctx.fill();
    oval(ctx,.303,.625,.040,.072,'#543c37',-.08);oval(ctx,.712,.625,.040,.072,'#543c37',.08);
    oval(ctx,.51,.72,.038,.033,'#e7ad4e');
    ctx.beginPath();ctx.moveTo(.503,.817);ctx.bezierCurveTo(.534,.844,.563,.831,.579,.811);
    ctx.lineWidth=.012;ctx.strokeStyle='#8b6554';ctx.lineCap='round';ctx.stroke();
  });
  const hoodShape=outline([-.60,-.13],[[-.68,.12,-.50,.45,-.24,.52],[-.04,.62,.26,.56,.42,.39],[.56,.24,.68,.02,.62,-.18],[.57,-.42,.35,-.54,.03,-.54],[-.28,-.56,-.55,-.45,-.60,-.13]]);
  const head=sculpt(melody,hood,hoodShape,.405);head.position.y=.84;head.rotation.x=-.12;
  const tiltEar=outline([-.34,.99],[[-.49,1.19,-.83,1.51,-.90,1.69],[-.97,1.88,-.78,1.94,-.64,1.86],[-.39,1.76,-.13,1.48,-.07,1.29],[-.10,1.14,-.22,1.04,-.34,.99]]);
  sculpt(melody,hoodColor,tiltEar,.19,[-.48,1.51]).position.z=.075;
  const bentEar=outline([.02,1.18],[[-.03,1.38,-.04,1.66,.04,1.82],[.13,2.02,.36,1.99,.46,1.85],[.57,1.66,.57,1.39,.52,1.15],[.46,.99,.17,1.04,.02,1.18]]);
  sculpt(melody,hoodColor,bentEar,.215,[.28,1.47]);
  const fold=outline([.04,1.81],[[.12,1.98,.32,1.98,.40,1.86],[.47,1.66,.38,1.46,.20,1.41],[.06,1.37,-.036,1.49,-.016,1.62],[0,1.71,.011,1.76,.04,1.81]]);
  sculpt(melody,0xec9bad,fold,.115,[.20,1.68]).position.z=.13;
  const collar=ball(melody,hoodColor,0,.34,-.006,.38,.088,.257);collar.rotation.z=.09;
  const bow=group(melody,-.32,1.27,.31);bow.rotation.z=.29;
  for(const s of [-1,1]){
    const wing=ball(bow,0xffe5b6,s*.12,.022,0,.14,.113,.072);wing.rotation.z=s*.39;
    curve(bow,0xe7c49c,[[s*.04,0,.076],[s*.085,.015,.070],[s*.14,.04,.055]],.010);
  }
  ball(bow,0xfbd3a2,0,.01,.056,.078,.077,.055);
  function envelope(p,x,y,z,size){
    const g=group(p,x,y,z);box(g,0xffe5be,0,0,0,.54,.34,.065);
    curve(g,0xc59c82,[[-.26,.15,.037],[-.13,.055,.044],[0,-.03,.045],[.13,.055,.044],[.26,.15,.037]],.009);
    ball(g,cherry,0,-.029,.043,.036,.034,.013);g.scale.setScalar(size);return g;
  }
  envelope(melody,0,.17,.355,.94).rotation.z=-.08;
  for(const s of [-1,1])ball(melody,bunny,s*.26,.15,.32,.135,.13,.155);
  for(let i=0;i<4;i++){const env=envelope(house,.90,.73+i*.039,1.03,.83);env.rotation.x=-1.52;env.rotation.z=i*.072;}
  // The canopy is one scalloped cloud outline with moulded scrollwork.
  const station=group(landscape,2.18,.54,-.54);station.rotation.y=-.13;
  tube(station,0x829da7,0,.07,0,1.51,.14,1.13);
  tube(station,0xc6cfcc,0,.18,0,1.48,.13,1.10);
  for(let i=-4;i<=4;i++){
    const z=i*.217,width=2.79*Math.sqrt(1-(z/1.055)**2);
    box(station,i%2?0xe9d1b5:0xe1c6ab,0,.252,z,width,.032,.206);
  }
  for(const x of [-1.16,1.16])for(const z of [-.57,.46]){
    tube(station,teal,x,1.30,z,.066,2.12);
    tube(station,0x98b9bc,x,.42,z,.115,.33);
    for(const h of [.54,2.21,2.33])tube(station,0xcecfb7,x,h,z,.093,.055);
  }
  for(const s of [-1,1]){
    curve(station,teal,[[s*1.16,1.92,.47],[s*1.02,2.17,.47],[s*.78,2.35,.47]],.049);
    box(station,teal,s*1.17,.69,-.10,.07,.075,1.02);
    box(station,teal,s*1.17,.47,-.10,.055,.049,1.02);
  }
  const canopyGroup=group(station,0,2.49,0);
  const puffs=[[0,.14,0,1.46,.33,.86],[-1.14,.23,.02,.44,.37,.64],[-.76,.49,-.05,.44,.50,.65],[-.27,.62,-.12,.51,.64,.68],[.27,.48,.00,.52,.52,.73],[.77,.38,-.12,.43,.45,.71],[1.17,.20,.02,.41,.35,.56]];
  const cloudRoof=fusedClay(canopyGroup,0xfff0e0,puffs,[-1.75,-.34,-1.08,1.75,1.45,1.1],.067,.065);
  const engravingRay=new T.Raycaster();
  for(const [x,y,r] of [[-.70,.49,.175],[.47,.42,.16]]){
    const scroll=[];
    for(let i=0;i<=25;i++){
      const t=i/25,a=t*5.58-.42,d=r*(1-t*.91),px=x+Math.cos(a)*d,py=y+Math.sin(a)*d;
      engravingRay.set(new T.Vector3(px,py,2),new T.Vector3(0,0,-1));
      const hit=engravingRay.intersectObject(cloudRoof,false)[0];
      if(hit)scroll.push([px,py,hit.point.z+.012]);
    }
    if(scroll.length>2)curve(canopyGroup,0xf4dfc7,scroll,.026);
  }
  ball(station,0xc4dde0,0,2.37,0,1.40,.13,.82);
  for(const x of [-1.12,1.12]){
    const lamp=group(station,x,2.1,.46);
    tube(lamp,ochre,0,.14,0,.014,.22);
    ball(lamp,0xe2a976,0,0,0,.113,.052,.107);
    const glow=ball(lamp,0xffdea2,0,-.108,0,.096,.13,.091);
    glow.material.emissive.setHex(0xffb354);glow.material.emissiveIntensity=.30;
    tube(lamp,ochre,0,-.24,0,.085,.041);
    for(const s of [-1,1])box(lamp,ochre,s*.08,-.12,.023,.016,.22,.018);
  }
  const rest=new T.Vector3(2.22,.81,.18);
  const dog=group(scene,...rest.toArray());
  const white=0xfff8ed;
  const face=painted(white,ctx=>{
    oval(ctx,.21,.57,.045,.096,'#55b9df',.08);oval(ctx,.79,.57,.045,.096,'#55b9df',-.08);
    oval(ctx,.148,.756,.093,.063,'#f3b0c3',.09);oval(ctx,.852,.756,.093,.063,'#f3b0c3',-.09);
    ctx.beginPath();ctx.moveTo(.412,.691);ctx.bezierCurveTo(.417,.747,.467,.75,.50,.712);
    ctx.bezierCurveTo(.536,.75,.58,.745,.59,.691);ctx.strokeStyle='#b28a71';ctx.lineWidth=.016;ctx.lineCap='round';ctx.stroke();
  });
  const dogHead=outline([-.70,-.10],[[-.71,.085,-.56,.30,-.37,.383],[-.16,.487,.11,.493,.28,.444],[.54,.41,.69,.25,.738,.03],[.82,-.21,.70,-.355,.47,-.39],[.23,-.443,-.02,-.406,-.22,-.40],[-.51,-.403,-.707,-.33,-.70,-.10]]);
  const dogFace=sculpt(dog,face,dogHead,.483);dogFace.position.set(0,1.00,.005);dogFace.rotation.x=-.29;
  ball(dog,white,.006,.359,-.028,.404,.427,.32);
  const ears=[];
  const earShape=outline([-.12,.143],[[.078,.18,.30,.06,.49,-.014],[.73,-.112,.92,-.084,1.01,-.221],[1.129,-.392,1.003,-.552,.84,-.564],[.61,-.59,.36,-.47,.205,-.359],[.063,-.25,-.114,-.105,-.12,.143]]);
  for(const s of [-1,1]){
    const hinge=group(dog,s*.52,1.18,-.08);ears.push(hinge);
    const ear=sculpt(hinge,white,earShape,.182,[.47,-.215]);ear.scale.x=s;
    ball(dog,white,s*.274,.102,.106,.17,.128,.19);
    const paw=ball(dog,white,s*.237,.49,.238,.116,.195,.121);paw.rotation.z=s*.25;
  }
  const tail=group(dog,-.39,.37,-.10);
  ball(tail,white,-.10,.02,-.07,.275,.26,.19);
  const spiral=[];for(let i=0;i<26;i++){const t=i/25,r=.206*(1-.90*t),a=.49+t*5.87;spiral.push([-.10+r*Math.cos(a),.02+r*Math.sin(a),.069+.029*t]);}
  curve(tail,0xeadbcc,spiral,.020);
  const carried=envelope(dog,.015,.38,.343,.95);carried.visible=false;
  // A turned enamel postbox with brass edging and a recessed mouth.
  const mail=group(scene,0,.56,1.73);
  const silhouette=[[.01,.01],[.46,.01],[.54,.045],[.55,.12],[.51,.17],[.485,.19],[.485,1.22],[.52,1.25],[.55,1.30],[.56,1.35],[.55,1.4],[.47,1.49],[.34,1.56],[.18,1.60],[.02,1.61]];
  const enamel=new T.MeshStandardMaterial({color:0xd66669,roughness:.48,metalness:.055,bumpMap:grain,bumpScale:.010});
  mesh(mail,new T.LatheGeometry(silhouette.map(v=>new T.Vector2(...v)),72),enamel);
  ball(mail,0xd57875,0,1.66,0,.095);
  for(const [y,r] of [[.17,.499],[1.28,.552]])tube(mail,0xe9ac91,0,y,0,r,.023);
  box(mail,0xb25154,0,1.035,.46,.626,.239,.065);
  box(mail,0x773e42,0,1.045,.50,.523,.107,.026);
  box(mail,0xe09282,0,1.15,.498,.65,.037,.083);
  const badge=group(mail,0,.59,.483);
  ball(badge,cream,0,0,0,.147,.089,.032);
  ball(badge,cream,-.085,-.01,0,.089,.066,.032);
  ball(badge,cream,.085,-.014,0,.09,.06,.032);
  for(const s of [-1,1])ball(mail,0xeec4a2,s*.258,1.04,.509,.017);
  const parcel=envelope(scene,0,0,0,.9);parcel.visible=false;
  // The little paper glider marks the route over the roof.
  const glider=group(scene,-.04,3.45,-1.07);
  function wing(vertices,col){
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.computeVertexNormals();
    const surface=mat(col).clone();surface.side=T.DoubleSide;mesh(glider,geo,surface);
  }
  wing([.44,.10,0,-.36,.045,-.24,-.23,-.025,0],0xf4c578);
  wing([.44,.10,0,-.23,-.025,0,-.33,.09,.28],0xffdda1);
  wing([.44,.10,0,-.23,-.025,0,-.19,-.16,.01],0xcf9a5c);
  glider.rotation.set(.34,-.50,.16);
  for(let i=0;i<5;i++){
    const t=i/5,x=-.99+t*.67,y=3.13+.21*t;
    curve(scene,0xffe6bd,[[x,y,-1.13],[x+.041,y+.008,-1.13],[x+.085,y+.02,-1.13]],.010);
  }
  // Small back gardens reward orbiting around the island.
  for(let i=0;i<20;i++){
    const a=i*.314+.10,x=4.04*Math.cos(a),z=2.34*Math.sin(a);
    if(Math.abs(x)<.85&&z>0)continue;
    const y=.49;
    for(let j=0;j<3;j++)plant(landscape,x+(rand()-.5)*.32,y,z+(rand()-.5)*.24,.13+rand()*.18,rand()*6);
    for(let j=0;j<2;j++)daisy(landscape,x+(rand()-.5)*.42,y+.19+rand()*.12,z+rand()*.14,.073+rand()*.055,i%5===0?0xeab0b8:ivory);
  }
  for(let i=0;i<11;i++){
    const a=-2.33+i*.141,x=3.57*Math.cos(a),z=2.13*Math.sin(a);
    const peg=box(landscape,cream,x,.79,z,.094,.52,.093);peg.rotation.y=-a;
    ball(landscape,0xf3c99e,x,1.06,z,.059);
    if(i<10)for(const y of [.74,.91]){
      const a2=a+.141;
      curve(landscape,cream,[[x,y,z],[3.57*Math.cos((a+a2)/2),y,2.13*Math.sin((a+a2)/2)],[3.57*Math.cos(a2),y,2.13*Math.sin(a2)]],.025);
    }
  }
  // Group only compatible static opaque meshes. Painted two-sided shells keep their face groups.
  landscape.updateMatrixWorld(true);const batches=new Map();
  landscape.traverse(m=>{
    if(!m.isMesh||Array.isArray(m.material)||m.material.transparent)return;
    const id=m.geometry.uuid+m.material.uuid;
    if(!batches.has(id))batches.set(id,[]);batches.get(id).push(m);
  });
  for(const parts of batches.values()){
    if(parts.length<2)continue;
    const batch=new T.InstancedMesh(parts[0].geometry,parts[0].material,parts.length);
    parts.forEach((o,i)=>{batch.setMatrixAt(i,o.matrixWorld);o.removeFromParent();});
    batch.castShadow=batch.receiveShadow=true;scene.add(batch);
  }
  return {dog,mail,ears,carried,parcel,rest,glider};
}
