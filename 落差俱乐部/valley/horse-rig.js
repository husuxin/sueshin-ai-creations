/* Bind the single-shell static GLB from assets/horse to the rider's equipment
   batch. All deformation is standard four-influence GPU skinning, including
   replay. No mesh or texture requests are made on a change of sport. */
(() => {
  'use strict';
  if(!globalThis.ValleyBayGLB&&typeof require==='function')require('./assets/horse/bay.js');
  function decode(encoded){
    if(Uint8Array.fromBase64)return Uint8Array.fromBase64(encoded);
    const text=atob(encoded),raw=new Uint8Array(text.length);
    for(let i=0;i<raw.length;i++)raw[i]=text.charCodeAt(i);
    return raw;
  }
  const bytes=decode(globalThis.ValleyBayGLB);
  const file=new DataView(bytes.buffer),length=file.getUint32(12,true);
  const asset=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+length)));
  const primitive=asset.meshes[0].primitives[0],offset=28+length;
  function accessor(id,size){
    const a=asset.accessors[id],v=asset.bufferViews[a.bufferView];
    const ArrayType=a.componentType===5125?Uint32Array:Float32Array;
    return new ArrayType(file.buffer,offset+v.byteOffset+a.byteOffset,a.count*size);
  }
  const position=accessor(primitive.attributes.POSITION,3),normal=accessor(primitive.attributes.NORMAL,3);
  const texcoord=accessor(primitive.attributes.TEXCOORD_0,2),indices=new Uint16Array(accessor(primitive.indices,1));
  const images={},ready=typeof Image==='undefined'?Promise.resolve():Promise.all(asset.images.map(async({bufferView,mimeType,name})=>{
    const v=asset.bufferViews[bufferView],start=offset+v.byteOffset;
    const url=URL.createObjectURL(new Blob([bytes.subarray(start,start+v.byteLength)],{type:mimeType}));
    try{
      const image=new Image();image.src=url;await image.decode();images[name]=image;
    }finally{URL.revokeObjectURL(url)}
  }));
  const tau=Math.PI*2,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
  function ease(a,b,x){const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
  function bindCoat(T,mesh){
    const material=mesh.material,coat=new T.BufferAttribute(new Float32Array(mesh.geometry.attributes.position.count*3),3);
    mesh.geometry.setAttribute('bayUV',coat);
    for(let i=0;i<texcoord.length/2;i++)coat.setXYZ(i,texcoord[2*i],texcoord[2*i+1],1);
    if(typeof Image==='undefined')return;
    function texture(name){
      const map=new T.Texture();map.flipY=false;map.name='Bay / '+name;
      if(name==='diffuse')map.colorSpace=T.SRGBColorSpace;
      const upload=()=>{map.image=images[name];map.needsUpdate=true};
      if(images[name])upload();else ready.then(upload);
      return map;
    }
    const old=material.onBeforeCompile,key=material.customProgramCacheKey();
    const base=texture('diffuse'),orm=texture('orm'),bump=texture('normal');
    material.customProgramCacheKey=()=>key+'-bay-1';
    material.onBeforeCompile=function(shader,renderer){
      old.call(this,shader,renderer);
      Object.assign(shader.uniforms,{bayBase:{value:base},bayOrm:{value:orm},bayBump:{value:bump}});
      shader.vertexShader='attribute vec3 bayUV; varying vec3 vBay,vBayRest;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvBay=bayUV;vBayRest=position;');
      shader.fragmentShader='uniform sampler2D bayBase,bayOrm,bayBump; varying vec3 vBay,vBayRest;\n'+shader.fragmentShader
        .replace('#include <normal_fragment_begin>',`
          if(vBay.z>.5){
            vec3 grain=texture2D(bayOrm,vBay.xy).rgb;
            diffuseColor.rgb=texture2D(bayBase,vBay.xy).rgb*mix(.76,1.,grain.r)*vec3(.84,.895,.926);
            // The AI model has a very smooth coat. Vary pigment in the
            // direction of hair growth, fading below the pixel footprint.
            vec3 p=vBayRest;
            float strand=p.y+p.z*.23+p.x*.61+.032*sin(17.*p.z-3.*p.y);
            float longHair=1.-smoothstep(.013,.1,diffuseColor.r);
            strand=mix(strand,p.x+.27*p.z+.023*sin(p.y*7.+p.z*4.),longHair);
            float coverage=1.-smoothstep(.00077,.0048,fwidth(strand));
            vec3 grains=fract(floor(vec3(strand*790.,(p.y+p.z*.7)*181.,p.x*193.))*vec3(.1031,.103,.0973));
            grains+=dot(grains,grains.yxz+33.33);
            float fuzz=2.*fract((grains.x+grains.y)*grains.z)-1.;
            diffuseColor.rgb+=vec3(.017,.014,.013)*longHair;
            diffuseColor.rgb*=1.+(.19+.162*longHair)*fuzz*coverage;
            float warm=.92+.056*sin(19.*p.x+9.*p.y-17.*p.z)*cos(11.*p.x+4.*p.y+8.*p.z);
            float line=sin(47.*p.z+13.*sin(5.*p.y+3.*p.x)+5.*p.x);
            float fleck=.055*sin(71.*p.y+3.*line+sin(17.*p.z))*line;
            warm+=fleck*(1.-smoothstep(.004,.042,fwidth(p.y)));
            diffuseColor.rgb*=warm;
            float blaze=length((p.xy-vec2(.006*sin(p.y*57.),2.047))*vec2(42.,17.));
            blaze=(1.-smoothstep(.73,1.05,blaze+.17*sin(p.y*142.)))*smoothstep(1.369,1.410,-p.z);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.68,.581,.456),blaze);
            roughnessFactor=clamp(.16+.68*grain.g,.42,.82);
            metalnessFactor=0.;
          }
          #include <normal_fragment_begin>
        `)
        .replace('#include <normal_fragment_maps>',`
          #include <normal_fragment_maps>
          if(vBay.z>.5){
            // Derivative TBN follows the skin through elbow and hock flexion.
            vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
            vec2 u=dFdx(vBay.xy),v=dFdy(vBay.xy);
            vec3 r=cross(dy,normal),s=cross(normal,dx);
            vec3 T=r*u.x+s*v.x,B=r*u.y+s*v.y;
            vec3 n=texture2D(bayBump,vBay.xy).xyz*2.-1.;
            normal=normalize(normal*n.z+(T*n.x+B*n.y)*.77*inversesqrt(max(1e-16,max(dot(T,T),dot(B,B)))));
          }
        `);
    };
  }
  function equipment(T,f,trunk,head,limbs){
    const leather=0x38221b,edge=0x74442d,brass=0xd9b377,ink=0x201f20,blanket=0x174746;
    // The saddlecloth lies over the barrel. Its quilting is sculpted into one
    // continuous surface, from the near binding across the spine to the far one.
    const rows=26,cols=24,positions=[],faces=[];
    function sheet(u,v,lip=0){
      const w=(v-.5)*3.69,edge=Math.pow(2*Math.abs(v-.5),7);
      const z=(u-.5)*(.762-.068*edge)-.015+.028*edge;
      const ridge=.0025*(Math.cos((u+v*1.3)*68)+Math.cos((u-v*1.3)*68))+lip;
      const width=.363+ridge-.051*ease(.16,.37,Math.abs(z));
      const x=Math.sin(w)*width;
      const y=1.24+Math.cos(w)*(.384+ridge)+z*.055+.59*Math.min(0,z)**2+.084*(Math.abs(2*u-1)**8)*edge;
      return [x,y,z];
    }
    for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
      const v=i/rows,u=j/cols,k=i*(cols+1)+j;
      positions.push(...sheet(u,v));
      if(i<rows&&j<cols)faces.push(k,k+1,k+cols+1,k+1,k+cols+2,k+cols+1);
    }
    const pad=new T.BufferGeometry();pad.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    pad.setIndex(faces);pad.computeVertexNormals();
    f.piece(trunk,pad,blanket);pad.dispose();
    for(const u of [0,1])f.pipe(trunk,0x0f2929,Array.from({length:12},(_,i)=>sheet(u,i/11)),.011);
    f.oval(trunk,leather,[0,1.607,.01],[.212,.074,.314]);
    f.oval(trunk,edge,[0,1.669,.244],[.194,.082,.076],[-.67,0,0]);
    const eye=new T.SphereGeometry(1,11,7),small=new T.SphereGeometry(1,7,5);
    f.pipe(head,leather,[[-.083,2.207,-1.159],[0,2.225,-1.158],[.083,2.207,-1.159]],.011);
    for(const l of limbs){
      const d=l.side,v=d===1?1:0;
      f.pipe(trunk,0x0f2929,Array.from({length:10},(_,i)=>sheet(i/9,v)),.011);
      f.pipe(trunk,0xdd9951,Array.from({length:10},(_,i)=>sheet(i/9,v-.042*d,.004)),.006);
      f.pipe(trunk,leather,[[d*.136,1.64,-.2],[d*.32,1.426,-.192],[d*.359,1.18,-.182],
        [d*.289,1.027,-.169],[d*.151,.916,-.174],[0,.88,-.178]],.028);
      f.oval(trunk,leather,[d*.26,1.498,-.072],[.061,.216,.224],[-.29,0,d*.65]);
      f.oval(trunk,edge,[d*.291,1.479,-.219],[.066,.177,.067],[-.45,0,d*.576]);
      f.oval(trunk,brass,[d*.301,1.505,.019],[.009,.015,.015],null,true);
      // The base asset has unbroken black fur over both orbits. Form the
      // moist cornea and eyelid ridge, leaving space ahead of the cheekpiece.
      f.piece(head,eye,0x342014,[d*.125,2.031,-1.357],[.013,.021,.029],[.32,d*.15,0]);
      f.piece(head,eye,0x141012,[d*.135,2.032,-1.36],[.008,.012,.019],[.08,d*.15,0],true);
      f.piece(head,small,0xe5f7ff,[d*.142,2.039,-1.368],[.0025,.0035,.004],null,true);
      f.pipe(head,0x32221c,[[d*.123,2.031,-1.391],[d*.13,2.054,-1.361],[d*.128,2.05,-1.329]],.006);
      f.pipe(head,0x1d1513,[[0,1.74,-1.633],[d*.057,1.743,-1.574],[d*.074,1.755,-1.52],[d*.071,1.781,-1.476]],.004);
      // Cheekpiece, browband, cavesson, and a loose-ring snaffle.
      f.pipe(head,leather,[[d*.083,2.207,-1.159],[d*.121,2.096,-1.212],[d*.133,1.97,-1.312],[d*.104,1.886,-1.395],[d*.088,1.79,-1.476]],.013);
      f.pipe(head,leather,[[0,2.126,-1.379],[d*.084,2.124,-1.35],[d*.113,2.121,-1.277],[d*.12,2.099,-1.201]],.012);
      f.pipe(head,leather,[[0,1.942,-1.535],[d*.055,1.915,-1.506],[d*.080,1.89,-1.469],
        [d*.086,1.847,-1.435],[d*.068,1.764,-1.367],[0,1.73,-1.354]],.016);
      f.oval(head,brass,[d*.14,1.974,-1.309],[.007,.012,.012],null,true);
      const ring=new T.TorusGeometry(.029,.005,5,14);
      f.piece(head,ring,brass,[d*.092,1.788,-1.475],[1,1,1],[0,Math.PI*.5,0],true);ring.dispose();
      f.oval(l.foot,ink,[0,.01,-.044],[.064,.024,.154]);
      f.oval(l.foot,leather,[0,.036,-.053],[.059,.049,.137]);
      f.oval(l.foot,leather,[0,.103,.008],[.079,.115,.089]);
      f.oval(l.shin,leather,[0,.313,.007],[.089,.164,.086]);
      f.pipe(l.foot,brass,[[0,.163,-.087],[d*.069,.078,-.089],[d*.063,.008,-.089],[0,-.006,-.089],[-d*.067,.009,-.089],[-d*.067,.077,-.089],[0,.163,-.087]],.008,true);
      l.reins=Array.from({length:6},(_,j)=>{
        const b=f.bone('leather rein '+d+' / '+j);
        f.bar(b,leather,[0,0,0],[0,1,0],.009);return b;
      });
      l.stirrup=f.bone('stirrup strap '+d);f.bar(l.stirrup,edge,[0,0,0],[0,1,0],.013);
    }
    eye.dispose();small.dispose();
  }
  // Narrow tapered locks sit over the large, solid mane and tail silhouette.
  // Their roots and tips use the same neck and tail blend as the GLB.
  function feathering(T,f,trunk){
    const p=[],ids=[];
    let seed=81735;
    const r=()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
    function ribbon(point,width,dir){
      for(let i=0;i<7;i++){
        const u=i/6,w=width*(1-u*.98),v=p.length/3;
        const [x,y,z]=point(u);
        for(const s of [-1,1])p.push(x+s*w*dir[0],y+s*w*dir[1],z+s*w*dir[2]);
        if(i)ids.push(v-2,v-1,v,v-1,v+1,v);
      }
    }
    const heights=[2.204,2.187,2.157,2.12,2.055,1.993,1.914,1.847,1.791,1.754,1.718,1.686];
    for(const d of [-1,1])for(let j=0;j<49;j++){
      const t=(j+r())/49,z=-1.123+t*.546,len=.171+r()*.155,drift=.019+r()*.063;
      ribbon(u=>{
        const along=z+drift*u+.019*Math.sin(5*u+j)*u;
        const f=clamp((along+1.123)/.057,0,10.99),k=Math.floor(f);
        const crest=heights[k]+(heights[k+1]-heights[k])*(f-k);
        return [d*(.005+(.129+.069*t)*Math.sin(u*1.63)+.009*Math.sin(5*u+j)),
          crest-len*u*u+.012*Math.sin(Math.PI*u)+.005*Math.cos(j*1.3),along];
      },.006+r()*.012,[0,.26*d,d]);
    }
    for(let i=0;i<68;i++){
      const a=i*2.4,dx=Math.cos(a),dz=Math.sin(a),reach=.686+.241*r(),bend=r()-.5;
      ribbon(u=>[(.054+.057*u)*dx+.025*Math.sin(6*u+i)*u,
        1.18-reach*u,1.057+(.057+.029*u)*dz+.035*u+.125*bend*u*u
      ],.004+r()*.009,[-dz,0,dx]);
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
    geo.setIndex(ids);geo.computeVertexNormals();
    f.treatment('horseHair',()=>f.piece(trunk,geo,0x252022));geo.dispose();
    return p.length/3;
  }
  function create(T,f,limbs){
    const V=(x,y,z)=>new T.Vector3(x,y,z),sides=[-1,1];
    // Per-bone bind coordinates in model space. Decorations authored on the
    // bit and saddle share these frames with the deformed coat.
    const pivots=new Map();
    function pivot(name,x,y,z){
      const b=f.bone(name);pivots.set(b,V(x,y,z));return b;
    }
    const trunk=pivot('horse / barrel',0,0,0);
    const neck=pivot('horse / neck',0,1.447,-.614),head=pivot('horse / poll',0,2.01,-1.10);
    const dock=pivot('horse / dock',0,1.37,.893),tail=pivot('horse / tail',0,.92,1.075);
    const legs=[];
    for(const rear of [false,true])for(const d of sides){
      const x=(rear?.178:.155)*d,n=(rear?'hind':'fore')+' '+d+' / ';
      const rest=rear?[V(x,1.38,.627),V(x,.965,.455),V(x,.565,.736),V(x,.19,.699),V(x,0,.61)]:
        [V(x,1.312,-.737),V(x,.936,-.548),V(x,.532,-.632),V(x,.188,-.634),V(x,0,-.72)];
      const bind=(key,i)=>pivot(n+key,...rest[i].toArray());
      const axes=rest.slice(1).map((p,i)=>V().subVectors(p,rest[i]));
      const lengths=axes.map(p=>p.length());
      axes.forEach(p=>p.normalize());
      legs.push({d,rear,rest,axes,lengths,x,phase:0,plant:V(),outgoing:V(),contact:false,groundFrame:new T.Quaternion(),
        a:bind('muscle',0),b:bind('forearm',1),c:bind('cannon',2),hoof:bind('hoof',4)});
    }
    const shape=new T.BufferGeometry();
    shape.setAttribute('position',new T.BufferAttribute(position,3));shape.setAttribute('normal',new T.BufferAttribute(normal,3));
    shape.setIndex(new T.BufferAttribute(indices,1));
    // +Z model faces -Z in the valley. The paired sign change retains winding.
    f.treatment('horseHide',()=>f.piece(trunk,shape,0xffffff,[0,1.1512,-.232],[-1.22,1.30,-1.49]));
    shape.dispose();
    const coatCount=position.length/3+feathering(T,f,trunk);
    equipment(T,f,trunk,head,limbs);
    function bind(mesh){
      const skin=mesh.skeleton,attrs=mesh.geometry.attributes,v=attrs.position,ids=attrs.skinIndex,w=attrs.skinWeight;
      for(const [b,p] of pivots){
        const id=skin.bones.indexOf(b);b.userData.horseID=id;b.position.copy(p);
        skin.boneInverses[id].makeTranslation(-p.x,-p.y,-p.z);
      }
      const id=b=>b.userData.horseID,base=id(trunk);
      // Anatomical masks operate on the welded rest surface. Identical
      // positions receive identical weights across all UV islands.
      function pair(i,a,b,m){
        ids.setXYZW(i,id(a),id(b),0,0);w.setXYZW(i,1-m,m,0,0);
      }
      for(let i=0;i<coatCount;i++){
        const x=v.getX(i),y=v.getY(i),z=v.getZ(i);
        if(z>.947||i>=position.length/3&&z>0){
          if(y>1.12)pair(i,dock,trunk,ease(1.22,1.482,y));
          else pair(i,tail,dock,ease(.66,1.118,y));
          continue;
        }
        if(y>1.23&&z<-.206){
          const jaw=ease(1.024,1.152,-z);
          const n=ease(1.29,1.665,y)*ease(.209,.693,-z);
          ids.setXYZW(i,base,id(neck),id(head),0);w.setXYZW(i,1-n,n*(1-jaw),n*jaw,0);
          continue;
        }
        const rear=z>0,l=legs[(rear?2:0)+(x>0?1:0)];
        if(y<=.354)pair(i,l.hoof,l.c,ease(.131,.252,y));
        else if(y<=.732)pair(i,l.c,l.b,ease(l.rest[2].y-.083,l.rest[2].y+.083,y));
        else{
          const h=ease(l.rest[1].y-.116,l.rest[1].y+.144,y);
          const chest=rear?1:1-.86*ease(.715,.878,-z)*ease(.811,1.09,y);
          const leg=chest*(1-ease(.908,1.381,y))*(1-ease(.837,.974,y)*(1-ease(.025,.165,Math.abs(x))))*
            ease(rear?.304:.368,rear?.504:.567,Math.abs(z));
          ids.setXYZW(i,base,id(l.b),id(l.a),0);w.setXYZW(i,1-leg,leg*(1-h),leg*h,0);
        }
      }
      bindCoat(T,mesh);
    }
    const aim=V(),axis=V(),bend=V(),fetlock=V(),hoofPoint=V(),scenePoint=V();
    const inverse=new T.Quaternion(),planted=new T.Quaternion(),tmp=V(),up=V(),slope=V();
    function solve(start,end,signed,length,other,knee){
      // Fixed-length law-of-cosines solve. Fore carpi face forward, hocks
      // point back. The preceding joint bends the other way in each limb.
      axis.subVectors(end,start);
      const d=Math.max(.0001,axis.length());axis.multiplyScalar(1/d);
      bend.set(0,0,signed).addScaledVector(axis,-axis.z*signed);
      if(bend.lengthSq()<.001)bend.set(0,-signed,0);
      const a=(length*length-other*other+d*d)/(2*d);
      knee.copy(start).addScaledVector(axis,a).addScaledVector(bend.normalize(),Math.sqrt(Math.max(0,length*length-a*a)));
    }
    function rotate(b,endpoint,rest){
      b.quaternion.setFromUnitVectors(rest,aim.subVectors(endpoint,b.position).normalize());
    }
    function reach(l,swing,tuck){
      const {a,b,c,hoof,lengths,rest,rear,axes}=l;
      const A=a.position,B=b.position,C=c.position,D=fetlock;
      D.subVectors(rest[3],rest[4]).applyQuaternion(hoof.quaternion).add(hoof.position);
      const sweep=hoof.position.z-rest[4].z;
      A.copy(rest[0]).applyQuaternion(trunk.quaternion).add(trunk.position);
      // The scapula glides over the thorax instead of stretching the cannon.
      A.z+=clamp(sweep,-.68,.68)*(rear?.083:.241);
      const p=lengths[0],r=lengths[1],u=lengths[2];
      const extended=p+r+u-.011;
      let span=A.distanceTo(D);
      if(span>extended){
        A.lerp(D,1-extended/span);
        span=extended;
      }
      const flex=rear?.736+.69*swing+.92*tuck:.214+1.24*swing+1.94*tuck;
      const chord=clamp(Math.sqrt(r*r+u*u+2*r*u*Math.cos(flex)),
        Math.max(Math.abs(r-u),Math.abs(span-p))+.003,Math.min(r+u,span+p)-.003);
      solve(A,D,rear?-1:1,p,chord,B);
      solve(B,D,rear?1:-1,r,u,C);
      rotate(a,B,axes[0]);rotate(b,C,axes[1]);rotate(c,D,axes[2]);
    }
    function moveBranch(child,parent){
      child.position.subVectors(pivots.get(child),pivots.get(parent)).applyQuaternion(parent.quaternion).add(parent.position);
      child.quaternion.premultiply(parent.quaternion);
    }
    let tucked=0,trot=0,gallop=0,previousCycle=0,cycleBias=0,turnCycle=0;
    function pose(s,root,terrain,time,dt,ready,lean,speed,phase){
      const air=!s.grounded,fast=clamp(speed/14);
      const v=s.velocity,groundSpeed=v?Math.hypot(v.x,v.z):0;
      const turnRate=s.turnRate||0,pivot=air?0:(1-ease(.2,2.75,groundSpeed))*clamp(.72*Math.abs(turnRate));
      const motion=Math.max(clamp(speed/1.5),pivot*.71);
      const idle=speed<.025&&pivot<.04;
      // A collected pivot still needs alternating steps although its centre
      // of mass is stationary and the translational gait clock has stopped.
      if(!ready)turnCycle=0;
      if(pivot>.04)turnCycle=(turnCycle+dt*pivot*(.88+1.05*pivot))%1;
      phase+=turnCycle*tau;
      const gait=s.horseGait??(speed>8?3:speed>4?2:1);
      const follow=ready?1-Math.exp(-13*dt):1;
      trot+=((gait===2?1:0)-trot)*follow;
      gallop+=((gait===3?1:0)-gallop)*follow;
      const hz=groundSpeed<3?.78+.23*groundSpeed:groundSpeed<7?1.30+.083*groundSpeed:1.14+.067*groundSpeed;
      const length=speed/hz;
      const reverse=v&&v.x*Math.sin(s.heading||0)-v.z*Math.cos(s.heading||0)<-.02?-1:1;
      // Reduce duty factor with speed. During the stance interval local
      // displacement is speed / cadence, then an absolute world lock handles
      // acceleration, turns, drift and ground curvature.
      // Collect the stride during the trot/canter change: both ipsilateral
      // shoes pass under the belly then and must not overlap.
      const footprint=1.236-.194*ease(5,6.2,speed)*(1-ease(12,14,speed));
      const duty=clamp(Math.min(.635-.23*trot-.394*gallop,footprint/Math.max(.1,length)),.135,.65);
      const amp=.5*length*duty;
      const fall=v?.y??0,airtime=s.airtime??0;
      const ground=terrain?.getHeight;
      const above=air&&ground?Math.max(0,s.position.y-ground(s.position.x,s.position.z)):Infinity;
      const rise=air?ease(0,.24,airtime):0;
      tucked=rise*(fall<0?ease(0,.34,above/Math.max(.1,-fall)):1);
      // Mid-flight, when all four legs are tucked, retime the landing to
      // meet the ground on the leading foreleg instead of a frozen takeoff.
      if(!ready)cycleBias=0;
      const align=air&&airtime>.326&&tucked>.994;
      if(align)cycleBias=.25+.25*trot+.106*gallop-phase/tau;
      phase+=cycleBias*tau;
      const wave=phase/tau,advance=(wave-previousCycle+2)%1;
      previousCycle=wave;
      const bob=motion*(1-tucked)*((1-trot)*(.017+.034*gallop)*Math.sin(phase+.17)+trot*.031*Math.sin(phase*2+.4));
      const load=Math.min(.9,(s.impact||0)*.68+.23*(s.charge||0));
      trunk.position.set(0,bob+.004*Math.sin(2.5*time)-.079*load,.014*Math.cos(phase)*motion);
      trunk.rotation.set((.043*gallop*Math.cos(phase)-.019*trot*Math.sin(2*phase))*(1-tucked),0,-.11*lean);
      neck.rotation.set(.019*Math.sin(time*1.75)+motion*.062*Math.cos(phase)-.143*fast-.208*tucked,-.37*lean,.024*Math.cos(phase)*motion);
      moveBranch(neck,trunk);
      head.rotation.set(-.073-.063*motion*Math.cos(phase-.5)-.167*tucked,.038*Math.sin(time*1.16),-.022*Math.sin(time*1.83));
      moveBranch(head,neck);
      dock.rotation.set(-.09-.41*fast-.21*tucked+.051*Math.sin(phase),-.17*Math.sin(time*2.2),.156*Math.cos(time*2.5));
      moveBranch(dock,trunk);
      tail.rotation.set(-.14*fast+.091*Math.cos(phase-.4),.11*Math.sin(time*2.11),.19*Math.cos(time*2.5-.87));
      moveBranch(tail,dock);
      inverse.copy(root.quaternion).invert();
      for(const l of legs){
        const {rear,d,rest,hoof}=l;
        const side=d<0?0:1;
        // Four-beat walk, diagonal two-beat trot, then a collected gallop
        // with sequential hind/fore touchdown and a distinct suspension.
        const lag=(rear?0:.25+.25*trot+.106*gallop)+side*(.5-.354*gallop);
        const wanted=(wave-lag+2)%1;
        if(!ready||align||(!idle&&groundSpeed<.025&&pivot<.04)){l.phase=wanted;l.outgoing.set(0,0,0);l.contact=false}
        else{
          // Lock phase during stance and reconcile changes of gait only
          // during flight. This avoids a whole-stride pop at walk/trot/canter.
          l.phase=(l.phase+advance)%1;
          if(l.phase>duty){
            const diff=(wanted-l.phase+1.5)%1-.5,limit=advance*.34;
            l.phase=(l.phase+clamp(diff,-limit,limit)+1)%1;
          }
        }
        const wasPlanted=l.contact;
        if(wasPlanted){
          tmp.subVectors(l.plant,root.position).applyQuaternion(inverse);
          if(l.phase<=duty&&(Math.abs(tmp.z-rest[4].z)>.715||Math.abs(tmp.x-l.x)>.196))
            l.phase=duty+.001;
        }
        const t=l.phase,u=clamp((t-duty)/(1-duty));
        const arch=Math.sin(Math.PI*u),swing=idle?0:motion*Math.pow(arch,1.28);
        const extension=Math.sin(tau*u)*Math.exp(-4.45*arch)*length*(1-duty)/tau;
        const sweep=(t<duty?length*t-amp:amp*(1-2*ease(0,1,u))+extension)*reverse;
        const lateral=clamp(turnRate*rest[4].z*.5*duty/Math.max(hz,pivot*1.93),-.129,.129);
        const x=l.x+d*.025*swing+lateral*(t<=duty?2*t/duty-1:Math.cos(Math.PI*u));
        hoofPoint.set(x,0,rest[4].z+sweep);
        if(wasPlanted&&(t<=duty||idle)&&ready&&!air)hoofPoint.copy(tmp);
        else l.contact=false;
        if(wasPlanted&&!l.contact&&!air){
          l.outgoing.subVectors(tmp,hoofPoint).clampLength(0,.37);l.outgoing.y=0;
        }
        if(u>0)hoofPoint.addScaledVector(l.outgoing,1-ease(0,.38,u));
        else l.outgoing.set(0,0,0);
        if(!l.contact&&ground&&!air){
          scenePoint.copy(hoofPoint).applyQuaternion(root.quaternion).add(root.position);
          const h=ground(scenePoint.x,scenePoint.z);
          // Project vertically in world space. Adding world height in the
          // sloping body frame would slide the planted hoof down the hill.
          tmp.set(0,clamp(h-scenePoint.y,-.13,.13),0).applyQuaternion(inverse);
          hoofPoint.add(tmp);
        }
        if(!l.contact&&(t<=duty||idle)&&!air){
          l.plant.copy(hoofPoint).applyQuaternion(root.quaternion).add(root.position);
          l.groundFrame.copy(root.quaternion);
          if(terrain?.getNormal){
            up.set(0,1,0).applyQuaternion(root.quaternion);
            terrain.getNormal(l.plant.x,l.plant.z,slope);
            l.groundFrame.premultiply(planted.setFromUnitVectors(up,slope));
          }
          l.contact=true;
        }
        hoofPoint.y+=swing*(.177+fast*(rear?.117:.213));
        const fold=tucked*(rear?ease(.065,.325,airtime):1);
        const airborne=(rear?.352:.55)+.032*d;
        hoof.position.copy(hoofPoint).lerp(tmp.set(l.x+d*.029,airborne,(rear?.91:-.535)+d*.054),fold);
        hoof.rotation.set(-(.77+.39*fast)*swing*(1-fold)-(rear?.87:1.483)*fold,0,0);
        if(l.contact)hoof.quaternion.multiplyQuaternions(inverse,l.groundFrame);
        else if(ground&&!air&&u<.13){
          planted.multiplyQuaternions(inverse,l.groundFrame);
          hoof.quaternion.slerp(planted,1-ease(0,.13,u));
        }
        reach(l,swing*(1-fold),fold);
        hoof.userData.planted=l.contact;
      }
    }
    function followSeat(body,headBone,lean,speed,phase,s){
      const stride=clamp(speed/13);
      const fold=.07*(s.charge||0)+.063*(s.impact||0);
      phase+=(cycleBias+turnCycle)*tau;
      const rise=.025*trot*(1+Math.cos(phase+.61))+.028*stride*(1+Math.cos(phase))+.043*tucked;
      body.position.set(.046*lean,1.741-.26*fold+rise,.017-.082*stride);
      body.position.applyQuaternion(trunk.quaternion).add(trunk.position);
      body.rotation.set(-.117-.413*stride-.328*tucked-2*fold,-.09*lean,-.38*lean,'YXZ');
      headBone.rotation.set(-.064-.082*stride,-.25*lean,-.13*lean,'YXZ');
    }
    const bit=V(),mid=V(),prev=V();
    function seat(l,speed,hint,hand){
      const d=l.side;
      l.foot.position.set(d*.407,1.009+.05*tucked,-.068+.091*tucked).applyQuaternion(trunk.quaternion).add(trunk.position);
      l.foot.rotation.set(-.124,-d*.175,0);
      hint.set(d*1.18,0,-1);
      hand.set(d*.206,1.836-.062*tucked,-.418-.151*clamp(speed/12)-.191*tucked).applyQuaternion(trunk.quaternion).add(trunk.position);
    }
    function tack(l,hand,link){
      const d=l.side;
      bit.set(d*.095,1.788,-1.446).sub(pivots.get(head)).applyQuaternion(head.quaternion).add(head.position);
      prev.copy(bit);
      for(let i=0;i<l.reins.length;i++){
        const t=(i+1)/l.reins.length,h=Math.sin(Math.PI*t);
        mid.lerpVectors(bit,hand,t);
        mid.y-=h*(.093-.052*tucked);
        mid.x+=d*h*.087;
        link(l.reins[i],prev,mid);prev.copy(mid);
      }
      prev.set(0,.163,-.087).applyQuaternion(l.foot.quaternion).add(l.foot.position);
      mid.set(d*.303,1.439,-.163).applyQuaternion(trunk.quaternion).add(trunk.position);
      link(l.stirrup,prev,mid);
    }
    return {bind,pose,seat,tack,followSeat};
  }
  globalThis.ValleyHorse={ready,create};
})();
