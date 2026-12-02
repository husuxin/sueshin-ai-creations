// Small-scale figures and street furniture. Local +Z is the direction of travel.
window.addCampusLife=function(T,parent,{people=[],bikes=[],benches=[]}={}){
  const cube=new T.BoxGeometry(),ball=new T.SphereGeometry(1,14,10),tube=new T.CylinderGeometry(1,1,1,10);
  const wheel=new T.TorusGeometry(.319,.025,7,36),rim=new T.TorusGeometry(.298,.009,5,36);
  const steel=0x818c8a, rubber=0x282d2e, black=0x313535, wood=0x93644b;
  const shirts=[0x566e83,0xd0c5ad,0xa95545,0x445b54,0x64798d,0xc3b5a7,0xc59d65,0x54555f,0xe2ded1];
  const trousers=[0x3c464f,0x465462,0x544e46,0x77756a,0x555d66],skinTones=[0xbd8e76,0xbf957e,0xd9b397,0xd1a187];
  const hairTones=[0x262321,0x3b302a,0x262528],frames=[0x476b7d,0x547f75,0xbb964c,0x555c63,0x91605d];
  const materials=new Map(),bodyShapes=new Map(),yAxis=new T.Vector3(0,1,0);
  function createGroup(x,z,angle,floor=0){
    const p=new T.Group();p.position.set(x,floor,z);p.rotation.y=angle;parent.add(p);return p;
  }
  function part(g,geo,col,x,y,z){
    if(!materials.has(col))materials.set(col,new T.MeshStandardMaterial({color:col,roughness:col===steel?.46:.88,metalness:col===steel?.38:0}));
    const obj=new T.Mesh(geo,materials.get(col));obj.position.set(x,y,z);obj.castShadow=obj.receiveShadow=true;g.add(obj);return obj;
  }
  function box(g,c,x,y,z,w,h,d){const o=part(g,cube,c,x,y,z);o.scale.set(w,h,d);return o;}
  function oval(g,c,x,y,z,w,h,d){const o=part(g,ball,c,x,y,z);o.scale.set(w,h,d);return o;}
  function rod(g,col,a,b,r,thick=r){
    const v=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),length=v.length();
    const o=part(g,tube,col,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);
    o.scale.set(r,length,thick);o.quaternion.setFromUnitVectors(yAxis,v.normalize());return o;
  }
  // Profile rings keep the jaw, shoulder line and jacket hem distinct at street distance.
  function profile(name,rings){
    if(bodyShapes.has(name))return bodyShapes.get(name);
    const positions=[],idx=[],n=16;
    for(const [y,w,d,z] of rings)for(let i=0;i<n;i++){
      const t=i*Math.PI*2/n;positions.push(Math.cos(t)*w,y,z+Math.sin(t)*d);
    }
    for(let k=1;k<rings.length;k++)for(let i=0;i<n;i++){
      const a=(k-1)*n+i,b=(k-1)*n+(i+1)%n;
      idx.push(a,a+n,b,b,a+n,b+n);
    }
    const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(positions,3));geom.setIndex(idx);geom.computeVertexNormals();bodyShapes.set(name,geom);return geom;
  }
  const coat=profile('coat',[[0,.143,.086,0],[.045,.164,.104,0],[.18,.143,.101,.003],[.33,.178,.103,.01],[.399,.185,.094,0],[.436,.146,.082,-.003],[.456,.078,.061,.006]]);
  const head=profile('head',[[0,.025,.031,.018],[.017,.067,.065,.018],[.062,.085,.084,.013],[.135,.094,.087,.005],[.199,.088,.083,0],[.23,.061,.052,-.003],[.24,0,0,0]]);
  const cap=new T.SphereGeometry(1,16,10,0,Math.PI*2,0,Math.PI*.54);
  function limb(g,col,a,b,ra,rb){
    const v=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    const geo=profile('limb'+ra+'/'+rb,[[0,rb,rb,0],[.13,rb*1.035,rb,0],[.81,ra,ra,0],[1,ra*.93,ra*.93,0]]);
    const o=part(g,geo,col,...b);o.scale.y=v.length();o.quaternion.setFromUnitVectors(yAxis,v.negate().normalize());
  }
  function bicycle(g,seed){
    const col=frames[seed%frames.length];
    for(const z of [-.53,.53]){
      for(const [geo,c] of [[wheel,rubber],[rim,steel]])part(g,geo,c,0,.345,z).rotation.y=Math.PI/2;
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6;rod(g,steel,[(i%2?1:-1)*.032,.345,z],[0,.345+.294*Math.cos(a),z+.294*Math.sin(a)],.0032);
      }
    }
    const rear=[0,.344,-.53],hub=[0,.32,-.02],seat=[0,.82,-.18],stem=[0,.79,.35],front=[0,.345,.53];
    for(const [a,b,r] of [[rear,hub,.016],[rear,seat,.014],[hub,seat,.026],[hub,stem,.026],[stem,front,.020]])rod(g,col,a,b,r);
    rod(g,col,seat,[0,seed%2?.68:.48,.04],.024);rod(g,col,[0,seed%2?.68:.48,.04],stem,.022);
    rod(g,steel,seat,[0,.91,-.20],.016);
    oval(g,black,0,.916,-.20,.10,.03,.145);
    rod(g,steel,stem,[0,.967,.34],.016);rod(g,steel,[-.239,1.002,.31],[.239,1.002,.31],.014);
    for(const s of [-1,1]){
      rod(g,rubber,[s*.175,1.002,.31],[s*.243,1.002,.31],.023);
      rod(g,steel,[s*.055,.32,-.02],[s*.095,.32+s*.101,-.02+s*.062],.013);
      box(g,black,s*.126,.32+s*.101,-.02+s*.062,.092,.022,.052);
    }
    if(seed%3!==0){
      box(g,steel,0,.82,.53,.31,.015,.22);
      for(const x of [-.16,.16])for(const z of [.42,.61])rod(g,black,[x,.82,z],[x*1.06,1,z+.018],.009);
      for(const h of [.88,.94,1]){rod(g,black,[-.17,h,.64],[.17,h,.64],.008);for(const x of [-.17,.17])rod(g,black,[x,h,.427],[x,h,.64],.007);}
    }
  }
  function pivotParts(g,start,center){
    const children=g.children.slice(start),joint=new T.Group();
    joint.position.set(...center);g.add(joint);
    for(const o of children){o.position.sub(joint.position);joint.add(o);}
    return joint;
  }
  function person(g,pose,seed,moving){
    const sk=skinTones[seed%skinTones.length],hair=hairTones[seed%3],shirt=shirts[seed%shirts.length],pant=trousers[(seed*3+1)%trousers.length];
    const cycling=pose==='cycle',sitting=pose==='sit',walking=pose==='walk',seated=cycling||sitting;
    const hip=cycling?.97:sitting?.53:.924,lean=cycling?.28:sitting?.12:(seed%3-1)*.028;
    const body=new T.Group();g.add(body);body.position.set(0,hip-.062,cycling?-.18:sitting?-.008:0);body.rotation.x=lean;
    part(body,coat,shirt,0,0,0);oval(body,sk,0,.477,.004,.062,.066,.065);
    const face=new T.Group();body.add(face);face.position.set(0,.495,.012);face.rotation.y=cycling?0:(seed%5-2)*.1;
    part(face,head,sk,0,0,0);const scalp=part(face,cap,hair,0,.154,-.004);scalp.scale.set(.098,.092,.095);
    oval(face,hair,0,.126,-.055,.092,.081,.055);
    for(const sign of [-1,1]){
      oval(face,sk,sign*.09,.109,.002,.017,.031,.014);
      oval(face,0x443730,sign*.035,.123,.088,.012,.003,.004);
    }
    oval(face,sk,0,.096,.091,.016,.019,.014);
    if(seed%3===0){oval(face,hair,0,.103,-.099,.057,.061,.051);oval(face,hair,0,.035,-.111,.044,.075,.045);}
    if(seed%4!==2){
      oval(body,[0x4a4a4a,0x78614c,0x3e5663][seed%3],0,.222,-.109,.135,.155,.082);
      for(const side of [-1,1])rod(body,0x4a4945,[side*.104,.416,.055],[side*.103,.162,.083],.013);
    }
    for(const s of [-1,1]){
      const legStart=g.children.length;
      const z=cycling?-.18:0,ankle=[s*.103,cycling?.335+s*.10:.091,seated?(cycling?-.02+s*.065:.268):(walking?s*.15:s*.033)];
      const knee=[s*.108,seated?hip-.065:.48,(seated?(cycling?.15+s*.035:.283):walking?s*.12:.027)];
      const h=[s*.096,hip-.023,z];
      limb(g,pant,h,knee,.084,.063);limb(g,pant,knee,ankle,.065,.046);
      const shoe=seed%3===1?0x4c4541:0xbdbbb0;
      oval(g,shoe,ankle[0],ankle[1]-.029,ankle[2]+.045,.056,.047,.113);
      box(g,0x898b82,ankle[0],ankle[1]-.064,ankle[2]+.055,.097,.017,.168);
      if(moving){const leg=pivotParts(g,legStart,h);moving.push({joint:leg,side:s,amplitude:cycling?.11:.275});}
      const armIndex=g.children.length;
      const armStart=[s*.169,hip+.32,z+.048],elbow=[s*.202,hip+.125,z+(seated?.15:walking?-s*.068:.024)];
      const hand=cycling?[s*.207,1.011,.305]:sitting?[s*.122,hip+.043,.177]:[s*(seed%4===0?.143:.197),hip-(seed%4===0?-.069:.053),(walking?-s*.105:.047)+(seed%4===0?.095:0)];
      limb(g,shirt,armStart,elbow,.071,.049);limb(g,seed%3===0?sk:shirt,elbow,hand,.050,.033);oval(g,sk,...hand,.034,.047,.032);
      if(moving&&!cycling){const arm=pivotParts(g,armIndex,armStart);moving.push({joint:arm,side:s,amplitude:-.22});}
    }
  }
  for(const [x,z,angle,seed=0,floor=0] of benches){
    const g=createGroup(x,z,angle,floor);
    for(let i=0;i<5;i++)box(g,wood,0,.455,-.19+i*.093,1.72,.043,.075);
    for(let i=0;i<3;i++)box(g,wood,0,.615+i*.082,-.226-i*.016,1.72,.065,.036);
    for(const s of [-1,1]){
      box(g,black,s*.636,.253,-.012,.056,.392,.313);
      rod(g,black,[s*.636,.37,-.17],[s*.636,.81,-.253],.025);
      box(g,black,s*.636,.055,-.018,.113,.027,.39);
    }
  }
  for(const [x,z,angle,seed=0,floor=0] of bikes)bicycle(createGroup(x,z,angle,floor),seed);
  for(const [x,z,angle,pose,seed=0,floor=0,travel=0] of people){
    const g=createGroup(x,z,angle,floor),joints=travel>0?[]:null;
    if(pose==='cycle')bicycle(g,seed);
    const h=new T.Group();g.add(h);if(pose==='walk'||pose==='stand')h.scale.setScalar(.98+(seed%6)*.018);person(h,pose,seed,joints);
    if(!joints)continue;
    g.userData.dynamic=true;g.traverse(o=>{if(o.isMesh)o.castShadow=false;});
    const shade=new T.Mesh(new T.CircleGeometry(1,16),new T.MeshBasicMaterial({color:0x353c38,opacity:.16,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
    shade.rotation.x=-Math.PI/2;shade.scale.set(pose==='cycle'?.23:.16,pose==='cycle'?.82:.28,1);shade.position.y=.035;g.add(shade);
    const speed=pose==='cycle'?2.55:1.05,pass=travel/speed,turn=1.25,dx=Math.sin(angle),dz=Math.cos(angle);
    g.userData.moveAt=t=>{
      const period=pass+turn,clock=(t+seed*.17)%(2*period),reverse=clock>=period;
      const time=clock%period,along=Math.min(time/pass,1),fraction=reverse?1-along:along;
      const r=Math.max(0,(time-pass)/turn),ease=r*r*(3-2*r);
      g.position.set(x+dx*travel*fraction,floor,z+dz*travel*fraction);g.rotation.y=angle+Math.PI*((reverse?1:0)+ease);
      const gait=Math.sin(t*(pose==='cycle'?5.4:5.8)+seed)*(time<pass?1:0);
      for(const j of joints)j.joint.rotation.x=j.side*j.amplitude*gait;
      h.position.y=pose==='cycle'?0:Math.abs(gait)*.018;
    };
  }
};
