// Measured in the same world coordinates as the original ski valley.
(() => {
  'use strict';
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  const blend=(a,b,v)=>a+(b-a)*v;
  function ease(a,b,v){const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)}
  const guide=[
    [-5,-115],[-5,-180],[-5,-247],[-26,-322],[-12,-372],[26,-435],
    [32,-479],[-8,-536],[-18,-575],[7,-640],[8,-706]
  ].map(([x,z])=>({x,z}));
  const forestGuide=[
    [-96,238],[-114,169],[-60,113],[51,45],[67,6],[12,-54],
    [-75,-117],[-75,-169],[-136,-215],[-137,-229],[-137,-281],[-211,-328],
    [-248,-366],[-225,-404],[-172,-445],[-113,-478],[-71,-509],[-18,-575]
  ].map(([x,z])=>({x,z}));
  function centreline(guide,z){
    if(z>=guide[0].z)return guide[0].x;
    for(let i=1;i<guide.length;i++){
      const a=guide[i-1],b=guide[i];
      if(z>=b.z)return blend(a.x,b.x,ease(a.z,b.z,z));
    }
    return guide[guide.length-1].x;
  }
  const trailX=z=>centreline(guide,z),forestX=z=>centreline(forestGuide,z);
  const forestSpawn={...forestGuide[2],heading:.96};
  const bridge={x:-75,z:-143,width:5.8,length:42};
  const secondBowl={x:205,z:-842,rx:23,rz:29,depth:5.25};
  const bowl={x:59,z:-803,rx:19,rz:25,depth:4.35};
  function bowlRadius(x,z,b=bowl){
    const u=(z-b.z)/b.rz;
    return Math.hypot((x-b.x-2.5*Math.sin(u*2.8))/(b.rx*(1+.12*u)),u);
  }
  const floor=z=>22.8+.008*(z+800);
  const bikeSpawn={x:-5,z:-180,heading:0},skateSpawn={x:8,z:-706,heading:0};
  const jumps=[
    {x:-5,z:-245,width:5.4,length:14.4,height:3.95,heading:0},
    {x:26,z:-435,width:4.1,length:12.2,height:3.0,heading:.30},
    {x:-137,z:-239,width:6.0,length:13.0,height:2.8,heading:0,name:'松针双连 · 上台'},
    {x:-137,z:-275,width:6.0,length:12.0,height:3.15,heading:0,name:'松针双连 · 下台'}
  ];
  const berms=[{z:-317,side:-1,span:37,path:trailX},{z:-473,side:1,span:30,path:trailX},{z:-568,side:-1,span:27,path:trailX},
    {z:36,side:-1,span:27,path:forestX},{z:-132,side:1,span:23,path:forestX},{z:-364,side:-1,span:25,path:forestX},
    {z:-475,side:1,span:21,path:forestX}];
  const stairs={x:29,z:-755,width:8.2,rise:.18,going:.72,count:8};
  const blocks=[
    {x:-12,z:-729,w:9,d:14,h:4.8,style:2},
    {x:30,z:-723,w:10,d:10,h:4.2,style:0},
    {x:-39,z:-748,w:18,d:30,h:7.7,style:0},
    {x:-40,z:-796,w:18,d:34,h:9.2,style:1},
    {x:-31,z:-849,w:23,d:29,h:7.4,style:2},
    {x:121,z:-759,w:22,d:30,h:7.9,style:1},
    {x:119,z:-810,w:21,d:32,h:6.8,style:0},
    {x:71,z:-869,w:37,d:16,h:7.2,style:2},
    {x:13,z:-878,w:40,d:16,h:10.5,style:1}
  ];
  function row(z){
    return {road:trailX(z), forest:forestX(z), forestFade:ease(245,204,z)*(1-ease(-540,-580,z)),fade:ease(-104,-188,z)*(1-ease(-666,-713,z)),town:ease(-626,-709,z)*(1-ease(-882,-960,z))};
  }
  function shape(x,z,h,r,original,seed){
    if(z>245)return {h,id:original};
    const offset=x-r.road,road=1-ease(8,18,Math.abs(offset));
    const oldTown=r.town*(1-ease(83,122,Math.abs(x-40)));
    const annex=ease(99,145,x)*(1-ease(311,348,x))*ease(-631,-695,z)*(1-ease(-922,-978,z));
    const plain=Math.max(oldTown,annex);
    const frost=ease(-115,-345,z+seed*25)*ease(245,110,h+seed*22);
    const trees=frost*(1-ease(185,345,Math.abs(x-r.road)));
    let id=original;
    if(road*r.fade>.18||trees>.30)id=3;
    if(r.forestFade>0){
      const across=x-r.forest;
      if(Math.abs(across)<30){
        const corridor=(1-ease(5.8,28,Math.abs(across)))*r.forestFade*r.treeLine;
        // Drain the bluff along a continuous engineered grade. The approach
        // joins the original piste at the upper end and the timber trail below.
        const grade=r.floor+3.4*Math.sin((z+113)*.005);
        h=blend(h,grade+.0085*across*across,corridor*.97);
        if(corridor>.22&&(original!==0||z<145&&Math.abs(x-r.skiFork)>25||z< -130))id=3;
        h-=1.37*Math.exp(-(((z-bridge.z)/5.2)**2))*corridor;
      }
    }
    if(r.fade>0&&Math.abs(offset)<23){
      const crossing=Math.abs(z+372+(x+12)*.28);
      h-=.58*(1-ease(1.9,9,crossing))*r.fade*road;
    }
    for(const berm of berms){
      if(Math.abs(z-berm.z)>berm.span*2.8)continue;
      const road=berm.path===trailX?r.road:r.forest;
      const side=(x-road)*berm.side;
      if(side<0||side>20)continue;
      h+=3.15*Math.exp(-(((side-8)/3.7)**2)-(((z-berm.z)/berm.span)**2));
    }
    if(plain>0){
      h=blend(h,floor(z),plain);
      if(plain>.57)id=4;
      // Two skateable civic terraces feed a deep second pool in the east yard.
      const upper=ease(124,152,x)*ease(-709,-739,z)*(1-ease(-768,-791,z))*(1-ease(236,261,x));
      const lower=ease(137,155,x)*ease(-830,-858,z)*(1-ease(-912,-930,z));
      const spine=2.65*Math.exp(-(((x-277-(z+824)*.16)/6.8)**2))*(1-ease(19,31,Math.abs(z+824)));
      const hip=2.16*Math.exp(-(((x-295)/11)**2)-(((z+854)/7.8)**2));
      h+=annex*(3.05*upper+1.24*lower+spine+hip);
      const east=bowlRadius(x,z,secondBowl);
      if(east<1)h-=secondBowl.depth*(1-ease(.38,1,east))*annex;
      const rad=bowlRadius(x,z);
      if(rad<1.25){
        // A wide flat bottom blends into concave transitions, then levels at the coping.
        const wall=ease(.46,1,rad);
        h-=bowl.depth*(1-wall);
      }
    }
    return {h,id};
  }
  function woodRise(j,x,z){
    const dx=x-j.x,dz=z-j.z,along=dx*Math.sin(j.heading)-dz*Math.cos(j.heading);
    const lateral=dx*Math.cos(j.heading)+dz*Math.sin(j.heading);
    if(Math.abs(lateral)>j.width/2||along>0||along< -j.length)return 0;
    const t=(along+j.length)/j.length;
    return j.height*(.20*t+.80*t*t);
  }
  function bridgeRise(x,z){
    if(Math.abs(x-bridge.x)>bridge.width*.5)return 0;
    const along=Math.abs(z-bridge.z);
    if(along>=bridge.length*.5)return 0;
    return 1.74*(1-ease(8,bridge.length*.5,along))+1.37*Math.exp(-((along/5.2)**2));
  }
  function stepRise(x,z){
    if(Math.abs(x-stairs.x)>stairs.width/2)return 0;
    const distance=z-stairs.z;
    if(distance<0||distance>18)return 0;
    const height=stairs.count*stairs.rise;
    if(distance>=11)return height*(1-ease(11,18,distance));
    return Math.min(stairs.count,Math.floor(distance/stairs.going)+1)*stairs.rise;
  }
  function rail(id,points){
    const steps=96,lens=[0];
    function point(t,out){
      const v=clamp(t,0,1)*(points.length-1),i=Math.min(Math.floor(v),points.length-2),u=v-i;
      const a=points[Math.max(i-1,0)],b=points[i],c=points[i+1],d=points[Math.min(i+2,points.length-1)];
      for(const key of ['x','y','z']){
        const p0=a[key],p1=b[key],p2=c[key],p3=d[key],k1=.5*(p2-p0),k2=.5*(p3-p1);
        out[key]=((2*p1-2*p2+k1+k2)*u*u+(-3*p1+3*p2-2*k1-k2)*u+k1)*u+p1;
      }
      return out;
    }
    let last=point(0,{});
    for(let i=1;i<=steps;i++){
      const p=point(i/steps,{});
      lens.push(lens[i-1]+Math.hypot(p.x-last.x,p.y-last.y,p.z-last.z));last=p;
    }
    const length=lens[steps];
    function sample(t,out={}){
      const d=clamp(t,0,1)*length;let lo=0,hi=steps;
      while(hi-lo>1){const m=(lo+hi)>>1;if(lens[m]<d)lo=m;else hi=m;}
      return point((lo+(d-lens[lo])/(lens[hi]-lens[lo]))/steps,out);
    }
    const a={},b={};
    function tangent(t,out={}){
      sample(t-.00025,a);sample(t+.00025,b);
      const n=Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)||1;
      out.x=(b.x-a.x)/n;out.y=(b.y-a.y)/n;out.z=(b.z-a.z)/n;return out;
    }
    return {id,points,length,sample,tangent};
  }
  function bind(terrain){
    const railData=[
      ['yard-line',[[8,-720,.46],[8,-727,.49],[8.25,-734,.50],[8.65,-740,.47]]],
      ['stair-rail',[[28,-746,.57],[28,-749.5,.57],[28,-752,.57],[28,-755,.67],[28,-758,.56]]],
      ['pool-ledge',[[51,-770,.41],[58,-771,.42],[64,-773,.39],[68,-777,.37]]],
      ['yard-link',[[8.9,-743,.42],[8.75,-752,.47],[9,-760,.46],[9.5,-766,.40]]],
      ['upper-promenade',[[168,-741,.67],[168,-750,.69],[168,-759,.67],[168,-766,.66]]],
      ['underpass-rail',[[168,-772,.58],[168,-781,.59],[168.3,-788,.59],[169,-795,.61]]],
      ['quayside-ledge',[[211,-881,.50],[220,-880,.51],[230,-878,.51],[237,-874,.53]]],
      ['pavilion-rail',[[289,-765,.49],[289,-774,.53],[288.5,-782,.57],[287,-790,.49]]]
    ];
    function rideHeight(x,z){
      let raised=bridgeRise(x,z);
      if(z< -215&&z> -447)for(const j of jumps)raised=Math.max(raised,woodRise(j,x,z));
      if(z< -733&&z> -756)raised=Math.max(raised,stepRise(x,z));
      return terrain.getHeight(x,z)+raised;
    }
    function rideNormal(x,z,out={}){
      if(!bridgeRise(x,z)&&!(z< -215&&z> -447&&jumps.some(j=>woodRise(j,x,z)>0))&&!(z< -733&&z> -756&&stepRise(x,z)>0))return terrain.getContactNormal(x,z,out);
      const e=.11,dx=(rideHeight(x+e,z)-rideHeight(x-e,z))/(2*e),dz=(rideHeight(x,z+e)-rideHeight(x,z-e))/(2*e);
      // The ledge at the edge of a plywood lip releases contact; its top normal
      // follows the last plank instead of pointing into the vertical drop.
      const j=jumps.find(r=>woodRise(r,x,z)>0);
      if(j){const n=terrain.getContactNormal(x,z,out);
        const along=(x-j.x)*Math.sin(j.heading)-(z-j.z)*Math.cos(j.heading);
        const tangent=j.height*(.2+1.6*(along+j.length)/j.length)/j.length;
        const sx=-n.x/n.y+tangent*Math.sin(j.heading),sz=-n.z/n.y-tangent*Math.cos(j.heading);
        const iy=1/Math.hypot(sx,1,sz);out.x=-sx*iy;out.y=iy;out.z=-sz*iy;return out;}
      const iy=1/Math.hypot(dx,1,dz);out.x=-dx*iy;out.y=iy;out.z=-dz*iy;return out;
    }
    const rails=railData.map(([id,p])=>rail(id,p.map(([x,z,h])=>({x,z,y:rideHeight(x,z)+h}))));
    const snowRails=[
      {id:'summit-box',kind:'box',width:1.6,top:.72,points:[[66,1211],[66,1203],[66,1194],[66,1187]]},
      {id:'summit-downrail',kind:'rail',width:.18,top:.91,points:[[66,1175],[66,1168],[66,1160],[66,1152]]}
    ].map(({id,kind,width,top,points})=>({...rail(id,points.map(([x,z])=>({x,z,y:terrain.getHeight(x,z)+top}))),kind,width}));
    function clearTrees(x,z){
      if(globalThis.ValleySurf?.water(x,z))return true;
      return (z<240&&z>-576&&Math.abs(x-forestX(z))<11)||(z< -660&&z>-960&&x>98&&x<342)||(z< -120&&z> -699&&Math.abs(x-trailX(z))<10)||(z< -660&&z> -933&&x> -78&&x<150);
    }
    // A single footprint plan drives the new shop meshes and collision. Keep
    // the road, stair approach, both bowls and the east transfer lane open.
    const townLots=[
      [43,-878,17,15,14],[103,-871,21,16,17],[128,-871,22,17,12],
      [153,-916,20,15,13],[177,-916,23,16,17],[210,-917,36,17,22],
      [245,-915,23,17,14],[272,-916,28,18,18],[300,-915,22,17,12],
      [304,-709,16,17,12],[282,-710,23,18,16],[252,-702,26,14,13],
      [221,-701,24,16,10],[198,-700,19,14,14],[145,-697,20,14,16],
      [117,-695,28,17,12],[88,-698,24,16,16],[65,-698,19,12,12],
      [-45,-715,21,19,12],[-71,-751,16,24,19],[-72,-784,16,28,18],
      [-66,-829,13,22,14],[-64,-865,13,21,19],[-20,-879,21,14,15],
      [-37,-909,18,10,12],[-12,-913,17,10,14],[12,-917,16,10,13],
      [63,-916,21,10,11],[86,-910,14,10,14]
    ].map(([x,z,w,d,h])=>({x,z,w,d,h,base:terrain.getHeight(x,z)}));
    const chalet={x:-35.7,z:2754.4,w:12.2,d:10.4,h:9.45,base:terrain.getHeight(-35.7,2754.4)-.51};
    const alpine=[{...chalet,w:chalet.w*.87,d:chalet.d*.87}];
    const buildings=blocks.concat(townLots);
    function obstacles(s,from){
      const summit=Math.abs(s.position.z-chalet.z)<7;
      if(!summit&&(s.position.z> -682||s.position.z< -932))return;
      const p=s.position,v=s.velocity,pad=.45;
      for(const b of summit?alpine:buildings){
        const dx=p.x-b.x,dz=p.z-b.z,wx=b.w/2+pad,wz=b.d/2+pad;
        if(Math.abs(dx)>=wx||Math.abs(dz)>=wz||p.y>(b.base??floor(p.z))+b.h+2.2)continue;
        if(Math.abs(from.x-b.x)>=wx||wx-Math.abs(dx)<wz-Math.abs(dz)){
          const sign=Math.sign(from.x-b.x)||1;p.x=b.x+sign*wx;if(v.x*sign<0)v.x*= -.12;
        }else{const sign=Math.sign(from.z-b.z)||1;p.z=b.z+sign*wz;if(v.z*sign<0)v.z*= -.12;}
        if(s.grounded)p.y=rideHeight(p.x,p.z);
      }
    }
    return {townLots,chalet,bikeSpawn,skateSpawn,forestSpawn,forestGuide,forestX,trailX,guide,bowl,secondBowl,rails,snowRails,jumps,bridge,halfpipe:terrain.halfpipe,stairs,rideHeight,rideNormal,
      resolveObstacle:obstacles,clearTrees,isFord:(x,z)=>Math.abs(z+372+(x+12)*.28)<3.0&&Math.abs(x+12)<18};
  }
  function create(T,terrain,scene,atmosphere){
    const park=terrain.park,group=new T.Group();scene.add(group);
    let seed=420113;
    function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
    const batches=new Map(),o=new T.Object3D(),up=new T.Vector3(0,1,0),dir=new T.Vector3();
    function finish(m){atmosphere.applyMaterial(m);return m}
    function std(opts={}){return finish(new T.MeshStandardMaterial({roughness:.82,...opts}))}
    const stone=std(),metal=std({roughness:.47,metalness:.46}),railMetal=std({roughness:.30,metalness:.57}),
      glass=std({roughness:.32,metalness:.22,emissive:0x413a24,emissiveIntensity:.31}),
      leaves=std({roughness:.96}),water=std({color:0x5c897c,transparent:true,opacity:.62,depthWrite:false,roughness:.19,metalness:.21});
    const boxGeo=new T.BoxGeometry(1,1,1),rodGeo=new T.CylinderGeometry(1,1,1,8),
      rockGeo=new T.IcosahedronGeometry(1,0),crownGeo=new T.IcosahedronGeometry(1,1);
    function timberMaterial(){
      const mat=new T.MeshStandardMaterial({roughness:.86});
      mat.onBeforeCompile=s=>{
        s.vertexShader='varying vec3 woodWorld;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
          woodWorld=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;`);
        s.fragmentShader='varying vec3 woodWorld;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
          vec2 f=woodWorld.xz;float strip=f.x*.96+f.y*.83;float joint=abs(fract(strip*4.8)-.5);
          float coarse=sin(strip*17.+.9*sin(woodWorld.y*.95+strip*.9));
          float grain=sin(strip*118.+2.2*coarse+woodWorld.y*2.);
          diffuseColor.rgb*=.96+.105*coarse+.065*grain*(1.-smoothstep(.3,2.,fwidth(strip)*118.));
          diffuseColor.rgb*=mix(.73,1.,smoothstep(.008,.06+fwidth(strip)*2.,joint));`);
      };
      mat.customProgramCacheKey=()=>'park-grain-1';return finish(mat);
    }
    const wood=timberMaterial();
    function place(g,m,color,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0){
      o.position.set(x,y,z);o.rotation.set(rx,ry,rz,'YXZ');o.scale.set(sx,sy,sz);o.updateMatrix();
      add(g,m,color,o.matrix);
    }
    function add(g,m,color,matrix){
      const z=matrix.elements[14];
      // Give the terrain park, timber trail and plaza separate culling volumes.
      const district=z>500?'park':z> -645?'timber':'town';
      const key=g.uuid+m.uuid+district;
      if(!batches.has(key))batches.set(key,{g,m,entries:[]});
      batches.get(key).entries.push({matrix:matrix.clone(),color:new T.Color(color)});
    }
    const box=(m,c,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>place(boxGeo,m,c,x,y,z,w,h,d,rx,ry,rz);
    function rod(a,b,r,m,c,geometry=rodGeo){
      dir.set(b.x-a.x,b.y-a.y,b.z-a.z);const len=dir.length();if(len<.001)return;
      o.position.set((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);
      o.quaternion.setFromUnitVectors(up,dir.multiplyScalar(1/len));o.scale.set(r,len,r);o.updateMatrix();add(geometry,m,c,o.matrix);
    }
    const P=(x,y,z)=>({x,y,z}),ground=(x,z)=>terrain.getHeight(x,z);
    // Wayfinding is painted on enamel blades and on the mill's own gable.
    function sign(text,x,y,z,w,h,bg,fg,sub,angle=0){
      const c=document.createElement('canvas');c.width=768;c.height=192;
      const ctx=c.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,c.width,c.height);
      ctx.fillStyle=fg;ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.font='600 76px system-ui';ctx.fillText(text,384,sub?75:96,715);
      if(sub){ctx.font='500 34px system-ui';ctx.fillText(sub,384,145,710)}
      const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
      const panel=new T.Mesh(new T.PlaneGeometry(w,h),std({map:tex,side:T.DoubleSide}));
      panel.position.set(x,y,z);panel.rotation.y=angle;group.add(panel);
    }
    function trailPost(x,z,label,sub,angle=0){
      const y=ground(x,z);
      box(wood,'#685443',x,y+1.6,z,.19,3.2,.19);
      box(wood,'#685443',x+1.65,y+1.6,z,.19,3.2,.19);
      box(metal,'#4a5c50',x+.825,y+2.68,z,2.28,.82,.15,0,angle);
      sign(label,x+.825,y+2.68,z+.087,2.24,.79,'#364c40','#efe5c9',sub,angle);
    }
    trailPost(5.5,-169,'松针林道','TIMBER TRAIL  ↓');
    trailPost(19,-687,'锯木场街区','SAWMILL YARD  ↓');
    function jumpWorld(j,d,v){
      return {x:j.x+Math.sin(j.heading)*d+Math.cos(j.heading)*v,
        z:j.z-Math.cos(j.heading)*d+Math.sin(j.heading)*v};
    }
    for(const j of jumps){
      const deck=(d,v)=>{const p=jumpWorld(j,d,v);return P(p.x,ground(p.x,p.z)+j.height*(.2*((d+j.length)/j.length)+.8*((d+j.length)/j.length)**2),p.z)};
      // Cross planks follow both the actual grade and the curved take-off profile.
      const n=Math.ceil(j.length/.29),plank=j.length/n;
      for(let i=0;i<n;i++){
        const d=-j.length+(i+.5)*plank,p=deck(d,0),a=deck(d-plank/2,0),b=deck(d+plank/2,0);
        const angle=Math.atan2(b.y-a.y,plank);
        box(wood,i%5===1?'#af906d':i%3?'#b79a79':'#927a61',p.x,p.y-.04,p.z,j.width,.087,Math.hypot(plank,b.y-a.y)-.022,angle,j.heading);
      }
      for(const side of [-1,1]){
        const lane=side*(j.width*.5-.15);
        for(let i=0;i<5;i++){
          const d=-j.length*(1-i/4),p=deck(d,lane),g=ground(p.x,p.z);
          rod(P(p.x,g-.09,p.z),p,.105,wood,'#65543e');
          if(i){const a=deck(d-j.length/4,lane);rod(a,p,.13,wood,'#68503b');
            rod(P(a.x,ground(a.x,a.z),a.z),p,.075,wood,'#80694d');}
        }
        const flag=deck(0,lane*1.15);box(metal,'#db8d38',flag.x,flag.y-.006,flag.z,.10,.035,.82,.24,j.heading);
      }
    }
    // Hand-laid retaining courses sit on the outside of each engineered berm.
    for(const {z:cz,side,path} of berms){
      for(let j=0;j<8;j++){
        const z=cz-18+j*5,x=path(z)+side*10.4;
        const b=P(x,ground(x,z)-.13,z),z2=z+4.8,x2=path(z2)+side*10.4;
        const end=P(x2,ground(x2,z2)-.13,z2);
        for(let k=0;k<3;k++)rod(P(b.x,b.y+k*.21,b.z),P(end.x,end.y+k*.21,end.z),.136,wood,'#826348');
        rod(P(b.x,b.y-.2,b.z),P(b.x,b.y+.74,b.z),.11,wood,'#503f31');
      }
    }
    // The same deck height supplies tyre contacts, board tops and truss posts.
    for(let i=0;i<70;i++){
      const dz=(i+.5)/70*bridge.length-bridge.length/2,z=bridge.z+dz,y=park.rideHeight(bridge.x,z);
      const angle=-Math.atan2(park.rideHeight(bridge.x,z+.22)-park.rideHeight(bridge.x,z-.22),.44);
      box(wood,i%5?'#917754':'#a78b65',bridge.x,y-.07,z,bridge.width,.14,.61,angle);
    }
    for(const side of [-1,1]){
      const x=bridge.x+side*(bridge.width*.5-.12);
      for(let i=0;i<10;i++){
        const z=bridge.z-bridge.length*.5+i*bridge.length/9,y=park.rideHeight(x,z);
        rod(P(x,ground(x,z)-.35,z),P(x,y+.6,z),.075,wood,'#655744');
        if(i){const zz=z-bridge.length/9,yy=park.rideHeight(x,zz);
          rod(P(x,yy-.22,zz),P(x,y-.22,z),.13,wood,'#64523a');
          rod(P(x,yy+.52,zz),P(x,y+.52,z),.048,metal,'#645f54');}
      }
    }
    trailPost(-98,218,'子午林径','CAT TRACK   /   BIKES');
    trailPost(74,1220,'弧光公园','BOX   •   RAIL   •   PIPE');
    for(const r of park.snowRails){
      const n=Math.ceil(r.length/1.2);
      for(let i=0;i<n;i++){
        const a=r.sample(i/n),b=r.sample((i+1)/n);
        if(r.kind==='box'){
          const y=(a.y+b.y)/2,z=(a.z+b.z)/2,tilt=Math.atan2(b.y-a.y,Math.abs(b.z-a.z));
          box(metal,'#487985',a.x,y-.27,z,r.width,.50,Math.hypot(b.z-a.z,b.y-a.y)+.02,tilt);
          box(stone,'#e3e8db',a.x,y-.018,z,r.width,.046,Math.hypot(b.z-a.z,b.y-a.y)+.02,tilt);
        }else{
          rod(P(a.x,a.y-.085,a.z),P(b.x,b.y-.085,b.z),.09,railMetal,'#dd9c56');
          if(i%3===0)rod(P(a.x,ground(a.x,a.z),a.z),a,.081,metal,'#55808b');
        }
      }
    }
    const pipe=park.halfpipe;
    for(const side of [-1,1]){
      for(let i=0;i<30;i++){
        const x=pipe.x+side*pipe.halfWidth,z=pipe.z-pipe.length*.46+i*pipe.length*.92/30;
        const next=z+pipe.length*.92/30;
        rod(P(x,ground(x,z)+.031,z),P(x,ground(x,next)+.031,next),.12,stone,'#609cba');
        if(i%8===0){const px=x+side*2;
          rod(P(px,ground(px,z),z),P(px,ground(px,z)+1.6,z),.055,wood,'#bd925b');
          box(metal,'#4e96aa',px,ground(px,z)+1.38,z,.49,.35,.045);}
      }
    }
    // A shallow surface follows the stream bed through the riding corridor.
    const wavetime={value:0};water.onBeforeCompile=(old=>function(shader,renderer){
      old.call(this,shader,renderer);shader.uniforms.fordTime=wavetime;
      shader.vertexShader='varying vec3 streamPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nstreamPos=position;');
      shader.fragmentShader='uniform float fordTime;varying vec3 streamPos;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        float wake=sin(streamPos.z*16.+streamPos.x*3.2+fordTime*2.8+sin(streamPos.x*3.8+fordTime));
        diffuseColor.rgb+=vec3(.15,.18,.16)*pow(max(0.,wake),12.);`);
    })(water.onBeforeCompile);
    const wp=[],wi=[];
    for(let i=0;i<=34;i++){
      const x=-39+1.55*i,mid=-372-(x+12)*.28;
      for(let j=0;j<7;j++){
        const z=mid+(j/6-.5)*(5.7+.9*Math.sin(x*.33))+.32*Math.sin(x*.48);
        wp.push(x,ground(x,z)+.063,z);
        if(i&&j){const n=i*7+j;wi.push(n-8,n-7,n,n-8,n,n-1);}
      }
    }
    const wg=new T.BufferGeometry();wg.setAttribute('position',new T.Float32BufferAttribute(wp,3));wg.setIndex(wi);wg.computeVertexNormals();const creek=new T.Mesh(wg,water);creek.receiveShadow=true;group.add(creek);
    for(let i=0;i<290;i++){
      const x=-41+random()*57,z=-372-(x+12)*.28+(random()-.5)*12;
      const near=Math.abs(x-trailX(z))<5,s=.06+random()**2*(near?.18:.60);
      place(rockGeo,stone,['#62615b','#7d8075','#837866','#494d49'][i%4],x,ground(x,z)+s*.1,z,s*1.5,s*.60,s,random(),random()*6,random());
    }
    // Low-altitude understory, with the trail kept clear through its full width.
    for(let i=0;i<750;i++){
      const z=-145-random()*530,side=random()>.5?1:-1,x=trailX(z)+side*(9+random()*37);
      if(park.isFord(x,z))continue;
      const s=.13+random()*.45;
      place(crownGeo,leaves,['#677047','#6a6a42','#4c643e','#6e624b'][i%4],x,ground(x,z)+s*.30,z,s*1.5,s*.76,s,0,6*random());
    }
    const gableVertices=[],gableColors=[];
    const mill=ValleyArchitecture.factory(T,atmosphere);
    const siding=ValleyArchitecture.surface(T,atmosphere,'weathered_plank_siding',3.7);
    const masonry=ValleyArchitecture.surface(T,atmosphere,'concrete_wall_004',3.65);
    const tiles=ValleyArchitecture.surface(T,atmosphere,'grey_roof_tiles',3.25);
    for(const b of blocks){
      // The eastern loading yards occupy the old block footprints.
      if(b.x===30||b.z===-810)continue;
      const {x,z,w,d,h,style}=b,y=floor(z),wall=style===1?siding:masonry,
        c=['#bdb6a1','#ad8861','#996c54'][style],frame=style===2?'#495851':'#4a4d46';
      box(stone,'#858780',x,y+.42,z,w+.32,1.1,d+.32);
      box(wall,style===1?'#f8ead6':'#fff5e5',x,y+h*.5,z,w,h,d);
      const slope=.26;
      // A shallow folded steel roof, with bargeboards, gutters and ridge seam.
      const rise=w*.5*Math.tan(slope),sheet=w*.5/Math.cos(slope)+.68;
      for(const side of [-1,1]){
        box(tiles,style===2?'#e7cfc0':'#d4e4e5',x+side*w*.25,y+h+rise*.5,z,sheet,.25,d+1.5,0,0,-side*slope);
        rod(P(x+side*(w*.5+.48),y+h-.04,z-d*.5-.7),P(x+side*(w*.5+.48),y+h-.04,z+d*.5+.7),.11,metal,'#424e48');
        for(let zz=-d*.5;zz<d*.5+.1;zz+=2.3)rod(P(x,y+h+rise+.13,z+zz),P(x+side*(w*.5+.54),y+h-.03,z+zz),.048,metal,'#84908a');
      }
      rod(P(x,y+h+rise+.15,z-d*.5-.68),P(x,y+h+rise+.15,z+d*.5+.68),.125,metal,frame);
      // Gable infill masonry stays within the building footprint.
      for(const face of [-1,1]){
        const gz=z+face*d*.5;
        const pos=[x-w*.5,y+h,gz,x+w*.5,y+h,gz,x,y+h+rise,gz];
        const tint=new T.Color(c);gableVertices.push(...pos);
        for(let j=0;j<3;j++)gableColors.push(tint.r,tint.g,tint.b);
        box(metal,frame,x,y+h-.20,gz,w+.25,.3,.26);
        if(face===1&&(x===13||x===71))continue; // station and cafe use full glazed fronts
        for(let i=-1;i<=1;i++){
          box(metal,frame,x+i*w*.27,y+h*.69,gz+face*.08,w*.18,1.5,.15);
          box(glass,'#526861',x+i*w*.27,y+h*.69,gz+face*.17,w*.167,1.29,.07);
          box(metal,frame,x+i*w*.27,y+h*.69,gz+face*.23,.065,1.4,.08);
        }
      }
      // Inner-facing shopfront, canopy and clerestory glazing.
      const side=x<0?1:-1,fx=x+side*(w*.5+.08);
      const heritage=x===-31||x===-39||x===-40||x===121;
      if(heritage)mill(b,y,place);
      else for(let i=0;i<4;i++){
        const pz=z-d*.36+i*d*.24;
        box(metal,frame,fx,y+h*.67,pz,.16,1.7,d*.16);
        box(glass,'#5a726c',fx+side*.10,y+h*.67,pz,.075,1.48,d*.15);
        box(metal,frame,fx+side*.14,y+h*.67,pz,.12,1.6,.075);
      }
      if(z===-849)continue;
      box(metal,'#575f56',fx+side*.04,y+1.41,z,.14,2.8,5.8);
      for(let i=0;i<9;i++)box(metal,'#7d8070',fx+side*.13,y+.2+i*.28,z,.08,.06,5.65);
      box(metal,frame,fx+side*.9,y+3.17,z,1.9,.16,7.35,0,0,side*.065);
      for(const at of [-3,3]){const xx=fx+side*1.72;rod(P(xx,y,z+at),P(xx,y+3.15,z+at),.073,metal,frame)}
      if(style===1){box(stone,'#73695b',x-w*.24,y+h+1.1,z-d*.28,1.2,3.4,1.35);box(metal,frame,x-w*.24,y+h+2.84,z-d*.28,1.36,.16,1.53)}
    }
    const gables=new T.BufferGeometry();
    gables.setAttribute('position',new T.Float32BufferAttribute(gableVertices,3));
    gables.setAttribute('color',new T.Float32BufferAttribute(gableColors,3));gables.computeVertexNormals();
    const ends=new T.Mesh(gables,std({vertexColors:true,side:T.DoubleSide}));ends.castShadow=ends.receiveShadow=true;group.add(ends);
    // The near block houses the workshop and station office. Rusticated
    // plinths, shop glazing and shed awnings give the street a pedestrian scale.
    sign('SUESHIN',-12,floor(-722)+3.55,-721.90,6.4,.95,'#947858','#e6dfc4','BOARD WORKS');
    {
      const x=-12,z=-721.8;
      const base=floor(z);
      for(const side of [-1,1]){
        box(metal,'#48514a',x+side*2.3,base+1.54,z,2.1,1.64,.14);
        box(glass,'#5a716e',x+side*2.3,base+1.54,z+.09,1.92,1.45,.08);
        box(metal,'#5b625a',x+side*2.3,base+1.54,z+.15,.07,1.55,.08);
      }
      box(wood,'#514c40',x,base+1.15,z,1.38,2.3,.17);
      box(glass,'#647a72',x,base+1.55,z+.12,1.08,1.14,.06);
      box(metal,'#526056',x,base+2.64,z+.7,8.25,.14,1.5,-.10);
      box(stone,'#a5a594',x,base+.11,z+.86,8.65,.22,1.88);
    }
    for(let i=0;i<5;i++){
      const x=-29+i*6.2,z=-834,y=floor(z);
      rod(P(x,y,z),P(x,y+7.1,z),.12,metal,'#7b7565');
      rod(P(x,y+5.8,z),P(x+1.3,y+7.12,z),.095,metal,'#7a705e');
      rod(P(x,y+7.05,z-1.3),P(x,y+7.05,z+1.3),.10,metal,'#857859');
    }
    const tank=P(-46,floor(-824),-824);
    for(const dx of [-2.1,2.1])for(const dz of [-2.1,2.1]){
      rod(P(tank.x+dx*1.35,tank.y,tank.z+dz*1.35),P(tank.x+dx,tank.y+9.5,tank.z+dz),.18,metal,'#535b53');
      rod(P(tank.x-dx*1.2,tank.y+2.4,tank.z+dz*1.2),P(tank.x+dx,tank.y+9.5,tank.z+dz),.075,metal,'#727968');
    }
    place(rodGeo,metal,'#8c9787',tank.x,tank.y+11.3,tank.z,3.6,4.1,3.6);
    for(const h of [9.25,11.4,13.32])place(rodGeo,metal,'#65796d',tank.x,tank.y+h,tank.z,3.68,.13,3.68);
    // Board-formed concrete stairs with separate tread noses at their measured heights.
    for(let i=0;i<stairs.count;i++){
      const z=stairs.z+(i+.5)*stairs.going,top=(i+1)*stairs.rise;
      box(stone,'#a6a699',stairs.x,floor(z)+top*.5,z,stairs.width,top,stairs.going+.005);
      box(metal,'#8d9287',stairs.x,floor(z)+top-.03,z-stairs.going*.5+.03,stairs.width,.058,.062);
    }
    const high=stairs.rise*stairs.count;
    box(stone,'#adae9f',stairs.x,floor(stairs.z+8)+high/2,stairs.z+(stairs.count*stairs.going+11)/2,stairs.width,high,11-stairs.count*stairs.going);
    for(let i=0;i<28;i++){
      const z=stairs.z+11+(i+.5)*.25,h=stepRise(stairs.x,z);
      box(stone,'#adae9f',stairs.x,floor(z)+h*.5,z,stairs.width,h||.001,.251);
    }
    for(const r of park.rails){
      for(let i=0,n=Math.ceil(r.length/.75);i<n;i++){
        const a=r.sample(i/n),b=r.sample((i+1)/n);a.y-=.041;b.y-=.041;
        rod(a,b,.052,railMetal,r.id==='stair-rail'?'#c1b285':'#8eaba7');
      }
      for(let i=0,n=Math.ceil(r.length/3.7);i<=n;i++){
        const p=r.sample(i/n);rod(P(p.x,park.rideHeight(p.x,p.z),p.z),p,.041,metal,'#64716b');
        box(metal,'#686d62',p.x,park.rideHeight(p.x,p.z)+.018,p.z,.24,.04,.24);
      }
    }
    // A rounded steel coping follows the kidney-shaped pool rim.
    function coping(a){const u=Math.sin(a),x=bowl.x+2.5*Math.sin(u*2.8)+Math.cos(a)*bowl.rx*(1+.12*u),z=bowl.z+bowl.rz*u;return P(x,ground(x,z)+.047,z)}
    for(let i=0;i<110;i++)rod(coping(i/110*Math.PI*2),coping((i+1)/110*Math.PI*2),.079,railMetal,'#aab2a7');
    function quayEdge(a){
      const b=secondBowl,u=Math.sin(a);
      const x=b.x+2.5*Math.sin(u*2.8)+Math.cos(a)*b.rx*(1+.12*u),z=b.z+b.rz*u;
      return P(x,ground(x,z)+.035,z);
    }
    for(let i=0;i<96;i++)rod(quayEdge(i/96*Math.PI*2),quayEdge((i+1)/96*Math.PI*2),.072,railMetal,'#88a6af');
    for(const z of [-765,-870]){
      for(const x of [256,286,311]){
        const y=ground(x,z);
        rod(P(x,y,z),P(x,y+5.7,z),.088,metal,'#51655e');
        box(metal,'#475954',x,y+5.7,z,1.22,.16,.55);
        box(glass,'#e5d6aa',x,y+5.6,z,.98,.04,.44);
      }
    }
    // A shaded transit canopy closes the far side of the new skate esplanade.
    for(const x of [312.2,319.4])for(const z of [-795,-810,-825]){
      const y=ground(x,z);box(metal,'#527069',x,y+2.45,z,.25,4.9,.25);
    }
    box(wood,'#9b8f70',315.8,ground(315.8,-810)+4.94,-810,10,.34,33,-.009,0,.055);
    trailPost(145,-726,'河岸露台','UPPER PLAZA   /   TRANSITION');
    for(let i=0;i<9;i++){
      const x=146+i*12,z=-807;
      box(stone,'#c7bd9d',x,ground(x,z)+.23,z,3.4,.45,1.08);
    }
    function bench(x,z){
      const y=floor(z);
      for(const side of [-1,1]){
        const xx=x+side*1.13;box(stone,'#858b82',xx,y+.19,z,.28,.38,.69);
        rod(P(xx,y+.3,z-.14),P(xx,y+.93,z-.33),.044,metal,'#425950');
      }
      for(let i=0;i<4;i++)box(wood,'#b68b60',x,y+.43,z-.18+.13*i,3.1,.088,.106);
      for(let i=0;i<2;i++)box(wood,'#ae8058',x,y+.68+.14*i,z-.22-.04*i,3.1,.11,.075,-.17);
    }
    for(const [x,z] of [[-15,-736],[-17,-765],[-17,-796],[102,-781],[97,-835],[-12,-838],[31,-765]])bench(x,z);
    // Ribbed freight boxes have cast corner blocks, locking bars and door seals.
    const enamel=std({roughness:.72,metalness:.12});
    function container(x,z,length,paint,level=0){
      const y=floor(z)+level*2.62,w=2.48,h=2.59,iron='#586760',rim='#a3987c';
      box(enamel,paint,x,y+h/2,z,w,h,length);
      for(const side of [-1,1]){
        const edge=x+side*w*.5;
        for(let k=.3;k<length-.1;k+=.26)box(enamel,paint,edge,y+1.31,z-length*.5+k,.085,2.22,.075);
        for(const yy of [.09,h-.09])box(enamel,paint,edge,y+yy,z,.13,.16,length+.05);
        for(const end of [-1,1])for(const yy of [.10,h-.10])
          box(metal,rim,edge,y+yy,z+end*(length*.5-.07),.19,.20,.18);
        const doorZ=z+length*.5+.035,xx=x+side*.59;
        box(enamel,paint,xx,y+1.31,doorZ,1.13,2.29,.06);
        for(const off of [-.37,.37]){
          const cx=xx+off;rod(P(cx,y+.16,doorZ+.07),P(cx,y+2.45,doorZ+.07),.029,metal,iron);
          for(const cy of [.36,1.58,2.14])box(metal,rim,cx,y+cy,doorZ+.079,.14,.068,.094);
        }
        box(metal,iron,xx,y+.93,doorZ+.103,.56,.056,.12);
      }
    }
    // Slots fit inside the old station/loading blocks; the through line, street rail
    // and approaches to the stair set and slide bowl stay open.
    for(const [x,z,len,paint,level] of [[26.4,-723,9.4,'#4f827f',0],[29.18,-723,9.4,'#c28a45',0],
      [32.7,-723,9.4,'#986453',0],[29.18,-723,9.4,'#628982',1],[110.7,-809,12,'#99624c',0],
      [113.4,-809,12,'#527576',0],[110.7,-809,12,'#b69554',1],[127,-816,12,'#75847a',0]])container(x,z,len,paint,level);
    sign('MILL 07',29.18,floor(-718)+4.13,-718.22,1.87,.44,'#d1c49c','#324947');
    sign('PINE FREIGHT',25.09,floor(-723)+1.63,-724.9,3.8,.62,'#3e6260','#dfd5b7','SUESHIN  /  YARD 07',-Math.PI/2);
    // Cut ends and longitudinal bark grooves occupy different faces of each log.
    const logMat=new T.MeshStandardMaterial({roughness:.96});
    logMat.onBeforeCompile=s=>{
      s.vertexShader='varying vec3 logLocal;varying float logCut;\n'+s.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n logLocal=position;logCut=abs(normal.y);');
      s.fragmentShader='varying vec3 logLocal;varying float logCut;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        if(logCut>.85){
          vec2 p=logLocal.xz-vec2(.06,-.04);float a=atan(p.y,p.x);float r=length(p)+.024*sin(3.*a);
          float rings=sin(r*67.+.54*sin(a*4.)+.23*sin(r*19.));float aa=1.-smoothstep(.12,.45,fwidth(r)*67.);
          diffuseColor.rgb=vec3(.55,.365,.195)*(.88+.12*rings*aa)*(1.-.42*smoothstep(.92,1.,r));
        }else{
          float flute=abs(sin(atan(logLocal.x,logLocal.z)*19.+1.2*sin(logLocal.y*5.)));
          diffuseColor.rgb*=.64+.55*smoothstep(.025,.47,flute);
        }`);
    };
    logMat.customProgramCacheKey=()=>'yard-cedar-1';finish(logMat);
    const logGeo=new T.CylinderGeometry(1,1,1,14);
    function logPile(x,z,n){
      const y=floor(z),r=.33,spacing=.685;
      for(let h=0;h<n;h++)for(let i=0;i<n-h;i++){
        const xx=x+(i+.5*h-(n-1)*.5)*spacing,cy=y+.19+r+h*.585;
        const dz=random()*.40,rad=r*(.95+.06*random());
        rod(P(xx,cy,z-3.1+dz),P(xx+.045,cy,z+3.28+random()*.24),rad,logMat,['#725039','#815d40','#604d3b'][i%3],logGeo);
      }
      for(const zz of [-2.35,2.35])box(wood,'#624a37',x,y+.09,z+zz,n*spacing+.39,.18,.27);
    }
    logPile(-15,-741,5);logPile(-24.3,-752,4);logPile(115.8,-815,5);
    function crate(x,z,w,level=0){
      const y=floor(z)+level,d=w*.84,h=w*.86;
      box(wood,'#b5936d',x,y+h/2,z,w,h,d);
      for(const side of [-1,1]){
        const front=z+side*(d/2+.035);
        for(const xx of [-1,1])box(wood,'#876746',x+xx*(w/2-.06),y+h*.5,front,.124,h,.074);
        for(const yy of [.08,h-.08])box(wood,'#997753',x,y+yy,front,w,.13,.085);
        box(wood,'#d0af7c',x,y+h*.5,front+.018*side,Math.hypot(w,h)*.86,.12,.081,0,0,side*Math.atan2(h,w));
      }
    }
    crate(-6,-726.7,1.38);crate(-7.4,-727.3,1.52);crate(-7.4,-727.3,1.12,1.31);
    crate(34.7,-752,1.15);crate(35.3,-753.4,1.55);
    // This loading ramp leans against a crate outside the stair run-in.
    for(let i=0;i<12;i++)box(wood,i%3?'#ab8861':'#bea077',34.7,floor(-751)+.10+i*.066,-749.3-i*.23,1.50,.095,.24,.28);
    const barrierMat=new T.MeshStandardMaterial({roughness:.92});
    barrierMat.onBeforeCompile=s=>{
      s.vertexShader='varying vec3 barrierLocal;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbarrierLocal=position;');
      s.fragmentShader='varying vec3 barrierLocal;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        float belt=smoothstep(.45,.46,barrierLocal.y)*(1.-smoothstep(.83,.84,barrierLocal.y));
        float slash=sin((barrierLocal.x+barrierLocal.y*.61)*11.);
        vec3 paint=mix(vec3(.055,.065,.058),vec3(.77,.47,.105),smoothstep(-.09,.09,slash));
        diffuseColor.rgb=mix(diffuseColor.rgb,paint,belt*.88);`);
    };
    barrierMat.customProgramCacheKey=()=>'yard-hazard-1';finish(barrierMat);
    const section=new T.Shape();section.moveTo(-.42,0);section.lineTo(.42,0);section.lineTo(.42,.23);
    section.lineTo(.18,.64);section.lineTo(.15,.89);section.lineTo(-.15,.89);section.lineTo(-.18,.64);section.lineTo(-.42,.23);section.closePath();
    const jersey=new T.ExtrudeGeometry(section,{depth:2.95,bevelEnabled:false});jersey.translate(0,0,-2.95/2);jersey.rotateY(Math.PI/2);
    for(const [x,z,yaw] of [[19.6,-722,-.31],[23.6,-723,-.11],[-14,-747,.19],[37.5,-758,.55],
      [91,-772,-.55],[95,-774,-.26],[21,-844,-.15]])place(jersey,barrierMat,'#acafa2',x,floor(z),z,1,1,1,0,yaw);
    const fenceCanvas=document.createElement('canvas');fenceCanvas.width=fenceCanvas.height=128;
    const fc=fenceCanvas.getContext('2d');fc.strokeStyle='#a7b5ae';fc.lineWidth=5;fc.lineCap='round';
    for(const x of [-128,0,128]){
      fc.beginPath();fc.moveTo(x,0);fc.lineTo(x+128,128);fc.moveTo(x+128,0);fc.lineTo(x,128);fc.stroke();
    }
    const chain=new T.CanvasTexture(fenceCanvas);chain.wrapS=chain.wrapT=T.RepeatWrapping;chain.repeat.set(16,8);chain.colorSpace=T.SRGBColorSpace;chain.anisotropy=4;
    const meshFence=std({map:chain,alphaTest:.28,side:T.DoubleSide,roughness:.68}),panelGeo=new T.PlaneGeometry(1,1);
    function fence(ax,az,bx,bz){
      const length=Math.hypot(bx-ax,bz-az),count=Math.ceil(length/4.1),yaw=-Math.atan2(bz-az,bx-ax);
      for(let i=0;i<=count;i++){
        const x=blend(ax,bx,i/count),z=blend(az,bz,i/count),y=floor(z);
        rod(P(x,y,z),P(x,y+2.26,z),.052,metal,'#89998f');
        if(i===count)break;
        const nx=blend(ax,bx,(i+1)/count),nz=blend(az,bz,(i+1)/count),ny=floor(nz);
        rod(P(x,y+2.16,z),P(nx,ny+2.16,nz),.045,metal,'#8a9791');
        place(panelGeo,meshFence,'#bfc6ba',(x+nx)/2,(y+ny)/2+1.14,(z+nz)/2,length/count,2.04,1,0,yaw);
      }
    }
    fence(36,-721,36,-737);fence(36,-737,47,-737);fence(-20,-741,-21,-762);
    fence(95,-782,100,-816);fence(-13,-844,5,-849);
    const clothPos=[],clothPin=[],clothColor=[],clothIndex=[];
    function bunting(ax,az,bx,bz,height){
      const left=P(ax,floor(az)+height,az),right=P(bx,floor(bz)+height-.36,bz);
      const length=Math.hypot(bx-ax,bz-az),count=Math.round(length/.96);
      const line=t=>P(blend(ax,bx,t),blend(left.y,right.y,t)-2.7*t*(1-t),blend(az,bz,t));
      for(const p of [left,right])rod(P(p.x,floor(p.z),p.z),p,.055,metal,'#717b72');
      for(let i=0;i<8;i++)rod(line(i/8),line((i+1)/8),.015,metal,'#5b665f');
      for(let i=0;i<count;i++){
        const t=(i+.5)/count,a=line(t-.35/count),b=line(t+.35/count),p=line(t),n=clothPin.length;
        const tint=new T.Color(['#c46c38','#ede3c1','#277f84','#d3a249'][i%4]);
        clothPos.push(a.x,a.y,a.z,b.x,b.y,b.z,p.x,p.y-.26,p.z+.06,p.x,p.y-.64,p.z+.18);
        clothPin.push(0,0,.4,1);clothIndex.push(n,n+1,n+2,n,n+2,n+3,n+2,n+1,n+3);
        for(let j=0;j<4;j++)clothColor.push(tint.r,tint.g,tint.b);
      }
    }
    bunting(-6,-730,24,-736,5.8);bunting(32,-766,68,-758,5.2);bunting(-13,-835,13,-846,5.0);
    const clothGeo=new T.BufferGeometry();
    for(const [attribute,array,width] of [['position',clothPos,3],['color',clothColor,3],['freeEdge',clothPin,1]])
      clothGeo.setAttribute(attribute,new T.Float32BufferAttribute(array,width));
    clothGeo.setIndex(clothIndex);clothGeo.computeVertexNormals();
    const cloth=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.96});
    cloth.onBeforeCompile=s=>{
      s.uniforms.flagTime=wavetime;
      s.vertexShader='uniform float flagTime;attribute float freeEdge;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        float breeze=1.75*flagTime+position.x*.29+position.z*.18;
        transformed.x+=freeEdge*(.05+.065*sin(breeze));transformed.z+=freeEdge*(.075*sin(breeze+.6)+.037*sin(breeze*2.3));
        transformed.y+=freeEdge*.027*cos(breeze);`);
    };
    cloth.customProgramCacheKey=()=>'yard-bunting-1';finish(cloth);
    const pennants=new T.Mesh(clothGeo,cloth);pennants.name='Sawmill race bunting';pennants.receiveShadow=true;group.add(pennants);
    for(const [x,z] of [[-18,-740],[-17,-786],[101,-762],[100,-822],[-12,-849]]){
      const y=floor(z);rod(P(x,y,z),P(x,y+6.2,z),.105,metal,'#646e65');
      rod(P(x,y+6.1,z),P(x+1.7,y+6.45,z),.07,metal,'#646e65');
      box(metal,'#5c655d',x+1.62,y+6.43,z,.86,.15,.44);box(glass,'#ead7a1',x+1.62,y+6.34,z,.76,.04,.36);
    }
    for(const {g,m,entries} of batches.values()){
      const mesh=new T.InstancedMesh(g,m,entries.length);
      entries.forEach(({matrix,color},i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)});
      mesh.castShadow=mesh.receiveShadow=true;mesh.computeBoundingSphere();group.add(mesh);
    }
    group.name='松针速降林道与锯木场街区';
    return {update(s,dt){wavetime.value=(wavetime.value+dt)%4096}};
  }
  globalThis.ValleyParkland={row,shape,bind,create};
})();
