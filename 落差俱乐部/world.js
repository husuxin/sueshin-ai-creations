/* Original low-poly alpine terrain, trail furniture and camera for Drop Club. */
(function () {
  'use strict';
  const T = window.THREE;
  const TAU = Math.PI * 2;
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  const noise = (a,b=0) => { const n=Math.sin(a*127.13+b*307.19)*43758.5453; return n-Math.floor(n); };
  const palettes = {
    ski: { sky:['#237aa6','#8fc8db','#ffe0bc'], mist:'#b3cfda', road:'#ebf6fc', soil:['#cbdfe8','#eaf4f8','#d2e7ee'], tree:['#164655','#23616b','#3d7880'], deep:'#4a728a', mid:'#648293', stone:'#748598', paint:'#ef6040', line:'#216b88', grade:.138 },
    mtb: { sky:['#227a9e','#a9d6ca','#ffe3b3'], mist:'#b6cdc1', road:'#c99865', soil:['#70915b','#819b57','#a7a869'], tree:['#174a45','#285c4c','#416c50'], deep:'#72948c', mid:'#678c77', stone:'#918a74', paint:'#ff993e', line:'#127369', grade:.123 },
    skate: { sky:['#687dad','#e7b8b9','#ffe4bd'], mist:'#e2bfb5', road:'#c0b5b4', soil:['#a9ac98','#b7b5a3','#c9c2ae'], tree:['#346359','#457262','#6c8d65'], deep:'#9c9296', mid:'#999595', stone:'#9d969f', paint:'#f66748', line:'#327c88', grade:.071 }
  };
  const offsets = {ski:1.2,mtb:3.3,skate:5.2};
  function center(d, sport) {
    const p=offsets[sport];
    return 12*Math.sin(d*.012+p)+4.6*Math.sin(d*.027+p*.7);
  }
  function elevation(d,sport) {
    return -palettes[sport].grade*d+1.05*Math.sin(d*.036+offsets[sport]) + 1.5*Math.sin(d*.012);
  }
  function edgeHeight(a,d,sport) {
    const u=Math.max(0,Math.abs(a)-8);
    if (!u) return 0;
    if (sport==='skate') return Math.min(.10,u*.15);
    return Math.min(1,u/4)*(.27+.28*Math.sin(d*.14+a*.7))
      + Math.max(0,u-6)*(.115+.08*Math.sin(d*.031+a*.1)) + Math.max(0,u-23)*.16;
  }
  function point(a,d,sport,h=0) {
    return [center(d,sport)+a,elevation(d,sport)+edgeHeight(a,d,sport)+h,-d];
  }
  const light=new T.Vector3(-.57,.82,-.38).normalize();
  const colorCache=new Map();
  function tint(value) {
    if(!colorCache.has(value)) colorCache.set(value,new T.Color(value));
    return colorCache.get(value);
  }
  // Scenic elements share a vertex buffer per terrain chunk and material.
  class Batch {
    constructor(){ this.xyz=[]; this.rgb=[]; this.uv=[]; }
    tri(a,b,c,color,gain=1,lit=true) {
      let f=gain;
      if(lit){
        const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]], v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];
        let x=u[1]*v[2]-u[2]*v[1], y=u[2]*v[0]-u[0]*v[2], z=u[0]*v[1]-u[1]*v[0];
        const mag=Math.hypot(x,y,z)||1;
        f*=.74+.29*(x*light.x+y*light.y+z*light.z)/mag;
      }
      const col=color.isColor?color:tint(color);
      for(const p of [a,b,c]){ this.xyz.push(...p); this.rgb.push(col.r*f,col.g*f,col.b*f); }
    }
    quad(a,b,c,d,col,k=1,lit=true) { this.tri(a,b,c,col,k,lit);this.tri(a,c,d,col,k,lit); }
    box(x,y,z,w,h,l,col,k=1) {
      const a=x-w/2,b=x+w/2,e=z-l/2,f=z+l/2,t=y+h;
      this.quad([a,t,f],[b,t,f],[b,t,e],[a,t,e],col,k);
      this.quad([a,y,f],[b,y,f],[b,t,f],[a,t,f],col,k);
      this.quad([b,y,e],[a,y,e],[a,t,e],[b,t,e],col,k);
      this.quad([a,y,e],[a,y,f],[a,t,f],[a,t,e],col,k);
      this.quad([b,y,f],[b,y,e],[b,t,e],[b,t,f],col,k);
    }
    rod(a,b,r,c,sides=5,end=r) {
      const start=new T.Vector3(...a), direction=new T.Vector3(...b).sub(start).normalize();
      const u=new T.Vector3(0,1,0);
      if(Math.abs(direction.y)>.85) u.set(1,0,0);
      u.cross(direction).normalize();
      const v=new T.Vector3().crossVectors(direction,u), ringA=[],ringB=[];
      for(let j=0;j<sides;j++){
        const angle=j*TAU/sides,ax=u.x*Math.cos(angle)+v.x*Math.sin(angle),ay=u.y*Math.cos(angle)+v.y*Math.sin(angle),az=u.z*Math.cos(angle)+v.z*Math.sin(angle);
        ringA.push([a[0]+r*ax,a[1]+r*ay,a[2]+r*az]);ringB.push([b[0]+end*ax,b[1]+end*ay,b[2]+end*az]);
      }
      for(let j=0;j<sides;j++){const k=(j+1)%sides;this.quad(ringA[j],ringA[k],ringB[k],ringB[j],c);}
    }
    mesh(mat) {
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3));
      if(this.uv.length) geo.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
      geo.computeBoundingSphere();
      return new T.Mesh(geo,mat);
    }
  }
  function terrainTexture(sport) {
    const cn=document.createElement('canvas');cn.width=512;cn.height=768;
    const ctx=cn.getContext('2d'),w=cn.width,h=cn.height;
    ctx.fillStyle='#fbfbfb';ctx.fillRect(0,0,w,h);
    if(sport==='ski'){
      // The groomer leaves narrow ribs in the center and blends into wind-packed shoulders.
      for(let i=0;i<w;i+=3){
        const weight=1-Math.pow(Math.abs(i/w*2-1),4);
        ctx.strokeStyle='rgba(120,151,171,'+(.09+weight*.14)+')';ctx.lineWidth=.68;ctx.beginPath();
        for(let j=0;j<=h;j+=12){const x=i+.34*Math.sin(j/h*TAU+i*.085)+.48*Math.cos(j/h*TAU*2+i*.019);if(j)ctx.lineTo(x,j);else ctx.moveTo(x,j);}ctx.stroke();
      }
      for(let i=0;i<1600;i++){
        const x=noise(i,22)*w,y=noise(i,21)*h,edge=Math.pow(Math.abs(x/w*2-1),4);
        ctx.strokeStyle='rgba(132,160,174,'+(.022+edge*.15)+')';ctx.lineWidth=.45+edge;
        ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+2,y-.3,x+2+edge*8,y-1.2-edge*1.7);ctx.stroke();
      }
      for(let k=0;k<2;k++)for(const ski of [-1,1]){
        ctx.lineWidth=1.05;ctx.strokeStyle='rgba(119,155,171,.20)';ctx.beginPath();
        for(let j=0;j<=h;j+=9){const x=90+k*280+Math.sin(j/h*TAU+k*2.2)*72+ski*3.4;if(j)ctx.lineTo(x,j);else ctx.moveTo(x,j);}ctx.stroke();
      }
    }else if(sport==='mtb'){
      for(let j=0;j<12;j++){ctx.strokeStyle='rgba(97,74,48,.15)';ctx.lineWidth=1+noise(j,4)*4;ctx.beginPath();for(let y=0;y<=h;y+=7){const x=j*48+18*Math.sin(y/h*TAU+j);if(y)ctx.lineTo(x,y);else ctx.moveTo(x,y);}ctx.stroke();}
      for(let i=0;i<1350;i++){
        const x=noise(i,5)*w,y=noise(i,14)*h;ctx.fillStyle='rgba(238,223,182,.28)';ctx.fillRect(x,y,2,1.7);
        ctx.fillStyle='rgba(87,71,51,.18)';ctx.fillRect(x+1,y+1.4,3+noise(i,9)*3,1.8);
      }
    }else{
      ctx.lineWidth=1.2;ctx.strokeStyle='rgba(61,68,87,.38)';ctx.beginPath();ctx.moveTo(0,h/2);ctx.lineTo(w,h/2);ctx.moveTo(w*.30,h/2);ctx.lineTo(w*.30,h);ctx.moveTo(w*.78,0);ctx.lineTo(w*.78,h/2);ctx.stroke();
      // Partial wheel arcs collect at the edges of the riding line and near the panel joints.
      for(let i=0;i<23;i++){
        const x=noise(i,9)*w,y=noise(i,11)*h,rad=15+noise(i,47)*51;
        const t=noise(i,37)*TAU, len=.53+noise(i,62)*1.18;
        for(let wheel=0;wheel<2;wheel++){
          ctx.strokeStyle='rgba(64,66,72,'+(.09+noise(i,18)*.11)+')';ctx.lineWidth=1.3;
          ctx.beginPath();ctx.ellipse(x,y,rad+wheel*2.1,rad*.40+wheel*2.1,-.42,t,t+len);ctx.stroke();
        }
      }
    }
    for(let i=0;i<8800;i++){
      const x=noise(i,8)*w,y=noise(i,13)*h;
      ctx.fillStyle=i%5===0?'rgba(30,48,59,.13)':'rgba(69,77,83,.06)';ctx.fillRect(x,y,1+noise(i,25)*(sport==='mtb'?2.1:.7),.7+noise(i,27)*1.5);
    }
    const texture=new T.CanvasTexture(cn);texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;return texture;
  }
  // Staggered boughs have a dark drooping tip and a raised spine that catches snow.
  function pine(b,a,d,s,h,seed) {
    const pal=palettes[s],[x,y,z]=point(a,d,s), snow=s==='ski', close=Math.abs(a)<24;
    const tilt=(noise(seed,6)-.5)*h*.14;
    b.rod([x,y-.1,z],[x+tilt,y+h*.94,z],h*.033,'#6f6459',5,h*.007);
    const levels=close?6:4, count=close?6:5, phase=noise(seed,3)*TAU;
    const foliage=snow?['#193e49','#25505b','#37656b']:pal.tree;
    for(let level=0;level<levels;level++){
      const u=level/(levels-1), branchBase=y+h*(.13+u*.64);
      const rad=h*(.245-.166*u)*(.96+.12*noise(seed+level,13));
      const peak=[x+tilt*(.4+u*.60),branchBase+h*(.27-.04*u),z];
      const bearing=phase+level*1.78;
      const core=[];
      for(let j=0;j<count;j++){const t=bearing+(j+.5)*TAU/count;core.push([x+tilt*u+Math.cos(t)*rad*.67,branchBase-h*.007,z+Math.sin(t)*rad*.67]);}
      for(let j=0;j<count;j++)b.tri(core[(j+1)%count],core[j],peak,foliage[(j+level)%3],1.03);
      for(let j=0;j<count;j++){
        const theta=bearing+j*TAU/count, span=Math.PI/count;
        const len=rad*(.83+noise(j+level*11,seed)*.29);
        const at=(angle,r,dy)=>[x+tilt*u+Math.cos(angle)*r,branchBase+dy*h,z+Math.sin(angle)*r];
        const left=at(theta-span,len*.49,.055),right=at(theta+span,len*.49,.055);
        const toe=at(theta,len,-.014-noise(j+seed,level)*.033);
        const spine=at(theta-.06,len*.62,.073+.018*noise(seed+j,9));
        const green=foliage[(level+j%2)%3];
        b.tri(right,left,peak,green);b.tri(left,spine,peak,green);
        b.tri(spine,right,peak,green);b.tri(left,toe,spine,foliage[0]);
        b.tri(spine,toe,right,foliage[1]);
        if(snow){
          // Wind scours the longest tips. Snow on neighboring branches tapers at different distances.
          const reach=.67+.18*noise(seed+j,level);
          const cap=(p,t)=>[peak[0]+(p[0]-peak[0])*t,peak[1]+(p[1]-peak[1])*t+h*.013,peak[2]+(p[2]-peak[2])*t];
          const apex=[peak[0],peak[1]+h*.019,peak[2]], l=cap(left,.94),r=cap(right,.96);
          const tip=cap(toe,reach),ridge=[spine[0],spine[1]+h*.018,spine[2]];
          const shade=Math.cos(theta-.8)>.1?'#e9f0ec':'#bbd4dc';
          b.tri(l,ridge,apex,shade,1.08);b.tri(ridge,r,apex,shade,1.05);
          b.tri(l,tip,ridge,shade,.96);b.tri(ridge,tip,r,shade,.95);
        }
      }
    }
  }
  function boulder(b,a,d,s,r,seed) {
    const [x,y,z]=point(a,d,s),ring=[],hi=[];
    for(let j=0;j<7;j++){const t=j*TAU/7,rr=r*(.85+.25*noise(j,seed));ring.push([x+rr*Math.cos(t),y-.12,z+rr*.85*Math.sin(t)]);hi.push([x+rr*.78*Math.cos(t),y+r*(.49+noise(j+4,seed)*.28),z+rr*.60*Math.sin(t)]);}
    const top=[x-r*.16,y+r*.88,z+r*.05];
    for(let j=0;j<7;j++){let k=(j+1)%7;b.quad(ring[k],ring[j],hi[j],hi[k],palettes[s].stone);b.tri(hi[k],hi[j],top,s==='ski'?'#d7e8ec':palettes[s].stone,1.09);}
  }
  function leafTree(b,a,d,s,h,seed) {
    const [x,y,z]=point(a,d,s),radius=h*(.23+.05*noise(seed,2));
    b.rod([x,y,z],[x,y+h*.80,z],h*.039,'#6e6452',6,h*.018);
    const phase=noise(seed,18)*TAU;
    for(let piece=0;piece<3;piece++){
      const xx=x+Math.sin(phase+piece*2)*radius*.51, zz=z+Math.cos(phase+piece*2)*radius*.51;
      const base=y+h*(.35+piece*.07),rr=radius*(1-piece*.08),top=[xx+.16,base+h*.42,zz+.22];
      const ring=[];
      for(let j=0;j<7;j++){const t=phase+TAU*j/7;ring.push([xx+Math.cos(t)*rr,base+h*(.12+noise(j,seed)*.1),zz+Math.sin(t)*rr]);}
      const green=s==='skate'?['#719785','#84a38c','#6c9987']:['#8caa61','#739a5b','#9dad63'];
      for(let j=0;j<7;j++){const next=ring[(j+1)%7];b.tri(ring[j],next,[xx,base,zz],green[piece],.84);b.tri(next,ring[j],top,green[piece],1.05);}
    }
  }
  function trunkShadow(b,a,d,s,h) {
    const shadow=s==='ski'?'#a5c3d2':s==='mtb'?'#6b7d53':'#a29b95';
    b.tri(point(a-.55,d,s,.035),point(a+.48,d+.28,s,.035),point(a+h*.63,d-h*.19,s,.04),shadow,.96,false);
  }
  function drawLift(b,d,s) {
    const a=-12.8, span=64, [x,y,z]=point(a,d,s), [nx,ny,nz]=point(a,d+span,s);
    b.box(x,y,z,.9,.60,.85,'#92a0a1');b.rod([x,y,z],[x,y+8.7,z],.24,'#49717b',7,.16);
    b.box(x,y+8.55,z,4,.22,.25,'#365968');b.box(x-1.7,y+8.35,z,.32,.36,1.5,'#385564');b.box(x+1.7,y+8.35,z,.32,.36,1.5,'#385564');
    for(const side of [-1,1]){
      const cable=t=>[x+(nx-x)*t+side*1.7, y+(ny-y)*t+8.55-1.35*4*t*(1-t),z+(nz-z)*t];
      for(let i=0;i<8;i++) b.rod(cable(i/8),cable((i+1)/8),.043,'#344c56',4);
      const hook=cable(side===1?.38:.69),[cx,cy,cz]=hook;
      b.rod(hook,[cx,cy-1.6,cz],.055,'#56616c',4);
      b.rod([cx,cy-1.6,cz],[cx+.82,cy-1.85,cz],.05,'#56616c',4);
      b.rod([cx+.82,cy-1.85,cz],[cx+.82,cy-2.3,cz],.05,'#56616c',4);
      b.box(cx,cy-2.4,cz,1.76,.14,.50,'#ce654e');b.box(cx,cy-2.28,cz-.19,1.76,.34,.10,'#405e69');
    }
  }
  function shortFence(b,a,d,s,wood) {
    const span=wood?4.8:3.5, height=wood?.85:1.04;
    const p=point(a,d,s),q=point(a,d+span,s);
    for(const k of [p,q])b.rod(k,[k[0],k[1]+height+.12,k[2]],wood?.09:.048,wood?'#825a3b':'#e7653e',5);
    if(wood){
      for(const h of [.32,.70]) b.rod([p[0],p[1]+h,p[2]],[q[0],q[1]+h,q[2]],.069,'#a67f50',5);
    } else {
      for(const h of [.24,.60,.95]) b.rod([p[0],p[1]+h,p[2]],[q[0],q[1]+h,q[2]],.028,'#f07343',4);
      for(let i=1;i<7;i++){const t=i/7, xx=p[0]+(q[0]-p[0])*t, yy=p[1]+(q[1]-p[1])*t,zz=p[2]+(q[2]-p[2])*t;b.rod([xx,yy+.22,zz],[xx,yy+.96,zz],.014,'#dd744f',3);}
    }
  }
  function plazaMural(b,x,y,z,width,height,seed) {
    const wall='#508b87',wave='#e1ba89',sun='#f47a50';
    const left=x-width/2,right=x+width/2;
    b.quad([left,y,z],[right,y,z],[right,y+height,z],[left,y+height,z],wall,1,false);
    const cx=x+width*.19,cy=y+height*.58,r=Math.min(width*.14,height*.29);
    for(let i=0;i<18;i++){
      const t=i*TAU/18,t2=(i+1)*TAU/18;
      b.tri([cx,cy,z+.01],[cx+r*Math.cos(t),cy+r*Math.sin(t),z+.01],[cx+r*Math.cos(t2),cy+r*Math.sin(t2),z+.01],sun,1,false);
    }
    for(let row=0;row<3;row++) for(let j=0;j<18;j++){
      const p=(i,edge)=>{const t=i/18;return [left+t*width,y+height*(.14+row*.068+.095*Math.sin(t*TAU+seed*.14+row*.22)+edge*.029),z+.025];};
      b.quad(p(j,0),p(j+1,0),p(j+1,1),p(j,1),wave,1,false);
    }
  }
  function trailMarker(b,s,a,d) {
    const [x,y,z]=point(a,d,s), teal=s==='mtb'?'#1d6254':'#3b777a';
    b.box(x,y,z,.13,1.68,.15,'#72654f');b.box(x,y+.92,z,.72,.65,.11,teal);
    const zz=z+.066;
    b.quad([x-.21,y+1.08,zz],[x+.04,y+1.42,zz],[x+.13,y+1.42,zz],[x-.11,y+1.08,zz],'#f4e5ac',1,false);
    b.quad([x+.01,y+1.08,zz],[x+.25,y+1.42,zz],[x+.32,y+1.42,zz],[x+.10,y+1.08,zz],'#f4e5ac',1,false);
  }
  function skatePark(b,d,seed) {
    const side=seed%2?1:-1,a=side*(15+noise(seed,5)*3),[x,y,z]=point(a,d,'skate');
    const wall=noise(seed,3)>.48?'#69a6a1':'#c98d84';
    const p=(xx,yy,zz)=>[x+side*xx,y+yy,z+zz];
    const left=-6+noise(seed,8),right=5+noise(seed,17);
    for(let j=0;j<5;j++){const u=j/5,v=(j+1)/5;const h=t=>2.25*(1-Math.sqrt(Math.max(0,1-t*t)));b.quad(p(-3+u*4,h(u),left),p(-3+u*4,h(u),right),p(-3+v*4,h(v),right),p(-3+v*4,h(v),left),'#dfcec0');}
    b.quad(p(1,0,left),p(1,2.25,left),p(1,2.25,right),p(1,0,right),wall);b.rod(p(1,2.27,left),p(1,2.27,right),.058,'#535f62',6);
    const depth=13+noise(seed,1)*10, [bx,by,bz]=point(-side*(26+noise(seed,7)*9),d,'skate'), high=3+noise(seed,6)*10;
    b.box(bx,by,bz,7,high,depth,seed%2?'#a7b5aa':'#d6b49c');b.box(bx,by+high-.17,bz,7.3,.35,depth+.4,'#dfd8c9');
    for(let row=0;row<Math.floor(high/2.8);row++) for(let i=0;i<4;i++)b.box(bx+side*3.53,by+1+row*2.6,bz-depth*.35+i*2.6,.12,1.05,1.25,'#6f8791');
    const faceZ=bz+depth*.5+.025;
    if(seed%3!==2)plazaMural(b,bx,by+.45,faceZ,6.8,Math.min(4.3,high-.8),seed);
    else for(let k=0;k<3;k++)b.box(bx-2.25+k*2.25,by+.64,faceZ,1.28,1.8,.05,'#617b81');
    const deck=point(side*10.8,d+4,'skate');
    b.box(deck[0],deck[1],deck[2],1.1,.38,4.2,'#a8a6a5');b.box(deck[0],deck[1]+.38,deck[2],1.15,.10,4.24,'#e78562');
    if(seed%3===0){const [lx,ly,lz]=point(10.6,d,'skate');b.rod([lx,ly,lz],[lx,ly+6.4,lz],.09,'#5b666d',6,.064);b.box(lx-.55,ly+6.35,lz,1.25,.13,.40,'#657080');}
  }
  function snowDrift(b,a,d,seed) {
    const side=Math.sign(a),rad=.7+noise(seed,32)*1.3,length=2+noise(seed,12)*4.1;
    const high=.14+noise(seed,15)*.29,peak=point(a+side*.23,d+.2,'ski',high);
    const ring=[],inner=[],shades=[];
    for(let i=0;i<12;i++){
      const t=i*TAU/12,r=rad*(.89+noise(seed+i,61)*.26),dx=Math.cos(t)*r,dd=Math.sin(t)*length;
      ring.push(point(a+dx,d+dd,'ski',.012));
      inner.push(point(a+dx*.57+side*.13,d+dd*.57,'ski',high*(.54+.16*Math.cos(t+.4))));
      shades.push(new T.Color('#e7f0f2').lerp(tint('#bdd4df'),.17+.28*Math.max(0,Math.cos(t-.32))));
    }
    const edge=tint('#e7eff2'),crown=tint('#eef4f3');
    function soft(p,color){b.xyz.push(...p);b.rgb.push(color.r,color.g,color.b);}
    for(let j=0;j<12;j++){
      const k=(j+1)%12;
      for(const [p,c] of [[ring[j],edge],[ring[k],edge],[inner[k],shades[k]],[ring[j],edge],[inner[k],shades[k]],[inner[j],shades[j]],[inner[j],shades[j]],[inner[k],shades[k]],[peak,crown]])soft(p,c);
    }
    if(seed%4===0){
      const base=point(a+side*rad*.4,d,'ski',.13);
      for(let j=0;j<4;j++){
        const root=[base[0]+.14*j,base[1],base[2]+j*.08],tip=[root[0]+side*(.08+j*.065),root[1]+.26+j*.09,root[2]+.09];
        b.rod(root,tip,.014,'#827764',3,.005);
        b.rod([root[0]+(tip[0]-root[0])*.52,root[1]+(tip[1]-root[1])*.52,root[2]+.04],[tip[0]+.12,tip[1]-.045,tip[2]-.1],.008,'#817566',3,.003);
      }
    }
  }
  function pisteHut(b,d) {
    const [x,y,z]=point(19,d,'ski'),w=3.8,h=2.35,l=4.3;
    b.box(x,y-.32,z,w,h+.32,l,'#a76147');
    for(let j=0;j<11;j++) b.box(x-w/2+.19+j*.34,y+.08,z+l/2+.012,.045,h-.18,.04,'#845749');
    const ridgeLeft=[x-w*.61,y+h-.12,z+l*.60],ridgeRight=[x+w*.61,y+h-.12,z+l*.60],crest=[x,y+h+1.34,z+l*.60];
    b.tri(ridgeLeft,ridgeRight,crest,'#a95e46',1,false);
    const roof=(xx,yy,zz)=>[x+xx,y+h+yy,z+zz];
    for(const side of [-1,1]) {
      b.quad(roof(0,1.41,l*.62),roof(w*.62*side,-.05,l*.62),roof(w*.62*side,-.05,-l*.62),roof(0,1.41,-l*.62),'#e8eff0',side===1?.90:1.04,false);
      b.rod(roof(0,1.34,l*.62),roof(w*.62*side,-.12,l*.62),.078,'#6f675c',5);
    }
    b.box(x+.54,y+.82,z+l/2+.04,.89,.82,.06,'#fae0a0');b.box(x+.54,y+.83,z+l/2+.08,.05,.81,.06,'#686457');
    b.box(x-.84,y-.01,z+l/2+.04,.76,1.70,.08,'#54686b');b.box(x+.8,y+h+.65,z-.76,.34,1.1,.4,'#6e6c63');
  }
  function fern(b,a,d,seed) {
    const [x,y,z]=point(a,d,'mtb'),h=.25+.42*noise(seed,13);
    for(let j=0;j<5;j++){
      const t=TAU*(j/5+noise(seed,2)),dx=Math.cos(t)*h*.97,dz=Math.sin(t)*h*.97;
      const node=u=>[x+dx*u,y+h*(1.65*u-u*u),z+dz*u];
      for(let k=0;k<4;k++){
        const u=.22+k*.17,end=node(u+.14),st=node(u),wide=h*(.21-.033*k);
        for(const sign of [-1,1]){
          const tip=[st[0]-Math.sin(t)*wide*sign+dx*.10,st[1]+h*.04,st[2]+Math.cos(t)*wide*sign+dz*.10];
          b.tri(st,tip,end,(j+k)%3?'#719248':'#9cad58',1,false);
        }
      }
    }
  }
  function dirtEdge(b,a,d,seed) {
    const side=Math.sign(a);
    for(let j=0;j<8;j++){
      const aa=a+side*(noise(seed,j)*1.58-.37),dd=d+noise(seed,25+j)*3.4,size=.035+noise(seed,52+j)*.09,p=point(aa,dd,'mtb',.012);
      b.tri([p[0]-size,p[1],p[2]+size*.3],[p[0]+size*.75,p[1],p[2]+size*.38],[p[0]+size*.25,p[1]+size*.65,p[2]-size],j%2?'#ad9d81':'#958a70',1,false);
    }
    if(seed%3) return;
    let p=point(a+side*.65,d,'mtb',.07);
    for(let j=1;j<=5;j++){
      const q=point(a+side*(.65-j*.31),d+j*.47+Math.sin(j*1.7+seed)*.21,'mtb',.057);
      b.rod(p,q,.058-j*.007,'#887459',4,.055-j*.008);
      if(j===3)b.rod(q,point(a+side*.22,d+j*.47+.60,'mtb',.044),.029,'#96806a',4,.011);
      p=q;
    }
  }
  function parkFence(b,side,d) {
    const a=side*9.1,span=12;
    const first=point(a,d,'skate',.04),last=point(a,d+span,'skate',.04);
    for(let j=0;j<=4;j++){
      const p=point(a,d+j*span/4,'skate',.03);
      b.rod(p,[p[0],p[1]+.83,p[2]],.034,'#6a8282',5);
      b.box(p[0],p[1],p[2],.18,.04,.18,'#909393');
    }
    for(const h of [.30,.80])b.rod([first[0],first[1]+h,first[2]],[last[0],last[1]+h,last[2]],.035,'#7c9691',5);
  }
  function waterTower(b,d) {
    const [x,y,z]=point(-26,d,'skate'),h=9,r=2.55,tank='#628b89',dark='#596f73';
    const legs=[];
    for(let j=0;j<4;j++){const t=TAU*j/4+.65;legs.push([x+Math.cos(t)*2.55,y,z+Math.sin(t)*2.55]);}
    for(let j=0;j<4;j++){
      const v=legs[j],n=legs[(j+1)%4],p=[x+(v[0]-x)*.67,y+h,z+(v[2]-z)*.67];
      b.rod(v,p,.10,dark,5);b.rod([v[0],y+1.7,v[2]],[x+(n[0]-x)*.7,y+h-.3,z+(n[2]-z)*.7],.046,dark,4);
    }
    const colors=['#6e9792','#83aaa0','#608782'];
    for(let j=0;j<14;j++){
      const u=j*TAU/14,v=(j+1)*TAU/14,p=(t,rr,hh)=>[x+rr*Math.cos(t),y+hh,z+rr*Math.sin(t)];
      b.quad(p(u,r,h),p(v,r,h),p(v,r,h+3),p(u,r,h+3),colors[j%3],1);
      b.quad(p(u,r+.035,h+.45),p(v,r+.035,h+.45),p(v,r+.035,h+.63),p(u,r+.035,h+.63),'#e6bb8b',1,false);
      b.tri(p(v,r+.14,h+3.05),p(u,r+.14,h+3.05),[x,y+h+4.22,z],tank,1);
    }
  }
  function chunk(sport,start,size,roadMat,flatMat,alpineMaterials) {
    const g=new T.Group(),b=new Batch(),r=new Batch(),wild=new Batch(),leaves=new Batch(),pal=palettes[sport];
    const forest=sport==='ski'&&Boolean(alpineMaterials);
    const receiverPositions=[],receiverIndices=[];
    const cols=[-116,-75,-46,-28,-16,-11,-9,-8,-6,-3,0,3,6,8,9,11,16,28,46,75,116],step=4;
    for(let d=start;d<start+size;d+=step){
      for(let j=0;j<cols.length-1;j++){
        const a=cols[j],v=cols[j+1],onRoad=a>=-8&&v<=8;
        const p=point(a,d,sport),q=point(v,d,sport),u=point(v,d+step,sport),t=point(a,d+step,sport);
        if(forest&&a>=-46&&v<=46){
          const from=receiverPositions.length/3;
          for(const k of [p,q,u,t])receiverPositions.push(k[0],k[1]+.016,k[2]);
          receiverIndices.push(from,from+1,from+2,from,from+2,from+3);
        }
        if(onRoad){
          const color=sport==='mtb'&&Math.abs((a+v)/2)>4?'#bc946c':pal.road;
          const k=1-.026*Math.abs((v+a)/16)+.009*Math.sin(d*.08+a);
          r.quad(p,q,u,t,color,k,false);
          const map=(a,d)=>[a/16+.5,d/23];r.uv.push(...map(a,d),...map(v,d),...map(v,d+step),...map(a,d),...map(v,d+step),...map(a,d+step));
        } else {
          const k=sport==='ski'?.99:.91;
          if(sport==='ski'){
            for(const [pos,offset,dist] of [[p,a,d],[q,v,d],[u,v,d+step],[p,a,d],[u,v,d+step],[t,a,d+step]]){
              const k=clamp((Math.abs(offset)-8)/16,0,1);
              const blue=.5+.5*Math.sin(dist*.095+offset*.51)*Math.cos(dist*.039-offset*.33);
              const shade=new T.Color().copy(tint('#edf5f5')).lerp(tint('#c2d8e3'),k*(.33+.49*blue));
              const target=forest?wild:b;
              target.xyz.push(...pos);target.rgb.push(shade.r,shade.g,shade.b);
              if(forest)wild.uv.push(offset/16+.5,dist/23);
            }
          }else{
            const col=pal.soil[Math.floor(noise(Math.floor(d/12),Math.floor(a/9))*3)];
            b.quad(p,q,u,t,col,k,true);
          }
        }
      }
    }
    // Chunks are aligned to 64 m so neighboring anchors meet exactly.
    for(let n=0;n<16;n++){
      const d=start+2+n*4,seed=Math.floor(d+2048);
      for(const side of [-1,1]){
        if(sport==='skate'){
          if(n%5===1){const a=side*(13+noise(seed,side)*12),dist=d+1;leafTree(b,a,dist,sport,3.3+3*noise(seed,2),seed);trunkShadow(b,a,dist,sport,4);}
        } else if(forest){
          const patch=.72*Math.sin(d*.066+side*1.52)+.28*Math.sin(d*.027+side*.91);
          const far=side*(24+noise(seed,side+2)*26);
          if(patch>.16 && noise(seed,side*14)>.24){
            const a=side*(9.8+noise(seed,side*4)*11.2),dd=d+(noise(seed,9)-.5)*3,h=4.8+noise(seed,side*7)*7.6;
            const p=point(a,dd,sport);p[1]-=.10;
            window.RidgeAlpine.conifer(b,leaves,p,h,seed+31);
            if(n%4===1){
              const sap=point(a+side*(1.5+noise(seed,90)*1.8),dd+1.7,sport);
              window.RidgeAlpine.conifer(b,leaves,sap,h*(.38+.13*noise(seed,54)),seed+121);
            }
          }
          if((patch>-.40&&n%2===0)||noise(seed,side*31)>.77){
            const p=point(far,d+noise(seed,3)*4,sport);p[1]-=.14;
            window.RidgeAlpine.conifer(b,leaves,p,4+noise(seed,side*17)*7.3,seed+77);
          }
          if(n%4===1&&patch>-.32)boulder(b,side*(10.2+noise(seed,2)*9),d+.6,sport,.43+noise(seed,3)*.91,seed);
        } else {
          const near=side*(10.4+noise(seed,side)*14),far=side*(24+noise(seed,side+2)*28);
          if(noise(seed,side*8)>.28){const h=2.9+noise(seed,side*5)*6.7;if(sport==='mtb'&&seed%3===0)leafTree(b,near,d,sport,h,seed);else pine(b,near,d,sport,h,seed);trunkShadow(b,near,d,sport,h);}
          pine(b,far,d+noise(seed,1)*4,sport,4+noise(seed*4,side)*8,seed+94);
          if(n%3===1) boulder(b,side*(9+noise(seed,2)*7),d+1,sport,.55+noise(seed,3)*1.2,seed);
          if(sport==='mtb'&&n%2===1) {
            for(let k=0;k<4;k++){const a=side*(8.7+noise(seed,k)*3.4),dist=d+noise(seed,12+k)*3,p=point(a,dist,sport);b.tri([p[0]-.19,p[1],p[2]],[p[0]+.15,p[1],p[2]],[p[0]+.08,p[1]+.34,p[2]],'#8c9956',1,false);}
          }
        }
      }
    }
    if(sport==='ski'){
      for(let i=0;i<(forest?7:16);i++){const side=i%2?1:-1,sd=2048+start+i;snowDrift(b,side*(9.8+noise(sd,22)*3.4),start+i*(forest?8.7:4),sd);}
      if(((start/64)%5+5)%5===1)pisteHut(b,start+10);
      drawLift(b,start,sport); if(!forest||start%128===0)for(let i=0;i<5;i++)shortFence(b,8.7,start+12+i*3.5,sport,false); }
    if(sport==='mtb'){
      for(let i=0;i<24;i++){const sd=start+2048+i,side=i%2?1:-1,dd=start+i*2.66;
        fern(b,side*(8.4+noise(sd,32)*1.93),dd,sd);dirtEdge(b,side*(7.7+noise(sd,52)*.6),dd,sd);}
      const side=Math.floor(start/64)%2?1:-1;trailMarker(b,'mtb',-side*8.8,start+6);for(let i=0;i<3;i++)shortFence(b,side*9,start+16+i*4.8,sport,true);}
    if(sport==='skate'){
      parkFence(b,start%128===0?1:-1,start+22);
      if(((start/64)%5+5)%5===1)waterTower(b,start+19);
      for(const side of [-1,1])for(let v=start;v<start+64;v+=4){
        const aa=side*7.2,bb=side*7.29;
        b.quad(point(aa,v,sport,.024),point(bb,v,sport,.024),point(bb,v+4,sport,.024),point(aa,v+4,sport,.024),'#659994',1,false);
        if(v%8===0)b.quad(point(side*7.38,v,sport,.024),point(side*7.52,v,sport,.024),point(side*7.52,v+2.3,sport,.024),point(side*7.38,v+2.3,sport,.024),'#e29979',1,false);
      }
      for(let i=0;i<3;i++)skatePark(b,start+7+i*21,Math.abs(start/64*3+i+60));}
    const scenery=b.mesh(flatMat);scenery.castShadow=forest;g.add(scenery,r.mesh(roadMat));
    if(forest){
      const foliage=leaves.mesh(alpineMaterials.leaves);foliage.castShadow=true;
      g.add(foliage,wild.mesh(alpineMaterials.wild));
      const proxy=new T.BufferGeometry();
      proxy.setAttribute('position',new T.Float32BufferAttribute(receiverPositions,3));proxy.setIndex(receiverIndices);proxy.computeVertexNormals();proxy.computeBoundingSphere();
      const shadowSurface=new T.Mesh(proxy,alpineMaterials.receiver);shadowSurface.receiveShadow=true;shadowSurface.renderOrder=1;
      g.add(shadowSurface);
    }
    return g;
  }
  function mountainRange(sport,layer,mat) {
    const ski=sport==='ski',city=sport==='skate';
    // Each summit has a steep face and a longer shoulder. As the slope descends,
    // its spine fans into secondary buttresses with recessed couloirs between them.
    const peaks=layer===0?[[-680,122,110,150],[-400,137,130,105],[-202,116,100,105],[-30,135,155,106],[152,167,107,139],[406,111,111,146],[610,146,98,143]]
      :layer===1?[[-695,130,135,161],[-389,105,162,92],[-211,75,109,82],[-118,93,67,130],[72,153,86,139],[199,87,93,142],[429,118,85,118],[626,94,116,138]]
      :[[-634,76,124,153],[-340,65,125,148],[-187,25,118,92],[-34,16,89,76],[157,33,100,147],[343,86,133,107],[554,58,119,129]];
    const z0=[-510,-373,-246][layer],base=[3,-2,-16][layer],step=[7,4.7,6.4][layer],rowsN=[15,23,16][layer];
    const field=(i,seed)=>{
      const left=Math.floor(i),t=i-left,s=t*t*(3-2*t);
      return (noise(left,seed)*(1-s)+noise(left+1,seed)*s)*2-1;
    };
    const rows=[],rockLow=tint(ski?'#617b90':city?'#ae9597':'#567b71'),rockHigh=tint(ski?'#a5b0b1':city?'#ccada0':'#9baa83');
    const snowLow=tint(ski?'#93b7cd':city?'#c8aaac':'#9cae91'),snowHigh=tint(ski?'#fff9e9':city?'#ddc0aa':'#c4c4a1');
    const haze=tint(ski?'#b8d2dd':city?'#dac1bb':'#b8ccba');
    for(let i=0;i<=Math.ceil(1680/step);i++){
      const sourceX=-840+i*step;
      let h=0,peakX=sourceX;
      for(const [cx,top,l,r] of peaks){
        const dx=sourceX-cx,u=Math.abs(dx)/(dx<0?l:r);
        const arc=top*Math.pow(Math.max(0,1-u),dx<0?.76:.93);
        if(arc>h){h=arc;peakX=cx;}
      }
      h=(h+base+field(sourceX*.034,layer+67)*8+field(sourceX*.089,layer+82)*4+field(sourceX*.218,18+layer)*1.8)*(ski?.73:city?.29:.49);
      const ridgeZ=z0+field(sourceX*.012,92+layer)*31+field(sourceX*.037,layer+44)*9;
      const row=[],fan=clamp((sourceX-peakX)*.45,-27,27);
      for(let k=0;k<=rowsN;k++){
        const t=k/rowsN,down=1-t;
        const x=sourceX+fan*down+down*field(sourceX*.023+down*.65,layer+27)*10;
        const channel=field(sourceX*.047+down*1.8,layer+156)*.57+field(sourceX*.12-down*1.3,layer+16)*.31+field(sourceX*.25+down*1.6,layer+155)*.12;
        const shoulder=Math.sin(Math.PI*t)*(.32+down*.52);
        const y=-76+(h+76)*Math.pow(t,1.02)+shoulder*(9*channel+3.3*field(i*.23+t*4.2,layer+86));
        const z=ridgeZ+down*(118+14*field(sourceX*.021,layer+91))+channel*(8+34*shoulder)+fan*.32*down;
        row.push([x,y,z]);
      }
      rows.push(row);
    }
    const n=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3(),col=new T.Color(),snow=new T.Color();
    const sun=new T.Vector3(-.68,.72,.24).normalize(),air=[.37,.055,.19][layer];
    const stride=rowsN+1,count=rows.length*stride;
    const coords=new Float32Array(count*3),colors=new Float32Array(count*3),surfaces=new Float32Array(count*3);
    const faces=new Uint16Array((rows.length-1)*rowsN*6);
    for(let i=0;i<rows.length;i++)for(let k=0;k<=rowsN;k++){
      const p=rows[i][k],row=rows[i],index=i*stride+k,slot=index*3;
      const left=rows[Math.max(0,i-1)][k],right=rows[Math.min(rows.length-1,i+1)][k];
      const low=row[Math.max(0,k-1)],high=row[Math.min(rowsN,k+1)];
      u.set(right[0]-left[0],right[1]-left[1],right[2]-left[2]);
      v.set(high[0]-low[0],high[1]-low[1],high[2]-low[2]);n.crossVectors(u,v).normalize();
      const ht=p[1],slope=clamp(n.y,0,1),lit=clamp(.19+.90*n.dot(sun),0,1);
      const strata=field(p[0]*.038+ht*.085,layer+44)*.07;
      const threshold=.72+(layer===2?.07:0)-clamp((ht-10)*.00155,-.06,.13);
      const coverage=ski?clamp(.51+(slope+n.x*.07+strata-threshold)*2.1,0,1):clamp((slope-.6)*1.25,0,.55);
      const hazeMix=air+.07*(1-k/rowsN);
      col.copy(rockLow).lerp(rockHigh,lit);snow.copy(snowLow).lerp(snowHigh,lit);
      col.lerp(snow,coverage).lerp(haze,hazeMix);
      coords[slot]=p[0];coords[slot+1]=p[1];coords[slot+2]=p[2];
      colors[slot]=col.r;colors[slot+1]=col.g;colors[slot+2]=col.b;
      surfaces[slot]=coverage;surfaces[slot+1]=lit;surfaces[slot+2]=hazeMix;
      if(i<rows.length-1&&k<rowsN){
        const at=(i*rowsN+k)*6,a=index,b=a+stride,c=b+1,d=a+1,odd=(i+k)%2;
        faces[at]=a;faces[at+1]=b;faces[at+2]=odd?d:c;faces[at+3]=odd?b:a;faces[at+4]=c;faces[at+5]=d;
      }
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.BufferAttribute(coords,3));geometry.setAttribute('color',new T.BufferAttribute(colors,3));
    geometry.setAttribute('ridgeSurface',new T.BufferAttribute(surfaces,3));geometry.setIndex(new T.BufferAttribute(faces,1));
    const mesh=new T.Mesh(geometry,mat);mesh.frustumCulled=false;return mesh;
  }
  function skyDome(pal) {
    const mat=new T.ShaderMaterial({
      side:T.BackSide,depthWrite:false,fog:false,
      uniforms:{night:{value:0},clock:{value:0},upper:{value:new T.Color(pal.sky[0])},lower:{value:new T.Color(pal.sky[1])},glow:{value:new T.Color(pal.sky[2])}},
      vertexShader:'varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec3 dir;uniform float night;uniform float clock;uniform vec3 upper;uniform vec3 lower;uniform vec3 glow;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.545);}
      float wave(vec2 p){vec2 i=floor(p);vec2 f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
      void main(){vec3 p=normalize(dir);float h=max(p.y,0.);vec3 col=mix(lower,upper,smoothstep(-.07,.8,h));
      vec3 sun=normalize(vec3(-.56,.47,-1.));float s=max(0.,dot(p,sun));col=mix(col,glow,.37*pow(s,18.));col+=glow*(.25*pow(s,260.)+.76*smoothstep(.99922,.99950,s));
      vec2 uv=p.xz/(h+.11);float sheets=wave(uv*vec2(2.,8.)+4.)*.56+wave(uv*vec2(5.,19.)-.7)*.29+wave(uv*vec2(12.,34.))*.15;
      col=mix(col,vec3(.95,.95,.92),smoothstep(.59,.81,sheets)*.39*smoothstep(.015,.22,h));
      if(night>.5){
        float az=atan(p.x,-p.z),alt=asin(clamp(p.y,-1.,1.));
        col=mix(vec3(.030,.065,.114),vec3(.004,.010,.039),smoothstep(-.02,.65,alt));
        vec2 cells=vec2(az*67.,alt*82.);vec2 id=floor(cells),loc=fract(cells);
        vec2 starPos=.18+.64*vec2(hash(id+7.2),hash(id+11.8));
        float star=1.-smoothstep(.024,.090,length(loc-starPos));
        col+=vec3(.52,.69,.87)*star*step(.79,hash(id+3.4))*smoothstep(.01,.14,alt);
        float drift=clock*.035;
        for(int band=0;band<2;band++){
          float fi=float(band);
          float base=.203+fi*.074+.049*sin(az*3.3+drift+fi*.76)+.027*sin(az*6.7-drift*.59+fi);
          float dy=alt-base;
          float strands=.44+.47*wave(vec2(az*46.+drift*.7,fi))+.09*sin(az*132.+drift);
          float ribbon=smoothstep(-.014,.008,dy)*exp(-max(0.,dy)*(15.+7.*strands));
          vec3 mint=mix(vec3(.025,.30,.21),vec3(.088,.48,.31),strands);
          mint=mix(mint,vec3(.13,.10,.29),smoothstep(.032,.13,dy));
          col+=mint*ribbon*strands*(1.-fi*.38)*(.66+.34*sin(az*2.2+fi+drift*.4));
        }
      }
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
      }`
    });
    const mesh=new T.Mesh(new T.SphereGeometry(680,22,13),mat);mesh.frustumCulled=false;mesh.renderOrder=-100;return mesh;
  }
  function chevron(b,s,x,d,width,raised=0,color='#f3eee1'){
    const pos=(a,v)=>point(a,v,s,raised+.025);
    const half=width*.5, band=.18;
    b.quad(pos(x-half,d-.4),pos(x,d+.42),pos(x,d+.42+band),pos(x-half,d-.4+band),color,1,false);
    b.quad(pos(x,d+.42),pos(x+half,d-.4),pos(x+half,d-.4+band),pos(x,d+.42+band),color,1,false);
  }
  function furniture(s,features,length,mat) {
    const b=new Batch(),pal=palettes[s];
    for(const f of features){
      const {x,d,w}=f,p=point(x,d,s);
      if(f.type==='gate'){
        const flag=s==='ski'?(Math.floor(d/70)%2?'#236995':'#f04e37'):pal.paint;
        for(const sign of [-1,1]){
          const xx=x+sign*w,[px,py,pz]=point(xx,d,s);
          b.rod([px,py,pz],[px,py+2.15,pz],.065,flag,6,.044);
          b.rod([px,py+.48,pz],[px,py+.72,pz],.072,'#fff4da',6);
          b.quad([px,py+2.05,pz],[px+sign*.66,py+1.95,pz+.05],[px+sign*.66,py+1.35,pz+.04],[px,py+1.43,pz],flag,1.1,false);
          b.quad([px+sign*.10,py+1.99,pz+.012],[px+sign*.20,py+1.97,pz+.019],[px+sign*.48,py+1.46,pz+.046],[px+sign*.37,py+1.48,pz+.04],'#fff1d3',1,false);
        }
        for(let k=0;k<7;k++) {const start=x-w+.22+k*(2*w-.36)/7;b.quad(point(start,d-.06,s,.033),point(start+.38,d-.06,s,.033),point(start+.38,d+.06,s,.033),point(start,d+.06,s,.033),flag,.91,false);}
      }else if(f.type==='ramp'){
        const col=s==='mtb'?'#bc935f':s==='ski'?'#b4d1da':'#d39e8a';
        for(let i=0;i<10;i++){
          const a=d-5+i*.5, h=.85*i/10, z=a+.50, higher=h+.085;
          b.quad(point(x-w,a,s,h+.016),point(x+w,a,s,h+.016),point(x+w,z,s,higher+.016),point(x-w,z,s,higher+.016),col,.95+.08*(i%3)/2);
          if(s==='mtb'){b.quad(point(x-w,a,s,h+.023),point(x+w,a,s,h+.023),point(x+w,a+.033,s,h+.029),point(x-w,a+.033,s,h+.029),'#8d6e50',1,false);}
        }
        for(const z of [-1,1]){b.tri(point(x+z*w,d-5,s),point(x+z*w,d,s),point(x+z*w,d,s,.85),pal.line);b.rod(point(x+z*w,d-5,s,.024),point(x+z*w,d,s,.87),.046,pal.paint,5);}
        b.quad(point(x-w,d,s),point(x+w,d,s),point(x+w,d,s,.85),point(x-w,d,s,.85),pal.line);
        b.rod(point(x-w,d,s,.85),point(x+w,d,s,.85),.052,pal.paint,6);
        for(let j=0;j<2;j++) chevron(b,s,x,d-8-j*2.3,1.8,0,s==='ski'?'#4c839b':'#f4e9cb');
      }else if(f.type==='rail'){
        const end=d+9,railColor='#f17748';
        b.rod(point(x,d,s,.65),point(x,end,s,.65),.077,railColor,8);
        for(const d1 of [d+.45,d+4.5,end-.45]){b.rod(point(x,d1,s),point(x,d1,s,.65),.048,'#666673',6);b.rod(point(x-.34,d1,s,.04),point(x+.34,d1,s,.04),.045,'#77717d',5);}
        for(let j=0;j<4;j++){const u=d-5+j*.75;b.quad(point(x-.3,u,s,.02),point(x+.3,u,s,.02),point(x+.3,u+.24,s,.02),point(x-.3,u+.24,s,.02),railColor,1,false);}
      }else if(f.type==='rock'){
        if(s==='skate'){
          b.box(p[0],p[1],p[2],w*1.8,.59,.86,'#9699a4');b.box(p[0],p[1]+.58,p[2],w*1.83,.11,.90,'#e87b56');
        }else boulder(b,x,d,s,w,Math.round(d));
      }
    }
    if(length>0){
      for(const a of [-6.2,6.2]){const p=point(a,length,s);b.box(p[0],p[1],p[2],.37,4.1,.40,pal.line);b.box(p[0],p[1],p[2],.55,1.35,.56,pal.paint);}
      const [x,y,z]=point(0,length,s);b.box(x,y+3.82,z,12.8,.71,.32,pal.line);
      for(let j=0;j<28;j++)for(let k=0;k<2;k++){const col=(j+k)%2?'#eef4e9':'#2c4650';b.box(x-6.07+j*.45,y+3.9+k*.24,z+.172,.45,.24,.012,col);}
      for(let j=0;j<28;j++)for(let k=0;k<2;k++){const a=-7+j*.5,d=length+k*.42;b.quad(point(a,d,s,.024),point(a+.5,d,s,.024),point(a+.5,d+.42,s,.024),point(a,d+.42,s,.024),(j+k)%2?'#37494a':'#e7eee0',1,false);}
    }
    return b.mesh(mat);
  }
  function shadowMesh(){
    const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
    const ctx=canvas.getContext('2d'),grad=ctx.createRadialGradient(32,32,1,32,32,31);
    grad.addColorStop(0,'rgba(21,40,57,.76)');grad.addColorStop(.5,'rgba(21,40,57,.57)');grad.addColorStop(1,'rgba(21,40,57,0)');
    ctx.fillStyle=grad;ctx.fillRect(0,0,64,64);
    const tex=new T.CanvasTexture(canvas),mat=new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
    const o=new T.Mesh(new T.PlaneGeometry(1,1),mat);o.rotation.x=-Math.PI/2;return o;
  }
  function tracks() {
    const max=132,maxStrips=8,positions=new Float32Array(max*maxStrips*18),colors=new Float32Array(positions.length);
    const geo=new T.BufferGeometry(),pos=new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage),rgb=new T.BufferAttribute(colors,3).setUsage(T.DynamicDrawUsage);
    geo.setAttribute('position',pos);geo.setAttribute('color',rgb);geo.setDrawRange(0,0);
    const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,opacity:.83,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
    const object=new T.Mesh(geo,mat);object.frustumCulled=false;
    const shade=new T.Color(),rim=new T.Color(),powder=tint('#e6f0f4'),ice=tint('#87a7ba'),snowLip=tint('#f9fcfa');
    let previous=null,index=0,active=0;
    function clear(){previous=null;index=0;active=0;geo.setDrawRange(0,0);}
    function snowSection(v,d,x,lean,impact,alongX){
      const crossX=Math.sqrt(Math.max(0.,1-alongX*alongX)),worldX=center(d,'ski')+x,rows=[];
      const board=v.equipment==='snowboard',front=v.skiLoad||0;
      for(const side of (board?[lean>=0?-1:1]:[-1,1])){
        const binding=board?0:side*(.195+.023*Math.abs(lean));
        const outside=clamp(.32-side*lean*.57+Math.abs(lean)*.30+front*Math.abs(lean)*.26+impact*.37,.05,1);
        const width=board?.120+.043*outside:.039+.025*outside;
        const points=[];
        for(let j=0;j<5;j++){
          const profile=[-1,-.58,.33,1.00,1.64][j];
          const offset=binding+side*profile*width,dist=d-offset*alongX;
          const height=[.030,.023,.024,.039+outside*(board?.040:.027),.027][j];
          const wx=worldX+offset*crossX,local=wx-center(dist,'ski');
          const p=[wx,elevation(dist,'ski')+edgeHeight(local,dist,'ski')+height,-dist];
          const t=[.18,.38+.46*outside,.22+.29*outside,.12,0][j];
          shade.copy(powder).lerp(ice,t);
          if(j===3)shade.copy(snowLip).multiplyScalar(.99+.075*outside);
          if(j===4)shade.copy(powder).multiplyScalar(1.035);
          points.push({p,color:[shade.r,shade.g,shade.b]});
        }
        if(board&&side<0)points.reverse();
        rows.push(points);
      }
      return rows;
    }
    function sample(s,x,d,grounded,lean,impact,equipment,v){
      if(!grounded){previous=null;return;}
      if(previous&&Math.abs(d-previous.d)<.25)return;
      const valid=previous&&d>previous.d&&d-previous.d<5,board=s==='ski'&&equipment==='snowboard';
      const strips=s==='ski'&&!board?8:4;
      let at=index*strips*18;
      function vertex(p,c){
        positions[at]=p[0];positions[at+1]=p[1];positions[at+2]=p[2];
        colors[at]=c[0];colors[at+1]=c[1];colors[at+2]=c[2];at+=3;
      }
      let rows=null;
      if(s==='ski'){
        let slope=(center(d+.4,s)-center(d-.4,s))/.8+(v.vx||0)/Math.max(3,v.speed||0);
        if(valid)slope=(center(d,s)+x-center(previous.d,s)-previous.x)/(d-previous.d);
        const normalX=slope/Math.hypot(1,slope);
        rows=snowSection(v,d,x,lean,impact,normalX);
        if(valid){
          for(let b=0;b<rows.length;b++)for(let j=0;j<4;j++){
            const a=previous.rows[b][j],n=previous.rows[b][j+1],f=rows[b][j+1],e=rows[b][j];
            for(const corner of [a,n,f,a,f,e])vertex(corner.p,corner.color);
          }
        }
      }else if(valid){
        const gap=s==='skate'?.084:.012,width=s==='mtb'?.051:.020;
        for(const side of [-1,1])for(let lip=0;lip<2;lip++){
          const offset=side*(gap+(lip?width*1.4:0)),w=lip?width*.37:width;
          const a=point(previous.x+offset-w,previous.d,s,.034),b=point(previous.x+offset+w,previous.d,s,.034);
          const c=point(x+offset+w,d,s,.034),e=point(x+offset-w,d,s,.034);
          rim.copy(tint(s==='mtb'?(lip?'#c9a379':'#986f50'):(lip?'#bbb1b0':'#8b8385')));
          const col=[rim.r,rim.g,rim.b];for(const p of [a,b,c,a,c,e])vertex(p,col);
        }
      }
      if(valid){
        index=(index+1)%max;active=Math.min(max,active+1);pos.needsUpdate=rgb.needsUpdate=true;geo.setDrawRange(0,active*strips*6);
      }
      previous={x,d,rows};
    }
    return {object,clear,sample};
  }
  function spray() {
    const count=94,arr=new Float32Array(count*3),style=new Float32Array(count*2),g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(arr,3).setUsage(T.DynamicDrawUsage));
    g.setAttribute('plume',new T.BufferAttribute(style,2).setUsage(T.DynamicDrawUsage));
    const c=document.createElement('canvas');c.width=c.height=32;const ctx=c.getContext('2d');
    const glow=ctx.createRadialGradient(16,16,0,16,16,15);
    glow.addColorStop(0,'rgba(255,255,255,1)');glow.addColorStop(.43,'rgba(255,255,255,.75)');glow.addColorStop(1,'rgba(255,255,255,0)');
    ctx.fillStyle=glow;ctx.fillRect(0,0,32,32);
    const mat=new T.PointsMaterial({map:new T.CanvasTexture(c),color:0xffffff,size:.11,transparent:true,opacity:.82,depthWrite:false});
    mat.onBeforeCompile=shader=>{
      shader.vertexShader='attribute vec2 plume;varying float plumeFade;\n'+shader.vertexShader
        .replace('gl_PointSize = size;','gl_PointSize = size*plume.x;plumeFade=plume.y;');
      shader.fragmentShader='varying float plumeFade;\n'+shader.fragmentShader
        .replace('#include <alphatest_fragment>','diffuseColor.a*=plumeFade;\n#include <alphatest_fragment>');
    };
    const object=new T.Points(g,mat);object.frustumCulled=false;
    const seeds=Array.from({length:count},(_,i)=>[noise(i,3),noise(i,9),noise(i,14),noise(i,8)]);
    function update(v) {
      const speed=v.speed||0,air=v.air||0,impact=v.landingImpact||0;
      object.visible=v.sport!=='skate'&&air<.16&&speed>2&&v.mode!=='preview';if(!object.visible)return;
      const t=v.time||0,lean=v.lean||0,edge=Math.abs(lean),ski=v.sport==='ski';
      const load=clamp(v.skiLoad||0,-1,1),force=ski?clamp(edge*(.79+.38*Math.max(0,load))+impact*.65,0,1.32):edge;
      const active=Math.min(count,Math.round((ski?8:9)+force*(ski?64:25)+impact*21));
      mat.color.set(ski?(v.light==='night'?'#a7bfd2':v.light==='sunset'?'#f7e5cd':'#f0faff'):'#cead82');
      mat.size=(ski?.075:.065)+force*.073+impact*.045;
      for(let i=0;i<active;i++){
        const [phase,jitter,arc,sideSeed]=seeds[i],age=(phase+t*(1.45+arc*.59))%1;
        const outside=lean>=0?-1:1,side=sideSeed<.50+.42*edge?outside:-outside;
        const mist=ski&&i%4===1;
        const tail=.38+age*speed*(.09+arc*(mist?.18:.105));
        const release=1-Math.pow(1-age,1.8);
        const fan=side*(.16+release*(.09+force*(.50+jitter*1.5)+impact*.78));
        const x=v.x+fan-(v.vx||0)*age*(.055+arc*.057);
        const height=(1-age)*age*(.44+force*2.4+impact*2.0)*(.44+arc*.88);
        const p=point(x,v.distance-tail,v.sport,.042+height);
        arr[i*3]=p[0];arr[i*3+1]=p[1];arr[i*3+2]=p[2];
        style[2*i]=mist?(1.38+1.7*age)*(.67+arc*.57):(.35+.64*jitter)*(1.-age*.30);
        style[2*i+1]=(mist?.31:.95)*(1-age)*(1-age*.35);
      }
      g.setDrawRange(0,active);g.attributes.position.needsUpdate=g.attributes.plume.needsUpdate=true;
    }
    return {object,update};
  }
  function rockMaterial(skiFlag,lightRay) {
    const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false});
    const pixels=new Uint8Array(256*256*4);
    for(let j=0;j<256;j++)for(let i=0;i<256;i++){
      const index=(j*256+i)*4,value=Math.round(noise(i+27,j+148)*255);
      pixels[index]=pixels[index+1]=pixels[index+2]=value;pixels[index+3]=255;
    }
    mat.extensions={derivatives:true};
    const lattice=new T.DataTexture(pixels,256,256,T.RGBAFormat);
    lattice.wrapS=lattice.wrapT=T.RepeatWrapping;lattice.magFilter=T.LinearFilter;lattice.minFilter=T.LinearMipmapLinearFilter;lattice.generateMipmaps=true;lattice.needsUpdate=true;
    mat.addEventListener('dispose',()=>lattice.dispose());
    mat.onBeforeCompile=shader=>{
      shader.uniforms.snowMassif=skiFlag;shader.uniforms.rockNoise={value:lattice};shader.uniforms.massifLight={value:lightRay};
      shader.vertexShader='attribute vec3 ridgeSurface;varying vec3 ridgeFacets;varying vec3 mountainPos;varying vec3 contourNormal;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nridgeFacets=ridgeSurface;mountainPos=transformed;contourNormal=normal;');
      shader.fragmentShader=`uniform float snowMassif;uniform vec3 massifLight;varying vec3 ridgeFacets;varying vec3 mountainPos;varying vec3 contourNormal;
        uniform sampler2D rockNoise;
        float cragNoise(vec2 p){return texture2D(rockNoise,(p+.5)/256.).r;}
        float cragField(vec2 p){return cragNoise(p)*.57+cragNoise(p*2.07+8.3)*.29+cragNoise(p*4.23-3.1)*.14;}
        `+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        if(snowMassif>.5){
          vec2 wall=vec2(mountainPos.x+mountainPos.z*.25,mountainPos.y-mountainPos.z*.18);
          float warp=cragField(wall*.041+8.);
          vec2 incisionSpace=vec2(wall.x*.12+wall.y*.026+warp*2.55,wall.y*.034+warp*.73);
          float fissure=1.-smoothstep(.04,.24,abs(cragField(incisionSpace)-.48));
          float fold=sin(wall.y*.47+wall.x*.23+10.*warp+1.8*sin(wall.x*.076));
          float outcrop=cragField(wall*vec2(.115,.169)+warp*3.1);
          float rubble=cragNoise(wall*.69+5.3);
          float vein=smoothstep(.48,.86,fold)*smoothstep(.24,.67,outcrop);
          vec3 faceNormal=normalize(cross(dFdx(mountainPos),dFdy(mountainPos)));
          if(faceNormal.y<0.)faceNormal=-faceNormal;
          float mountainSnow=.27*smoothstep(20.,98.,mountainPos.y);
          float exposure=ridgeFacets.x-.47+mountainSnow+.42*(outcrop-.49)+.78*(cragField(incisionSpace)-.5)+.12*(fissure-.55);
          float split=cragNoise(wall*vec2(.36,.42)+vec2(warp*4.1,outcrop*2.7));
          float coverage=smoothstep(-.044,.049,exposure-.11*vein+.12*(split-.5)+.048*(rubble-.5));
          vec3 wideNormal=length(contourNormal)>.2?normalize(contourNormal):faceNormal;
          float facetLight=max(0.,dot(faceNormal,massifLight));
          float broadLight=max(0.,dot(wideNormal,massifLight));
          float light=clamp(.10+.96*mix(broadLight,facetLight,.31)+(warp-.5)*.10,0.,1.);
          vec3 granite=mix(vec3(.059,.096,.132),vec3(.39,.425,.42),light);
          float slip=wall.y*.91+wall.x*.31+warp*8.6+outcrop*2.9;
          float seam=smoothstep(.68,.93,sin(slip))*smoothstep(.26,.64,split);
          float lip=smoothstep(.89,.995,sin(slip+.71))*smoothstep(.35,.70,outcrop);
          float broken=1.-smoothstep(.030,.12,abs(cragField(vec2(wall.x*.26+wall.y*.08,wall.y*.10)+warp*2.7)-.49));
          granite*=.76+.31*outcrop-.12*vein+.26*rubble+.19*(split-.5)-.35*seam-.16*broken;
          granite+=vec3(.13,.122,.101)*lip+vec3(.068,.065,.053)*smoothstep(.2,.74,-fold)*(.4+.6*outcrop);
          vec3 powder=mix(vec3(.285,.462,.604),vec3(.99,.965,.879),light);
          float rill=smoothstep(.66,.84,fissure)*(.39+.61*cragNoise(wall*.27));
          powder*=1.-rill*.165*(.46+.54*(1.-light));
          vec3 face=mix(granite,powder,coverage);
          face=mix(face,vec3(.49,.65,.72),ridgeFacets.z);
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*face,.94);
        }`);
    };
    return mat;
  }
  function terrainLight(mat,state,surface='') {
    // The same world-space cone crosses track meshes, banks and gate poles.
    const road=surface==='mtb'||surface==='skate';
    mat.customProgramCacheKey=()=>'ridge-ground-'+surface;
    mat.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,state);
      const kind=surface==='mtb'?'trail':'rock';
      if(road){
        shader.uniforms.roadScan={value:ParkScans.texture(T,kind+'-diff')};
        shader.uniforms.roadMicro={value:ParkScans.texture(T,kind+'-nor')};
      }
      shader.vertexShader='varying vec3 ridgeWorld;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nridgeWorld=(modelMatrix*vec4(transformed,1.)).xyz;');
      shader.fragmentShader=(road?'uniform sampler2D roadScan,roadMicro;uniform vec3 surfaceSun;uniform float surfaceWet;\n':'')+'varying vec3 ridgeWorld;uniform float nightMode;uniform vec3 lampWorld;uniform vec2 lampDir;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        ${road?`
          vec2 uv=ridgeWorld.xz*${surface==='mtb'?'.32':'.84'};
          vec3 mineral=texture2D(roadScan,uv).rgb;
          vec2 slopes=texture2D(roadMicro,uv).xy*2.-1.;
          vec3 face=normalize(cross(dFdx(ridgeWorld),dFdy(ridgeWorld)));
          if(face.y<0.)face=-face;
          vec3 tangent=normalize(vec3(1.,-face.x/max(face.y,.2),0.));
          vec3 bitangent=normalize(cross(tangent,face));
          vec3 micro=normalize(face+(tangent*slopes.x+bitangent*slopes.y)*${surface==='mtb'?'.75':'.22'});
          float shade=dot(micro,surfaceSun)-dot(face,surfaceSun);
          float stone=clamp(dot(mineral,vec3(.2126,.7152,.0722))/${surface==='mtb'?'.236':'.113'},.35,1.9);
          diffuseColor.rgb*=(1.+${surface==='mtb'?'.47':'.23'}*(stone-1.))*(1.+.56*shade);
          vec2 basin=ridgeWorld.xz;
          float pool=surfaceWet*smoothstep(-.7,.85,sin(basin.x*.69+basin.y*.18)+.68*cos(basin.y*.47-basin.x*.22));
          vec3 eye=normalize(cameraPosition-ridgeWorld);
          float fresnel=pow(1.-max(0.,dot(eye,micro)),3.);
          float glitter=pow(max(0.,dot(reflect(-surfaceSun,micro),eye)),22.);
          diffuseColor.rgb*=1.-pool*.24;
          diffuseColor.rgb+=pool*(vec3(.13,.18,.22)*fresnel+vec3(.34,.32,.23)*glitter)*(1.-nightMode*.75);`:''}
        if(nightMode>.5){
          vec3 delta=ridgeWorld-lampWorld;
          float along=dot(delta.xz,lampDir),side=dot(delta.xz,vec2(-lampDir.y,lampDir.x));
          float width=2.2+.23*max(0.,along);
          float center=exp(-side*side/(width*width))*smoothstep(-5.,1.,along)*exp(-pow((along-6.)/15.,2.));
          float fringe=exp(-side*side/(width*width*2.9))*exp(-pow((along-4.)/15.,2.));
          float lamp=(center*.87+fringe*.19)*(1.-smoothstep(2.1,5.4,delta.y+along*.14));
          float reflector=smoothstep(.08,.45,diffuseColor.r-max(diffuseColor.g,diffuseColor.b));
          diffuseColor.rgb*=vec3(.080,.146,.262)+vec3(.94,.91,.79)*lamp+vec3(.57,.34,.18)*reflector;
        }`);
    };
    return mat;
  }
  function create(canvas,sharedRenderer) {
    let renderScale=sharedRenderer?sharedRenderer.getPixelRatio()/Math.min(window.devicePixelRatio||1,1.55):1;
    const renderer=sharedRenderer || new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false});
    renderer.outputColorSpace=T.SRGBColorSpace;
    renderer.shadowMap.type=T.PCFSoftShadowMap;
    const scene=new T.Scene(), camera=new T.PerspectiveCamera(54,1,.09,810);
    const state={nightMode:{value:0},lampWorld:{value:new T.Vector3()},lampDir:{value:new T.Vector2(0,-1)},surfaceSun:{value:new T.Vector3(-.6,.65,-.3)},surfaceWet:{value:0}};
    const flatMat=terrainLight(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),state);
    const skiFlag={value:0},rangeRay=new T.Vector3(-.63,.65,.20).normalize(),farMat=rockMaterial(skiFlag,rangeRay);
    const roadMats={};
    const ambient=new T.HemisphereLight(0xf2fcff,0xa6b3c0,1.65),sun=new T.DirectionalLight(0xffe6c5,2.1);
    const lamp=new T.PointLight(0xffe8bc,0,9,2);
    sun.position.set(-28,19,-10);scene.add(ambient,sun,lamp);
    const castSun=new T.DirectionalLight(0xffffff,0);
    castSun.castShadow=true;
    const shadowSize=canvas.clientWidth<700?768:1024;
    castSun.shadow.mapSize.set(shadowSize,shadowSize);
    Object.assign(castSun.shadow.camera,{left:-25,right:25,top:25,bottom:-25,near:.2,far:125});
    castSun.shadow.camera.updateProjectionMatrix();castSun.shadow.bias=-.00030;castSun.shadow.normalBias=.013;
    scene.add(castSun,castSun.target);
    let alpineMaterials=null,snowSurface=null,castsFor='';
    const ray=new T.Vector3();
    const views=window.RidgeViews?.create(),atmosphere=window.RidgeAtmosphere?.create(T,scene);
    const environment={scene,camera,sun,ambient,farMat,flatMat};
    const rider=window.RidgeRider.create(),shadow=shadowMesh(),trace=tracks(),dust=spray();
    terrainLight(trace.object.material,state);
    scene.add(rider.object,shadow,trace.object,dust.object);
    let lastCamera='',lastEquipment='',lastInspection=false;
    let active=null,sky=null,mountains=null,width=1,height=1,lastMode='',lastDistance=-100,lighting='';
    const courses=new Map(),pos=new T.Vector3(),look=new T.Vector3(),worldLook=new T.Vector3();
    let warming=null,disposed=false;
    const compilations=new Set();
    const stageYield=()=>new Promise(resolve=>setTimeout(resolve,0));
    function discard(object){
      if(!object)return;
      object.removeFromParent();
      object.traverse(o=>{if(o.geometry)o.geometry.dispose();});
    }
    function courseFor(s){
      if(!courses.has(s))courses.set(s,{sport:s,group:new T.Group(),sky:null,mountains:new T.Group(),layers:0,
        chunks:new Map(),items:null,courseKey:null,warm:new Set()});
      return courses.get(s);
    }
    function materials(s){
      if(s==='ski'&&window.RidgeAlpine&&!alpineMaterials){
        const leaves=terrainLight(new T.MeshBasicMaterial({map:window.RidgeAlpine.branchAtlas(T),vertexColors:true,alphaTest:.33,side:T.DoubleSide}),state);
        const wild=terrainLight(new T.MeshBasicMaterial({map:window.RidgeAlpine.snowTexture(T,true),vertexColors:true,side:T.DoubleSide}),state);
        const receiver=new T.ShadowMaterial({color:0x354d62,opacity:.48,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
        alpineMaterials={leaves,wild,receiver};
      }
      if(!roadMats[s])roadMats[s]=terrainLight(new T.MeshBasicMaterial({map:s==='ski'&&window.RidgeAlpine?window.RidgeAlpine.snowTexture(T,false):terrainTexture(s),vertexColors:true,side:T.DoubleSide}),state,s);
    }
    function initCourse(c){
      if(c.sky)return;
      materials(c.sport);
      if(c.sport==='ski'&&window.RidgeAlpine?.snowSurface&&!snowSurface){
        snowSurface=RidgeAlpine.snowSurface(T,rangeRay);
        snowSurface.bind(roadMats.ski,false);snowSurface.bind(alpineMaterials.wild,true);
      }
      c.sky=skyDome(palettes[c.sport]);c.group.add(c.sky,c.mountains);
    }
    function layerCount(c){return c.sport==='ski'&&window.RidgeAlpine&&window.RidgeRelief?1:3;}
    function addMountain(c){
      if(c.layers>=layerCount(c))return;
      const object=layerCount(c)===1?RidgeAlpine.massif(T,farMat):mountainRange(c.sport,c.layers,farMat);
      c.mountains.add(object);c.layers++;
    }
    function courseChunk(c,k){
      if(c.chunks.has(k))return;
      const entry=chunk(c.sport,k*64,64,roadMats[c.sport],flatMat,alpineMaterials);
      c.chunks.set(k,entry);c.group.add(entry);
    }
    function distanceOf(v){return v.mode==='preview'?({ski:40,mtb:39,skate:31})[v.sport]:(v.distance||0);}
    function courseKey(v){return (v.length||0)+'/'+(v.features||[]).length+'/'+((v.features||[])[0]?.id||'');}
    function populate(c,v,key){
      if(c.courseKey===key)return;
      discard(c.items);c.items=furniture(c.sport,v.features||[],v.length||0,flatMat);c.group.add(c.items);c.courseKey=key;
    }
    function switchSport(c){
      const s=c.sport;
      if(active)scene.remove(courses.get(active).group);
      active=s;lighting='';skiFlag.value=s==='ski'?1:0;const pal=palettes[s];
      scene.background=new T.Color(pal.mist);scene.fog=new T.FogExp2(pal.mist,s==='skate'?.0064:.005);
      sky=c.sky;mountains=c.mountains;scene.add(c.group);
      trace.clear();trace.object.material.color.set(0xffffff);
      ambient.groundColor.set(s==='ski'?'#b5cbd8':s==='mtb'?'#9d9b73':'#c9aa96');
      castSun.visible=Boolean(alpineMaterials&&s==='ski');lastDistance=-100;
    }
    function setLighting(s,night){
      const key=night?'night':'day';if(key===lighting)return;lighting=key;
      state.nightMode.value=night?1:0;sky.material.uniforms.night.value=night?1:0;
      scene.fog.color.set(night?'#30435e':palettes[s].mist);scene.fog.density=night?.006:s==='skate'?.0064:.005;
      farMat.color.set(night?'#47627e':'#ffffff');ambient.color.set(night?'#a8c8e4':'#f2fcff');
      ambient.intensity=night?.75:1.65;sun.color.set(night?'#c4d8ee':'#ffe6c5');sun.intensity=night?.84:2.1;lamp.intensity=night?5.1:0;
    }
    function resize() {
      width=Math.max(1,Math.round(canvas.clientWidth||canvas.parentElement.clientWidth||1));
      height=Math.max(1,Math.round(canvas.clientHeight||canvas.parentElement.clientHeight||1));
      const ratio=Math.min(window.devicePixelRatio||1,1.55)*renderScale;
      if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio);
      if(canvas.width!==Math.floor(width*ratio)||canvas.height!==Math.floor(height*ratio))renderer.setSize(width,height,false);
      camera.aspect=width/height;camera.updateProjectionMatrix();
    }
    function render(v,draw=true,complete=true){
      if(!width||canvas.clientWidth!==width||canvas.clientHeight!==height)resize();
      const s=v.sport||'ski',c=courseFor(s);
      initCourse(c);if(complete)while(c.layers<layerCount(c))addMountain(c);
      if(s!==active)switchSport(c);
      renderer.shadowMap.enabled=castSun.visible&&renderScale>.67;
      const night=v.light==='night';setLighting(s,night);sky.material.uniforms.clock.value=v.time||0;
      const d=distanceOf(v),x=v.x||0,air=v.air||0,part=Math.floor(d/64);
      if(complete){
        for(let k=part-1;k<=part+3;k++)courseChunk(c,k);
        for(const [k,entry] of c.chunks)if(k<part-1||k>part+3){discard(entry);c.chunks.delete(k);}
        populate(c,v,courseKey(v));
      }
      const xx=center(d,s)+x,yy=elevation(d,s),zz=-d,deltaCenter=(center(d+.55,s)-center(d-.55,s))/1.1;
      state.lampWorld.value.set(xx,yy+.2,zz);state.lampDir.value.set(deltaCenter+(v.lean||0)*.26,-1).normalize();
      lamp.position.set(xx-.48,yy+1.7,zz+1.05);
      const yaw=-Math.atan(deltaCenter), pitch=Math.atan((elevation(d+.55,s)-elevation(d-.55,s))/1.1);
      rider.object.position.set(xx,yy+air+.022,zz);
      rider.object.rotation.set(pitch,yaw-(v.lean||0)*.18,0,'YXZ');rider.update(v);
      shadow.position.set(xx+.16,yy+.036,zz+.10);
      shadow.rotation.set(-Math.PI/2+pitch,0,-yaw+.22,'YXZ');
      const shadowSize=1+air*.12;shadow.scale.set(1.16*shadowSize,2.09*shadowSize,1);shadow.material.opacity=castSun.visible?clamp(.39-air*.16,.06,.39):clamp(.83-air*.17,.24,.83);
      if(v.mode!==lastMode||v.equipment!==lastEquipment||d<lastDistance-.1||d-lastDistance>6)trace.clear();
      if(v.mode!=='preview')trace.sample(s,x,d,(v.grounded!==false)&&air<.09,v.lean||0,v.landingImpact||0,v.equipment,v);dust.update(v);
      const portrait=width/height<1.15,preview=v.mode==='preview'&&!v.inspectView,wide=v.cameraMode==='wide',t=v.time||0;
      let camFov;
      if(preview){
        const side=portrait?-1.49:-1.77,back=portrait?3.86:3.27;
        pos.set(xx+side,yy+1.32+(Math.sin(t*.33)*.025),zz+back);
        look.set(xx,yy+(portrait?.80:.86)+(night?.24:0),zz-.13);
        camFov=portrait?59:49;
        camera.setViewOffset(width,height,-width*(portrait?.11:.195),height*(portrait?.17:.015),width,height);
      }else{
        const compression=clamp(v.landingImpact||0,0,1),sh=(v.hit||0),jitter=Math.sin(t*44)*sh*.075;
        if(wide){
          const back=portrait?11.4:15.4, rise=portrait?4.3:5.0;
          const side=portrait?-1.65:-2.85;
          pos.set(center(d-back,s)+x*.37+side+jitter*.4,yy+rise+air*.20-compression*.16,zz+back);
          look.set(center(d+3,s)+x*.49,yy+.37+air*.16,zz-4.0);
          camFov=portrait?57:52;
        }else{
          const followX=center(d-3.9,s)+x*.75+.64;
          pos.set(followX+jitter,yy+2.20+air*.34+jitter*.55-compression*(s==='mtb'?.32:.20),zz+4.45);
          look.set(center(d+10,s)+x*.55,yy-.22+air*.22-compression*.13,zz-8.6);
          camFov=(portrait?66:57)+Math.min(5,(v.speed||0)*.17);
        }
        camera.clearViewOffset();
      }
      if(v.mode!==lastMode||v.cameraMode!==lastCamera||Boolean(v.inspectView)!==lastInspection||lastDistance<0||Math.abs(d-lastDistance)>6){
        camera.position.copy(pos);worldLook.copy(look);
      }else{
        // A time-based filter follows lateral motion while preserving distance to the rider.
        const follow=preview?1:clamp(.16+Math.abs(d-lastDistance)*.54,.16,1);
        camera.position.lerp(pos,follow);worldLook.lerp(look,follow);
      }
      camera.fov=camFov;camera.aspect=width/height;camera.updateProjectionMatrix();camera.lookAt(worldLook);
      views?.apply(camera,rider,v,{pos,look:worldLook,pitch,yaw});camera.updateMatrixWorld();
      sky.position.copy(camera.position);mountains.position.set(camera.position.x*.90,yy,-d);
      Object.assign(environment,{sky,roadMat:roadMats[s],mountains,night});
      atmosphere?.update(v,environment);
      state.surfaceSun.value.copy(sun.position).normalize();
      state.surfaceWet.value=v.weather==='snowfall'?1:v.weather==='inversion'?.28:0;
      if(castSun.visible){
        const gear=s+(v.equipment||'');
        if(castsFor!==gear){rider.object.traverse(o=>{if(o.isMesh)o.castShadow=true;});castsFor=gear;}
        castSun.target.position.set(xx,yy+1,zz-5);
        ray.copy(sun.position).normalize();
        if(night)ray.set(-.46,.74,-.22).normalize();else {ray.y=Math.max(.24,ray.y);ray.normalize();}
        castSun.position.copy(castSun.target.position).addScaledVector(ray,53);
        rangeRay.copy(ray);snowSurface?.update(v);trace.object.material.color.copy(roadMats[s].color);
        alpineMaterials.wild.color.copy(roadMats[s].color).lerp(flatMat.color,.20);
        alpineMaterials.leaves.color.copy(flatMat.color);
        const directLight=night?.24:v.light==='sunset'?.56:.46;
        const cloudCover=v.weather==='snowfall'?.28:v.weather==='flurry'?.78:1;
        alpineMaterials.receiver.opacity=directLight*cloudCover;
      }
      if(draw)renderer.render(scene,camera);
      lastMode=v.mode;lastCamera=v.cameraMode;lastDistance=d;lastEquipment=v.equipment;lastInspection=Boolean(v.inspectView);
    }
    // The terrain records also serve normal rendering: picking or entering a
    // course halfway through preparation never duplicates a mountain or chunk.
    function warmStamp(v,part,key){
      return [key,part,v.equipment||(v.sport==='ski'?'skis':v.sport),v.weather||'clear',v.light||'day',renderScale>.67].join('/');
    }
    function prepare(v,mapCoversCanvas){
      if(!v.sport)v={...v,sport:'ski'};
      const stillSelected=mapCoversCanvas||(()=>true);
      if(disposed||!stillSelected())return Promise.resolve();
      const c=courseFor(v.sport),part=Math.floor(distanceOf(v)/64),key=courseKey(v);
      const stamp=warmStamp(v,part,key);
      if(warming?.c===c&&warming.stamp===stamp){
        warming.valid=stillSelected;warming.covered=Boolean(mapCoversCanvas);return warming.promise;
      }
      const work={c,stamp,valid:stillSelected,covered:Boolean(mapCoversCanvas)};
      warming=work;
      const valid=()=>!disposed&&warming===work&&work.valid();
      work.promise=(async()=>{
        if(!valid())return;
        if(c.sport==='ski')await window.RidgeAlpineMaps?.ready;
        if(!valid())return;
        initCourse(c);
        const missing=!c.chunks.has(part)||!c.chunks.has(part-1)||!c.chunks.has(part+1)||!c.chunks.has(part+2)||!c.chunks.has(part+3);
        if(!missing&&c.courseKey===key&&c.warm.has(stamp))return;
        if(!c.layers){await stageYield();if(!valid())return;addMountain(c);}
        if(!c.chunks.has(part)){await stageYield();if(!valid())return;courseChunk(c,part);}
        await stageYield();if(!valid())return;
        render(v,false,false);
        let compilation;
        if(renderer.compileAsync){
          // Three's default compile traverses invisible objects too. Launch
          // compilation on one actual course segment while the rest is built.
          const visible=new T.Group();
          scene.traverseVisible(o=>{if(o.material)visible.add(o.clone(false));});
          compilation=renderer.compileAsync(visible,camera,scene);
          compilations.add(compilation);
          const settled=()=>compilations.delete(compilation);
          compilation.then(settled,settled);
        }
        while(c.layers<layerCount(c)){
          await stageYield();if(!valid())return;addMountain(c);
        }
        const textureSet=[roadMats[c.sport].map];
        if(c.sport==='ski'&&alpineMaterials)textureSet.push(alpineMaterials.leaves.map,alpineMaterials.wild.map);
        for(const map of textureSet){
          await stageYield();if(!valid())return;renderer.initTexture?.(map);
        }
        for(let k=part-1;k<=part+3;k++){
          if(c.chunks.has(k))continue;
          await stageYield();if(!valid())return;courseChunk(c,k);
        }
        if(c.courseKey!==key){
          await stageYield();if(!valid())return;populate(c,v,key);
        }
        await compilation;
        await stageYield();if(!valid())return;
        // The map controller guarantees opaque coverage for this guarded draw.
        if(work.covered){render(v);c.warm.add(stamp);}
      })().finally(()=>{if(warming===work)warming=null;});
      return work.promise;
    }
    function dispose(){
      if(disposed)return;
      disposed=true;warming=null;
      if(compilations.size)Promise.allSettled([...compilations]).then(release);
      else release();
    }
    function release(){
      for(const c of courses.values()){
        c.sky?.material.dispose();discard(c.group);
      }
      courses.clear();
      for(const mat of Object.values(roadMats)){mat.map.dispose();mat.dispose();}
      shadow.material.map.dispose();discard(shadow);shadow.material.dispose();
      discard(trace.object);trace.object.material.dispose();discard(dust.object);dust.object.material.map.dispose();dust.object.material.dispose();
      const riderMats=new Set();rider.object.traverse(o=>{if(o.material)riderMats.add(o.material);});discard(rider.object);for(const m of riderMats)m.dispose();
      atmosphere?.dispose();views?.dispose?.();castSun.shadow.dispose();
      if(alpineMaterials){
        for(const mat of Object.values(alpineMaterials)){mat.map?.dispose();mat.dispose();}
      }
      snowSurface?.dispose();flatMat.dispose();farMat.dispose();renderer.dispose();
    }
    function show(v){
      if(!v.sport)v={...v,sport:'ski'};
      if(warming)warming=null;
      render(v);
      if(v.mode==='preview'){
        const c=courses.get(v.sport);
        c.warm.add(warmStamp(v,Math.floor(distanceOf(v)/64),c.courseKey));
      }
    }
    resize();return {render:show,prepare,resize,dispose,setScale(value){renderScale=value;resize()}};
  }
  window.RidgeWorld={create,sample:(sport,d,offset=0)=>({x:center(d,sport)+offset,y:elevation(d,sport)+edgeHeight(offset,d,sport)})};
})();
