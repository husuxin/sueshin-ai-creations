// Xuhui exterior study. Local east is +Z and north is +X. Dimensions are
// approximate; the gate silhouette and library bays are modelled in the round.
window.buildXuhui = function buildXuhui(A) {
  const T = A.T, root = A.group(A.scene);
  const {group,box,cyl,sphere,mesh,tree,ground,path,lawn} = A;
  const stone = A.finish('cutstone',0xd1c6ad,1,1,.5), darkStone = A.finish('cutstone',0x928c81,1,1,.55);
  const redBrick = 0xa4543b, darkBrick = 0x85503c, cream = 0xe0d6be;
  const tile = 0x3f5838, tileLip = 0x536847;
  const greyWall = A.brick(0x888880,0xacaaa0,7,5);
  const redWall = A.brick(0xa85e48,0xc79779,3,6);
  const B = (p,c,x,y,z,w,h,d) => box(p,c,x,y,z,w,h,d);
  const S = (p,c,x,y,z,rx,ry,rz) => sphere(p,c,x,y,z,rx,ry,rz);
  const C = (p,c,x,y,z,rt,rb,h,n=16) => cyl(p,c,x,y,z,rt,rb,h,n);
  function beam(p,c,a,b,r,n=8,rEnd=r) {
    const start = new T.Vector3(...a), end = new T.Vector3(...b);
    const axis = end.clone().sub(start), center = start.clone().lerp(end,.5);
    const m=C(p,c,center.x,center.y,center.z,rEnd,r,axis.length(),n);
    m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize());
    return m;
  }
  function polygon(p,c,xy,z,d) {
    const shape=new T.Shape();shape.moveTo(...xy[0]);
    for(const v of xy.slice(1))shape.lineTo(...v);
    shape.closePath();
    const g=new T.ExtrudeGeometry(shape,{depth:d,bevelEnabled:false,curveSegments:8});
    const o=mesh(p,g,c,0,0,z);return o;
  }
  function plate(p,canvas,x,y,z,w,h) {
    const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
    return mesh(p,new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map:tex,roughness:.89}),x,y,z);
  }
  function chineseSign(p,text,x,y,z,w,h,vertical=false) {
    const can=document.createElement('canvas');can.width=vertical?128:720;can.height=vertical?600:170;
    const ctx=can.getContext('2d');ctx.fillStyle=vertical?'#eee8cd':'#d7c49b';ctx.fillRect(0,0,can.width,can.height);
    ctx.strokeStyle=vertical?'#9c9581':'#977959';ctx.lineWidth=4;ctx.strokeRect(4,4,can.width-8,can.height-8);
    ctx.fillStyle='#363329';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font=(vertical?'82':'105')+'px "STKaiti","Kaiti SC","Songti SC",serif';
    if(vertical) Array.from(text).forEach((t,i)=>ctx.fillText(t,can.width*.51,(i+.5)*can.height/text.length));
    else Array.from(text).forEach((t,i)=>ctx.fillText(t,(i+.52)*can.width/text.length,can.height*.52));
    plate(p,can,x,y,z,w,h);
  }
  function profile(xHalf,yEave,zHalf) {
    // Raised tips and a concave sweep; the hipped ends open the silhouette.
    const rows=22,cols=64,verts=[],idx=[],uv=[];
    const sample=(u,v,side)=>{
      const a=Math.abs(u),endLift=Math.pow(a,9);
      const sweep=T.MathUtils.smoothstep(v,.41,1);
      const x=u*(xHalf-(1-sweep)*2.18);
      const z=side*v*zHalf;
      const y=yEave+2.55*Math.pow(1-v,1.54)+.47*endLift*(.44+.56*v);
      return [x,y,z];
    };
    for(const side of [-1,1]){
      const base=verts.length/3;
      for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
        const u=2*i/cols-1,v=j/rows;verts.push(...sample(u,v,side));uv.push(i/cols,v);
        if(i<cols&&j<rows){const a=base+j*(cols+1)+i;idx.push(a,a+cols+1,a+1,a+1,a+cols+1,a+cols+2);}
      }
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
    return {g,sample};
  }
  function tip(p,side,z=0) {
    const e=group(p,side*6.61,7.72,z);e.scale.x=side;
    const outline=[[-.24,0],[.23,.05],[.51,.34],[.53,.60],[.32,.85],[.13,.81],[.04,.61],[.22,.54],[.23,.38],[.01,.30],[-.14,.31],[-.22,.53],[-.34,.61],[-.45,.56],[-.44,.41],[-.23,.15]];
    polygon(e,tileLip,outline,-.105,.21);
    const scroll=[];
    for(let i=0;i<=20;i++){
      const t=i/20,r=.146*(1-t*.86),a=t*5.45+.3;
      scroll.push(new T.Vector3(.145+Math.cos(a)*r,.621+Math.sin(a)*r,.119));
    }
    mesh(e,new T.TubeGeometry(new T.CatmullRomCurve3(scroll),22,.021,6,false),0x99a06a);
    const curve=new T.CatmullRomCurve3([[-.18,.17,.118],[-.08,.20,.118],[.015,.16,.118],[.11,.19,.118],[.165,.31,.118]].map(v=>new T.Vector3(...v)));
    mesh(e,new T.TubeGeometry(curve,15,.028,6,false),0xc7b06c);
  }
  function guardian(p,side) {
    // Site-specific white-stone pair. The two inner forepaws are raised at
    // different heights, while the outer paws carry the weight on the plinth.
    const base=group(p,side*4.86,0,4.05);
    const limestone=0xd3d0c0,polish=0xe0ddce,patina=0xbcbbaa,cut=0x919283;
    const can=document.createElement('canvas');can.width=can.height=128;
    const ctx=can.getContext('2d');ctx.fillStyle='#d7d5c8';ctx.fillRect(0,0,128,128);
    for(let i=0;i<3800;i++){
      const f=Math.sin(i*78.325)*43758.546,r=f-Math.floor(f);
      ctx.fillStyle=r>.5?'#59533a1a':'#fffcdf32';ctx.fillRect((i*47)%128,Math.floor(r*128),.7+r,1);
    }
    const grain=new T.CanvasTexture(can);grain.colorSpace=T.SRGBColorSpace;grain.wrapS=grain.wrapT=T.RepeatWrapping;
    const carved=new T.MeshStandardMaterial({map:grain,roughness:.93,bumpMap:grain,bumpScale:.003});
    function cord(q,points,r,col=patina){
      const curve=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)));
      return mesh(q,new T.TubeGeometry(curve,Math.max(8,points.length*2),r,6,false),col);
    }
    function loft(q,levels,col){
      // Each section contains y, half width, half depth and longitudinal centre.
      const rings=levels.map(([y,w,d,z])=>new T.Vector3(w,y,d)),center=new T.CatmullRomCurve3(levels.map(([y,w,d,z])=>new T.Vector3(0,y,z)));
      const profile=new T.CatmullRomCurve3(rings),v=[],uv=[],indices=[];
      const rows=(levels.length-1)*3,n=32;
      for(let j=0;j<=rows;j++){
        const t=j/rows,a=profile.getPoint(t),z0=center.getPoint(t).z;
        for(let i=0;i<=n;i++){
          const ang=2*Math.PI*i/n;v.push(a.x*Math.sin(ang),a.y,z0+a.z*Math.cos(ang));uv.push(i/n,t);
          if(j<rows&&i<n){const k=j*(n+1)+i;indices.push(k,k+1,k+n+1,k+1,k+n+2,k+n+1);}
        }
      }
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();return mesh(q,g,col);
    }
    // High square Xumizuo with rebated waist, lotus skirt and a triangular
    // carved cloth hanging down each face, all visible in frontal photographs.
    B(base,patina,0,.07,0,1.12,.14,1.24);
    B(base,limestone,0,.24,0,1.12,.20,1.24);
    B(base,polish,0,.38,0,1.15,.095,1.27);
    B(base,carved,0,.54,0,.99,.25,1.12);
    B(base,limestone,0,.72,0,1.09,.12,1.21);
    B(base,carved,0,.88,0,1.15,.24,1.27);
    B(base,polish,0,1.02,0,1.19,.075,1.30);
    for(let face=0;face<4;face++){
      const f=group(base);f.rotation.y=face*Math.PI/2;
      const depth=face%2?.56:.625;
      const width=face%2?1.19:1.06;
      for(let j=0;j<7;j++){
        const x=(j-3)*width/7;
        const petal=polygon(f,limestone,[[x-.070,.42],[x-.066,.27],[x-.037,.22],[x,.205],[x+.043,.22],[x+.065,.27],[x+.069,.42]],depth,.009);
        petal.castShadow=false;
        cord(f,[[x-.061,.31,depth+.011],[x,.235,depth+.011],[x+.061,.31,depth+.011]],.009,patina);
      }
      polygon(f,carved,[[-.35,.91],[0,.25],[.35,.91]],depth+.012,.026);
      for(const s of [-1,1])cord(f,[[s*.36,.912,depth+.044],[s*.29,.748,depth+.044],[s*.15,.50,depth+.044],[0,.247,depth+.044]],.015,polish);
      for(let j=0;j<3;j++){
        const y=.53+j*.105;
        for(const s of [-1,1])cord(f,[[0,y,depth+.045],[s*.073,y+.025,depth+.05],[s*(.098+j*.017),y+.093,depth+.045],[s*.026,y+.074,depth+.044]],.0125,patina);
      }
      cord(f,[[-.47,.86,depth+.038],[-.40,.838,depth+.038],[-.33,.876,depth+.038],[-.26,.902,depth+.038],[-.22,.87,depth+.038]],.018,polish);
      cord(f,[[.47,.86,depth+.038],[.40,.838,depth+.038],[.33,.876,depth+.038],[.26,.902,depth+.038],[.22,.87,depth+.038]],.018,polish);
    }
    // In the gate photograph the front-on lion is muscular, with a barrel
    // chest, a heavy brow and a single carved lip projecting over the open jaw.
    const g=group(base,0,1.065,-.015);g.rotation.y=-side*.095;
    loft(g,[[.09,.13,.16,-.035],[.17,.25,.29,-.075],[.39,.315,.35,-.072],[.63,.392,.40,-.012],[.82,.405,.37,.018],[.99,.308,.28,.05],[1.11,.236,.22,.07]],carved);
    for(const s of [-1,1]){
      const hip=S(g,carved,s*.242,.332,-.204,.185,.282,.254);hip.rotation.x=.14;
      const hind=S(g,limestone,s*.245,.122,-.264,.198,.097,.204);hind.rotation.z=.06*s;
    }
    const tail=cord(g,[[side*.17,.20,-.425],[side*.34,.31,-.398],[side*.345,.54,-.338],[side*.259,.62,-.355],[side*.208,.558,-.395]],.073,patina);
    tail.castShadow=true;
    const head=group(g,0,.04,.005);head.rotation.x=-.05;head.rotation.z=-side*.035;
    // The smooth forehead extends down into a hood-like brow ridge. Cheek
    // curls remain behind it. The dark opening under the muzzle is recessed.
    loft(head,[[.96,.16,.14,.14],[1.055,.305,.235,.107],[1.23,.374,.282,.062],[1.43,.345,.284,.042],[1.574,.277,.24,.025],[1.633,.161,.147,.032],[1.65,.014,.015,.022]],carved);
    for(const s of [-1,1]){
      const cheek=S(head,limestone,s*.239,1.24,.253,.155,.136,.130);cheek.rotation.z=s*.20;
      const eye=S(head,cut,s*.165,1.38,.303,.106,.038,.044);eye.rotation.z=s*.21;
      S(head,limestone,s*.163,1.387,.341,.050,.037,.021);
    }
    // The brow and forehead form one mass of stone. Shallow flutes break
    // its lower edge into lobes without turning the brow into separate beads.
    const bp=[],bu=[],bi=[],hRows=16,wCols=48;
    for(let j=0;j<=hRows;j++)for(let i=0;i<=wCols;i++){
      const u=i/wCols*2-1,v=j/hRows,edge=Math.max(0,1-u*u);
      const x=u*.321,yBase=1.357+.041*Math.abs(u)+.010*Math.cos(u*21);
      const y=yBase+v*(.089+.220*Math.sqrt(edge));
      const ripple=.014*Math.cos(u*24+.18*Math.sin(u*10))*Math.pow(1-v,2);
      const z=.342+.046*edge+.024*Math.sin(Math.PI*v)-.161*v*v-.086*u*u+ripple;
      bp.push(x,y,z);bu.push(i/wCols,v);
      if(i<wCols&&j<hRows){const k=j*(wCols+1)+i;bi.push(k,k+1,k+wCols+1,k+1,k+wCols+2,k+wCols+1);}
    }
    const brow=new T.BufferGeometry();brow.setAttribute('position',new T.Float32BufferAttribute(bp,3));
    brow.setAttribute('uv',new T.Float32BufferAttribute(bu,2));brow.setIndex(bi);brow.computeVertexNormals();mesh(head,brow,carved);
    const mouth=loft(head,[[1.012,.154,.035,.292],[1.054,.242,.075,.319],[1.12,.258,.075,.321],[1.167,.197,.053,.331]],cut);
    mouth.castShadow=false;
    const chin=S(head,carved,0,1.031,.319,.266,.061,.115);chin.rotation.x=.10;
    cord(head,[[-.232,1.048,.346],[-.141,1.016,.412],[0,1.021,.431],[.151,1.024,.407],[.238,1.058,.35]],.029,limestone);
    const muzzle=loft(head,[[1.126,.198,.065,.322],[1.174,.295,.106,.348],[1.234,.291,.126,.347],[1.289,.234,.122,.331],[1.326,.147,.097,.312]],polish);
    muzzle.rotation.z=side*.028;
    for(const s of [-1,1]){
      S(head,patina,s*.065,1.256,.458,.032,.017,.010);
      cord(head,[[s*.016,1.229,.449],[s*.084,1.255,.456],[s*.157,1.253,.438],[s*.211,1.219,.415],[s*.237,1.236,.389]],.009,limestone);
      cord(head,[[s*.092,1.207,.448],[s*.129,1.193,.447],[s*.174,1.201,.436],[s*.185,1.222,.426]],.0075,patina);
      if(s===-side)C(head,limestone,s*.153,1.126,.392,.038,.018,.072,8);
    }
    // Rows of flattened curls sweep around the temples and behind the ears.
    // Each lock has its own spiral groove, keeping a scalloped outline.
    for(const s of [-1,1])for(let k=0;k<6;k++){
      const y=1.01+k*.113, x=s*(.318+.059*Math.sin(k*.74));
      const a=group(head,x,y,.054-.03*k);
      const lock=S(a,carved,0,0,0,.138,.158,.152);lock.rotation.z=s*(.33+k*.06);
      const scroll=[];
      for(let j=0;j<=12;j++){
        const t=j/12,angle=t*Math.PI*1.63+.3,r=.108*(1-.85*t);
        scroll.push([s*Math.cos(angle)*r,Math.sin(angle)*r*1.12,.095+.046*t]);
      }
      cord(a,scroll,.015,patina);
    }
    for(let k=0;k<5;k++){
      const angle=(k-2)*.48,x=.29*Math.sin(angle),y=1.52+.15*Math.cos(angle);
      S(head,carved,x,y,-.058,.118,.124,.120);
      cord(head,[[x-.064,y+.012,.047],[x-.040,y+.074,.039],[x+.011,y+.082,.039],[x+.054,y+.051,.041],[x+.033,y+.018,.047]],.013,patina);
    }
    for(let i=0;i<8;i++){
      const a=i*Math.PI/7-Math.PI/2;
      S(head,carved,.34*Math.sin(a),1.27+.24*Math.cos(a),-.214,.14,.188,.14);
    }
    // Broad neck harness and pendant with a carved ring rather than a tuft.
    cord(g,[[-.355,.881,.178],[-.257,.831,.301],[0,.783,.402],[.257,.831,.301],[.355,.881,.178]],.039,limestone);
    cord(g,[[-.381,.784,.192],[-.272,.734,.302],[0,.687,.395],[.272,.734,.302],[.381,.784,.192]],.022,patina);
    for(let i=0;i<7;i++){
      const a=i*2*Math.PI/7,m=S(g,polish,.051*Math.sin(a),.767+.052*Math.cos(a),.431,.019,.032,.018);
      m.rotation.z=-a;
    }
    S(g,patina,0,.767,.449,.022,.023,.014);
    const torus=new T.TorusGeometry(.069,.011,6,22);
    mesh(g,torus,patina,0,.767,.428);
    S(g,limestone,0,.642,.407,.096,.097,.066);
    cord(g,[[-.056,.641,.469],[0,.627,.475],[.051,.637,.467]],.010,patina);
    for(const s of [-1,1]){
      const raised=s===-side, lift=raised?.172:0;
      const leg=group(g,s*.262,0,.106);
      loft(leg,[[.034+lift,.107,.133,.217],[.10+lift,.126,.153,.224],[.226+lift,.092,.091,.169],[.40+lift*.5,.101,.105,.119],[.627,.118,.117,.075],[.742,.130,.138,.032]],carved);
      for(let k=0;k<4;k++){
        const x=(k-1.5)*.060;const z=.307+.024*(1-Math.abs(x)*6);
        const toe=S(leg,limestone,x,.079+lift,z,.047,.066,.091);toe.rotation.x=.26;
        S(leg,polish,x,.052+lift,z+.072,.023,.023,.030);
      }
      if(raised){
        if(side===1){
          // The ball is held against the plinth by the right-hand guardian.
          S(leg,carved,0,.116,.23,.150,.132,.150);
          cord(leg,[[-.122,.092,.309],[-.062,.119,.365],[.007,.145,.372],[.107,.147,.321]],.012,patina);
        }else{
          B(leg,carved,0,.082,.208,.276,.14,.262);
          B(leg,limestone,0,.144,.211,.265,.039,.275);
          S(leg,patina,0,.17,.240,.096,.036,.109);
        }
      }
    }
  }
  function lamp(p,x,z) {
    const g=group(p,x,0,z);
    B(g,stone,0,.14,0,1.08,.28,1.08);
    B(g,darkStone,0,.36,0,.90,.17,.90);
    B(g,stone,0,1.06,0,.76,1.30,.76);
    B(g,darkStone,0,1.80,0,.90,.18,.90);
    C(g,stone,0,2.10,0,.28,.42,.50,8);C(g,stone,0,2.62,0,.19,.28,.62,8);
    C(g,darkStone,0,2.97,0,.26,.25,.11,8);
    C(g,0x637063,0,3.30,0,.21,.14,.47,6);C(g,0xb9c4b0,0,3.50,0,.205,.148,.31,6);
    C(g,0x536258,0,3.72,0,.055,.29,.21,6);C(g,darkStone,0,3.87,0,.04,.05,.10);
  }
  function paintedLintel(p,z){
    const c=document.createElement('canvas');c.width=1536;c.height=124;
    const ctx=c.getContext('2d'),h=c.height;
    ctx.fillStyle='#476063';ctx.fillRect(0,0,1536,h);
    const poly=(xy,color,stroke)=>{
      ctx.beginPath();ctx.moveTo(...xy[0]);for(const q of xy.slice(1))ctx.lineTo(...q);ctx.closePath();ctx.fillStyle=color;ctx.fill();
      if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=3;ctx.stroke();}
    };
    for(let k=0;k<5;k++){
      const start=k*307.2;
      ctx.save();ctx.translate(start,0);
      ctx.fillStyle='#b29f72';ctx.fillRect(2,7,302,110);
      ctx.fillStyle='#83a9a3';ctx.fillRect(4,10,298,104);
      for(const sign of [-1,1]){
        ctx.save();if(sign===1){ctx.translate(306,0);ctx.scale(-1,1);}
        poly([[0,10],[24,10],[46,61],[24,114],[0,114],[19,61]],'#632f25');
        poly([[9,15],[22,15],[41,61],[22,109],[9,109],[29,61]],'#d3ab66');
        ctx.fillStyle='#ead9af';ctx.beginPath();ctx.arc(55,62,20,0,7);ctx.fill();
        for(let j=0;j<9;j++){const a=j*Math.PI*2/9;ctx.fillStyle='#486064';ctx.beginPath();ctx.arc(55+Math.cos(a)*13,62+Math.sin(a)*13,2.8,0,7);ctx.fill();}
        ctx.fillStyle='#c58941';ctx.beginPath();ctx.arc(55,62,7,0,7);ctx.fill();ctx.restore();
      }
      poly([[81,27],[226,27],[243,61],[226,97],[81,97],[64,61]],'#6c4032','#d4ac61');
      poly([[87,36],[220,36],[232,61],[220,86],[87,86],[76,61]],'#80a8a1','#bcb07f');
      ctx.restore();
    }
    for(const y of [3,h-6]){ctx.fillStyle='#d2ad68';ctx.fillRect(0,y,1536,4);}
    plate(p,c,0,4.757,z,15.97,.44);
    for(const side of [-1,1])B(p,0xe5bd62,side*5.21,4.485,2.112,5.57,.122,.02);
    // Richer brackets around the central opening have diamond patterns.
    for(const x of [-2.42,2.42]){
      const can=document.createElement('canvas');can.width=can.height=96;const brush=can.getContext('2d');
      brush.fillStyle='#6a3829';brush.fillRect(0,0,96,96);
      for(const [rad,col] of [[40,'#d1aa67'],[34,'#779d94'],[24,'#9e5542'],[17,'#ddd2a1'],[8,'#688780']]){
        brush.fillStyle=col;brush.beginPath();brush.moveTo(48,48-rad);brush.lineTo(48+rad,48);brush.lineTo(48,48+rad);brush.lineTo(48-rad,48);brush.fill();
      }
      plate(p,can,x,4.76,z+.012,.46,.46);
    }
  }
  function gate() {
    const p=group(root),salmon=A.finish('faircrete',0xc98e77,4,2.6,.19),verm=0x9c4a36,wood=0x733c2e;
    for(const side of [-1,1]) {
      const x=side*5.22;
      B(p,stone,x,.19,0,5.62,.38,4.30);
      B(p,0xdfd7c3,x,.80,0,5.56,1.00,4.20);
      B(p,salmon,x,2.99,0,5.56,3.48,4.20);
      for(const z of [-2.02,2.02]){
        B(p,verm,side*2.50,2.63,z,.22,4.58,.39);
        B(p,wood,side*2.34,2.54,z,.13,4.64,.32);
        const leaf=group(p,side*2.25,0,z*.30);leaf.rotation.y=side*.25;
        B(leaf,0x8e432e,0,2.37,0,.17,4.46,2.14);
        const face=side*.104;
        for(const yy of [.95,2.11,3.27]){
          B(leaf,0x743e31,face,yy,0,.025,.96,1.79);
          for(const zz of [-.87,.87])B(leaf,0x99513c,face*1.15,yy,zz,.034,.95,.042);
          for(const lip of [-.465,.465])B(leaf,0x98543f,face*1.15,yy+lip,0,.034,.043,1.76);
        }
      }
      for(const z of [-2.23,2.20])B(p,wood,x,4.79,z,5.91,.23,.24);
      const sidewall=group(p,side*16,0,-.25);B(sidewall,salmon,0,.89,0,16,1.78,.49);
      B(sidewall,stone,0,.17,0,16,.34,.52);
      for(const k of [-1,1])B(sidewall,tileLip,0,1.82,k*.10,16,.12,.40);
      for(let i=0;i<53;i++){const x=-7.80+i*.30;beam(sidewall,tile,[x,1.96,-.23],[x,1.86,.23],.043,7);}
      guardian(p,side);lamp(p,side*8.80,4.27);tip(p,side);
    }
    B(p,wood,0,4.80,0,15.99,.58,4.56);
    B(p,0x624534,0,4.99,0,17.00,.25,5.51);
    for(const s of [-1,1]) {
      for(let i=-15;i<=15;i++){
        B(p,0x675b43,i*.52,4.90,s*2.51,.19,.25,.43);
        S(p,0xa49165,i*.52,5.03,s*2.71,.104,.085,.05);
      }
      B(p,0x743e2a,0,4.40,s*1.80,4.82,.30,.34);
      B(p,0x847154,0,4.56,s*1.80,4.91,.07,.38);
    }
    const roof=profile(9.00,5.00,3.18);
    const glaze=document.createElement('canvas');glaze.width=glaze.height=256;
    const gc=glaze.getContext('2d');gc.fillStyle='#39543f';gc.fillRect(0,0,256,256);
    for(let j=0;j<18;j++){
      gc.fillStyle='#8d9c6b';gc.fillRect(0,j*256/18,256,1.2);
      gc.fillStyle='#394f3b';gc.fillRect(0,j*256/18+1.2,256,1.3);
    }
    const gm=new T.CanvasTexture(glaze);gm.colorSpace=T.SRGBColorSpace;gm.anisotropy=4;
    const roofMat=new T.MeshPhysicalMaterial({map:gm,roughness:.42,clearcoat:.55,clearcoatRoughness:.24,envMapIntensity:.58,side:T.DoubleSide});
    const enamel=[0x435840,0x465f41,0x4f6748].map(color=>new T.MeshPhysicalMaterial({color,
      roughness:.37,clearcoat:.65,clearcoatRoughness:.20,envMapIntensity:.66}));
    mesh(p,roof.g,roofMat);
    for(const s of [-1,1]){
      // Raised glazed tile courses run from the ridge to the eaves.
      for(let i=-40;i<=40;i++){
        const u=i/40;const pts=[];
        for(let j=0;j<=11;j++)pts.push(new T.Vector3(...roof.sample(u,j/11,s)));
        const arc=new T.CatmullRomCurve3(pts);
        mesh(p,new T.TubeGeometry(arc,12,.048,6,false),enamel[Math.abs(i*7)%3]);
        const e=pts[11];
        const disc=C(p,enamel[Math.abs(i)%3],e.x,e.y-.01,e.z+s*.035,.078,.081,.055,12);
        disc.rotation.x=Math.PI*.5;
        const inner=C(p,0x334a36,e.x,e.y-.01,e.z+s*.065,.057,.056,.008,12);inner.rotation.x=Math.PI*.5;
        S(p,0x5f7451,e.x,e.y-.006,e.z+s*.074,.027,.027,.012);
      }
      const ridge=[];
      for(let i=0;i<=48;i++){const a=i/24-1;const v=roof.sample(a,1,s);v[1]-=.08;ridge.push(new T.Vector3(...v));}
      mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(ridge),52,.128,8,false),tile);
      for(const side of [-1,1]){
        const contour=[];
        for(let i=0;i<=20;i++)contour.push(new T.Vector3(...roof.sample(side,i/20,s)));
        mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(contour),21,.096,8,false),tileLip);
      }
    }
    // An upper gable sits over the lower hipped return on either end.
    // The longitudinal ridge follows the roof surface even at its raised ends.
    for(const sign of [-1,1]){
      const pos=[],indices=[],uv=[];
      const point=(q,v)=>{
        const t=.41+v*.59,a=roof.sample(sign,t,1);
        return [a[0],a[1]+.08*(1-q*q)*v, a[2]*q];
      };
      const nx=20,ny=18;
      for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
        pos.push(...point(i/nx*2-1,j/ny));uv.push(i/nx,j/ny);
        if(j<ny&&i<nx){const k=j*(nx+1)+i;indices.push(k,k+1,k+nx+1,k+1,k+nx+2,k+nx+1);}
      }
      const face=new T.BufferGeometry();face.setAttribute('position',new T.Float32BufferAttribute(pos,3));face.setAttribute('uv',new T.Float32BufferAttribute(uv,2));face.setIndex(indices);face.computeVertexNormals();mesh(p,face,roofMat);
      const gablePos=[],gableIdx=[];
      for(let i=0;i<=14;i++){
        const q=(i/14)*2-1;
        const [x,y,z]=roof.sample(sign,Math.abs(q)*.41,Math.sign(q)||1);
        gablePos.push(x-sign*.05,y-.03,z,x-sign*.05,roof.sample(sign,.41,1)[1]-.01,z);
        if(i<14){const k=i*2;gableIdx.push(k,k+1,k+2,k+1,k+3,k+2);}
      }
      const gable=new T.BufferGeometry();gable.setAttribute('position',new T.Float32BufferAttribute(gablePos,3));gable.setIndex(gableIdx);gable.computeVertexNormals();
      mesh(p,gable,new T.MeshStandardMaterial({color:0x594537,roughness:.82,side:T.DoubleSide}));
      for(let k=-11;k<=11;k++){
        const run=[];for(let j=0;j<=12;j++)run.push(new T.Vector3(...point(k/11,j/12)));
        mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(run),12,.045,6,false),tileLip);
      }
    }
    // Fascia follows the tipped corners of the lower roof all the way back;
    // a closed timber soffit and exposed rafters finish the hipped return.
    for(const sign of [-1,1]){
      const pos=[],idx=[];
      for(let j=0;j<=32;j++){
        const q=2*j/32-1,end=roof.sample(sign,1,1);
        pos.push(end[0],end[1]+.08*(1-q*q),q*end[2],sign*8.45,4.96,q*2.65);
        if(j<32){const k=2*j;idx.push(k,k+1,k+2,k+1,k+3,k+2);}
      }
      const soffit=new T.BufferGeometry();soffit.setAttribute('position',new T.Float32BufferAttribute(pos,3));soffit.setIndex(idx);soffit.computeVertexNormals();
      mesh(p,soffit,new T.MeshStandardMaterial({color:0x76563d,roughness:.9,side:T.DoubleSide}));
      for(let k=-9;k<=9;k++){
        const q=k/10;beam(p,0x6e4b35,[sign*8.35,4.92,q*2.66],[sign*8.95,5.35+.06*(1-q*q),q*3.15],.045,7);
      }
    }
    const crest=[];
    for(let i=0;i<=64;i++){const v=roof.sample(i/32-1,0,1);v[1]+=.077;crest.push(new T.Vector3(...v));}
    mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(crest),64,.144,12,false),tileLip);
    for(const side of [-1,1])B(p,tile,side*6.60,7.70,0,.60,.25,.37);
    chineseSign(p,'交通大學',3.22,2.87,2.108,.58,2.18,true);
    paintedLintel(p,2.76);
    // Corbel brackets frame the narrow blue-and-gold band below the green tiles.
    for(let i=-15;i<=15;i++){
      const x=i*.526;
      B(p,0x727968,x,5.037,2.58,.13,.145,.34);
      B(p,0xb6a77c,x,4.98,2.60,.26,.065,.21);
    }
    for(const x of [-1.73,-.59,.59,1.73]) {
      C(p,0x6f5844,x,4.19,1.98,.016,.016,.38,8);
      S(p,0xa63827,x,3.85,1.98,.192,.276,.192);
      C(p,ochreTrim,x,4.085,1.98,.102,.13,.055);
      C(p,ochreTrim,x,3.60,1.98,.116,.079,.052);
      C(p,0xb57c32,x,3.48,1.98,.021,.04,.19,8);
    }
    // Low movable stone planters at the street edge, as in the gate reference.
    for(const [j,x] of [-3.35,3.35].entries()){
      const planter=group(p,x,.04,6.0);
      const body=A.finish('cutstone',0x514e49,1,1,.37);
      C(planter,body,0,.055,0,.36,.32,.105,14);
      C(planter,body,0,.31,0,.44,.35,.42,14);
      C(planter,body,0,.54,0,.46,.45,.055,20);
      C(planter,0x514936,0,.57,0,.408,.408,.026,20);
      for(let k=0;k<20;k++){
        const az=k*2.40+j,rr=.33*Math.sqrt(k/20),xx=rr*Math.cos(az),zz=rr*Math.sin(az),yy=.62+.13*(1-rr/.35);
        S(planter,k%4===0?0xbb9673:k%3===0?0x667958:0x506947,xx,yy,zz,.12,.095,.10);
      }
    }
    for(const [j,x] of [-13,-3,8,18,30].entries())tree(root,x,-158-j%2*9,10+j%3,1770+j);
    const back=group(p);back.rotation.y=Math.PI;
    chineseSign(back,'交通大學',3.18,2.86,2.108,.58,2.18,true);
  }
  // Timber sash, glazing, voussoirs and reveal are laid out in each bay's
  // local coordinates, so openings remain distinct in an oblique view.
  const winMaterials=new Map(),windowPlane=new T.PlaneGeometry(1,1);
  function windowPaint(tall,variant) {
    const key=tall+'/'+variant;if(winMaterials.has(key))return winMaterials.get(key);
    // Interior mapping follows the viewer behind real exterior sash and sill.
    // A ray meets the back wall, jamb or ceiling of a shallow room. The map
    // doubles as a masked arch, leaving the brick above the lintel continuous.
    const can=document.createElement('canvas');can.width=128;can.height=192;
    const c=can.getContext('2d');
    c.fillStyle='white';c.beginPath();c.moveTo(0,192);c.lineTo(0,22);
    c.quadraticCurveTo(64,-9,128,22);c.lineTo(128,192);c.closePath();c.fill();
    const tex=new T.CanvasTexture(can);tex.colorSpace=T.SRGBColorSpace;
    const mat=new T.MeshPhysicalMaterial({map:tex,alphaTest:.42,color:0xffffff,
      metalness:.08,roughness:.28,clearcoat:.48,clearcoatRoughness:.19,envMapIntensity:.75});
    mat.onBeforeCompile=shader=>{
      shader.uniforms.windowStyle={value:variant};
      shader.vertexShader='varying vec3 vWindowWorld;\n'+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
        vec4 p=vec4(transformed,1.);
        #ifdef USE_INSTANCING
        p=instanceMatrix*p;
        #endif
        vWindowWorld=(modelMatrix*p).xyz;`);
      shader.fragmentShader='varying vec3 vWindowWorld;uniform float windowStyle;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        vec2 uv=vMapUv;vec3 dpdx=dFdx(vWindowWorld),dpdy=dFdy(vWindowWorld);
        vec3 n=normalize(cross(dpdx,dpdy));if(dot(n,cameraPosition-vWindowWorld)<0.)n=-n;
        vec3 right=normalize(cross(vec3(0.,1.,0.),n)),eye=normalize(cameraPosition-vWindowWorld);
        vec2 slope=vec2(-dot(eye,right)*1.5,-eye.y)/max(.19,dot(eye,n));
        vec2 hit=(mix(vec2(.015),vec2(.985),step(vec2(0.),slope))-uv)/(slope+1e-5);
        float ray=max(0.,min(.62,min(hit.x,hit.y)));vec2 room=uv+ray*slope;
        float rear=step(.615,ray),l=clamp(.39+.53*room.y,0.,1.);
        vec3 inside=mix(vec3(.018,.023,.019),vec3(.105,.099,.083),l);
        inside*=mix(.75,1.,rear);
        float shadeTop=.81-.075*windowStyle;
        float blind=smoothstep(shadeTop-.012,shadeTop,room.y)*rear;
        inside=mix(inside,vec3(.129,.116,.092)*(.84+.16*smoothstep(.20,.65,fract(room.y*42.))),blind*.61);
        float mullion=1.-smoothstep(.018,.047,abs(room.x-(.25+.10*windowStyle)));
        inside=mix(inside,vec3(.072,.081,.071),mullion*rear*.74);
        vec3 reflection=reflect(-eye,n);
        float sky=smoothstep(-.12,.37,reflection.y);
        diffuseColor.rgb*=mix(inside,mix(vec3(.10,.164,.136),vec3(.29,.39,.46),sky),.17+.46*pow(1.-max(0.,dot(eye,n)),2.));`);
    };
    winMaterials.set(key,mat);return mat;
  }
  const archCache=new Map();
  function lintel(p,x,y,z,w,h,thick,c,depth=.12) {
    const key=[w,h,thick,depth].join('/');
    if(!archCache.has(key)) {
      const s=new T.Shape();s.moveTo(-w/2,0);s.quadraticCurveTo(0,2*h,w/2,0);
      s.lineTo(w/2,thick);s.quadraticCurveTo(0,2*h+thick,-w/2,thick);s.closePath();
      archCache.set(key,new T.ExtrudeGeometry(s,{depth,bevelEnabled:false,curveSegments:12}));
    }
    return mesh(p,archCache.get(key),c,x,y,z);
  }
  function windowBay(p,x,y,z,w,h,variant=0) {
    const style=variant%5;
    const pane=mesh(p,windowPlane,windowPaint(h>2,style),x,y+h*.495,z+.055);
    pane.scale.set(w*.97,h*.974,1);pane.castShadow=false;
    const jamb=A.finish('cutstone',0xa05746,1,1,.29);
    const wood=0x684538,bead=0x997357;
    for(const side of [-1,1]){
      B(p,jamb,x+side*(w*.5+.042),y+h*.48,z+.12,.145,h*.96,.22);
      B(p,wood,x+side*(w*.48-.008),y+h*.475,z+.12,.066,h*.94,.106);
      B(p,bead,x+side*(w*.45-.003),y+h*.48,z+.14,.015,h*.94,.024);
    }
    // Interlocking stiles outside the glass make real shadows at oblique angles.
    const divisions=w>1.1?4:2;
    for(let i=1;i<divisions;i++){
      const xx=x+w*(i/divisions-.5),center=2*i===divisions;
      B(p,wood,xx,y+h*.48,z+.12,center?.048:.029,h*.90,center?.08:.047);
    }
    for(const f of [.22,.43,.65,.83]){
      const heavy=f===.65;B(p,wood,x,y+h*f,z+(heavy?.151:.119),w*.91,heavy?.069:.029,heavy?.11:.055);
      if(heavy)B(p,bead,x,y+h*f+.020,z+.204,w*.895,.014,.013);
    }
    B(p,wood,x,y+.041,z+.112,w*.93,.08,.085);
    B(p,stone,x,y-.050,z+.17,w+.41,.12,.37);
    B(p,0xa89c89,x,y-.127,z+.18,w+.30,.034,.27);
    lintel(p,x,y+h*.906,z+.074,w+.29,.15,.18,jamb,.16);
    for(let i=-3;i<=3;i++){
      const t=i/3.7;
      const joint=B(p,0xa28a75,x+t*w*.54,y+h*.906+.15*(1-t*t)+.095,z+.238,.012,.16,.009);
      joint.rotation.z=-t*.30;
    }
    if(w>1.65)B(p,cream,x,y+h+.12,z+.18,.20,.255,.15);
  }
  function mould(p,x,y,z,w,c=cream) {
    B(p,c,x,y,z,w,.14,.21);B(p,c,x,y+.11,z+.048,w+.06,.07,.27);
  }
  function endPediment(p,x,z,w,base,type) {
    const h=type==='center'?3.62:3.10,hw=w/2;
    const outline=type==='center'?[[-hw,0],[-hw,.18],[0,h],[hw,.18],[hw,0]]:
      [[-hw,0],[-hw,.16],[-1.55,1.75],[-1.55,2.17],[-1.14,2.17],[-.94,2.49],[-.66,2.78],[-.33,2.98],[0,3.03],[.33,2.98],[.66,2.78],[.94,2.49],[1.14,2.17],[1.55,2.17],[1.55,1.75],[hw,.16],[hw,0]];
    const ox=outline.map(([a,b])=>[a+x,b+base]);polygon(p,redWall,ox,z-.13,.30);
    for(let i=1;i<outline.length-1;i++){
      const a=ox[i],b=ox[i+1];beam(p,redBrick,[a[0],a[1]+.035,z+.20],[b[0],b[1]+.035,z+.20],.08,6);
    }
    const inset=type==='center'?[[x-hw+.65,base+.13],[x,base+h-.71],[x+hw-.65,base+.13]]:
      [[x-hw+.75,base+.18],[x-1.29,base+1.38],[x+.0,base+1.62],[x+1.29,base+1.38],[x+hw-.75,base+.18]];
    polygon(p,greyWall,inset,z+.173,.018);
    windowBay(p,x,base+.25,z+.211,.83,1.39);
    if(type==='center'){
      for(let i=0;i<8;i++)for(const sign of [-1,1]){
        const u=(i+.50)/8;B(p,redBrick,x+sign*(1-u)*hw,base+u*h+.10,z+.02,hw/8+.04,.32,.37);
      }
    }
    C(p,stone,x,base+h+.105,z+.05,.067,.14,.26);
    C(p,0x77664d,x,base+h+.61,z+.05,.018,.026,.84,8);
  }
  function pitched(p,x,z,y,w,d,rise,c) {
    const g=group(p,x,0,z);
    const slope=Math.atan2(rise,d*.5),length=Math.hypot(rise,d*.5)+.12;
    for(const s of [-1,1]){
      const panel=B(g,c,0,y+rise*.5,s*d*.25,w+.28,.16,length);
      panel.rotation.x=s*slope;
    }
  }
  function dormer(p,x,y,z) {
    B(p,redBrick,x,y+.50,z,1.22,1.00,1.27);
    const front=z+.65;
    B(p,0x383b36,x,y+.50,front,.72,.72,.055);
    B(p,ochreTrim,x,y+.50,front+.03,.06,.70,.055);
    polygon(p,cream,[[x-.76,y+.93],[x,y+1.44],[x+.76,y+.93]],front-.18,.26);
    for(const s of [-1,1])beam(p,roofRed,[x+s*.87,y+.91,front+.11],[x,y+1.49,front+.11],.075);
  }
  const ochreTrim=0xb99875,roofRed=0x754939;
  function addPortico(p,z){
    for(let i=0;i<4;i++)B(p,stone,0,.12+i*.13,z+1.55-.22*i,6.52-.10*i,.24,2.33-.18*i);
    for(const x of [-2.68,-2.10,-.40,.40,2.10,2.68]){
      C(p,cream,x,.76,z+1.58,.22,.27,.26);C(p,stone,x,2.45,z+1.58,.145,.196,3.12);
      C(p,cream,x,4.14,z+1.58,.23,.17,.20);
      B(p,cream,x,4.28,z+1.58,.49,.15,.49);
    }
    B(p,cream,0,4.50,z+.96,6.22,.37,2.23);
    for(const x of [-2.87,-1.46,0,1.46,2.87])B(p,stone,x,5.10,z+1.96,.22,.83,.22);
    B(p,cream,0,5.52,z+1.96,6.05,.15,.29);
    for(let i=0;i<15;i++)C(p,stone,-2.69+i*.38,5.07,z+1.96,.069,.088,.69,9);
  }
  function oldLibrary() {
    const lib=group(root,25.5,0,-43);lib.rotation.y=Math.PI;
    const w=36.7,depth=13.2,top=13.85;
    B(lib,greyWall,0,top/2,0,w,top,depth);
    B(lib,stone,0,.41,0,w+.26,.82,depth+.28);
    pitched(lib,0,0,top-.04,w,depth,4.12,roofRed);
    const elevations=[1.20,5.27,9.64];
    for(const side of [-1,1]) {
      const f=group(lib);f.rotation.y=side===1?0:Math.PI;
      const towers=[-13.55,0,13.55];
      const bays=[-16.14,-13.55,-10.96,-7.96,-5.15,-2.03,0,2.03,5.15,7.96,10.96,13.55,16.14];
      const z0=depth*.5;
      function projection(x){
        if(Math.abs(x)>9.1)return side===1?1.02:4.72;
        return Math.abs(x)<3.21?(side===1?.90:.36):0;
      }
      for(const x of towers){
        const center=Math.abs(x)<1,wBay=center?6.28:8.45,zFace=z0+projection(x);
        B(f,greyWall,x,top*.5,z0+projection(x)*.5,wBay,top+.02,projection(x));
        for(const sign of [-1,1]){
          const xx=x+sign*(wBay*.50-.24);
          B(f,redWall,xx,7.13,zFace+.12,.51,12.70,.36);
          B(f,darkBrick,xx,12.95,zFace+.14,.76,.36,.47);
          for(let j=0;j<3;j++)B(f,ochreTrim,xx,12.68+j*.18,zFace+.25,.81,.08,.32);
          for(let j=0;j<4;j++)B(f,stone,xx,.98+j*.54,zFace+.25,.50,.10,.20);
          const cap=C(f,redBrick,xx,13.82,zFace+.03,.36,.40,.84,8);
          C(f,ochreTrim,xx,14.34,zFace+.03,.08,.46,.24,8);
          for(let j=0;j<3;j++)B(f,stone,xx-.13+j*.13,13.82,zFace+.36,.032,.60,.08);
        }
        for(const y of [4.52,8.88,13.38])mould(f,x,y,zFace+.04,wBay+.15,y>12?redBrick:ochreTrim);
        endPediment(f,x,zFace,wBay,13.9,center?'center':'flank');
        // The deep eastern wings have windows on the narrow return faces.
        if(side===-1&&!center){
          const returnWall=group(f,x-Math.sign(x)*wBay/2,0,z0+2.4);returnWall.rotation.y=-Math.sign(x)*Math.PI/2;
          for(const xx of [-1.1,1.1])for(const yy of [5.27,9.64])windowBay(returnWall,xx,yy,.025,1.09,2.68);
        }
      }
      for(let i=0;i<bays.length;i++){
        const x=bays[i],zFace=z0+projection(x);
        for(let level=0;level<3;level++){
          if(side===-1&&Math.abs(x)<9&&level<2)continue;
          if(side===-1&&x===0&&level===2){
            const rim=C(f,redBrick,0,11.1,zFace+.12,.61,.61,.15,32);rim.rotation.x=Math.PI*.5;
            const glass=C(f,0x586360,0,11.1,zFace+.21,.41,.41,.09,32);glass.rotation.x=Math.PI*.5;continue;
          }
          const width=x===0?2.01:(Math.abs(x)<3?.84:Math.abs(x)===13.55?1.78:1.39);
          windowBay(f,x,elevations[level],zFace+.025,width,level===0?2.47:2.72,i);
          if(Math.abs(x)>9.1&&level>0){
            const yy=elevations[level]-.58;
            B(f,redWall,x,yy,zFace+.03,width+.15,.40,.09);
            for(const q of [-1,1])B(f,ochreTrim,x+q*(width*.5-.09),yy,zFace+.095,.075,.37,.12);
          }
        }
      }
      for(const x of [-7.70,-5.28,5.28,7.70])dormer(f,x,14.72,z0-1.89);
      if(side===1){
        for(const y of [4.48,8.91,13.15])mould(f,0,y,z0+.06,w);
        chineseSign(f,'館書圖',0,13.49,z0+1.06,5.38,.81);
        addPortico(f,z0+.90);
        B(f,darkBrick,0,2.45,z0+1.08,1.87,3.29,.15);
        B(f,0x4c3d32,0,2.45,z0+1.18,1.61,3.15,.10);
        B(f,ochreTrim,0,2.45,z0+1.25,.045,3.15,.04);
        const y=12.52;
        polygon(f,redBrick,[[-1.21,y],[0,y+.75],[1.21,y]],z0+1.05,.10);
        for(const q of [-1,1])beam(f,ochreTrim,[0,y+.75,z0+1.16],[q*1.24,y,z0+1.16],.052);
      } else {
        // Thin, closely spaced stack windows and brick mullions are visible
        // between the two projecting wings in the entry garden photographs.
        const stackZ=z0+4.17;
        B(f,greyWall,0,3.91,z0+2.0,18.68,7.82,4.08);
        for(let i=0;i<12;i++){
          const x=-8.52+i*1.55;
          B(f,redWall,x,4.04,stackZ,.78,7.35,.38);
          if(i===11)continue;
          const wx=x+.775;
          const pane=mesh(f,windowPlane,windowPaint(true,i%2),wx,3.99,stackZ+.012);
          pane.scale.set(.64,6.55,1);pane.castShadow=false;
          for(const y of [2.10,4.06,5.98])B(f,stone,wx,y,stackZ+.055,.66,.095,.085);
        }
        B(f,redWall,0,7.72,stackZ,18.80,.84,.43);
        mould(f,0,7.20,stackZ+.20,18.84,cream);
        mould(f,0,8.15,stackZ+.23,18.91,redBrick);
      }
    }
    for(const sign of [-1,1]){
      const side=group(lib,sign*w*.5,0,0);side.rotation.y=sign*Math.PI/2;
      for(let j=0;j<5;j++)for(let i=0;i<3;i++)windowBay(side,-4.98+j*2.49,elevations[i],.01,1.23,2.60,j);
      for(const y of [4.48,8.91,13.22])mould(side,0,y,.03,depth);
    }
    return lib;
  }
  function middleHall() {
    const p=group(root,88.5,0,-107);p.rotation.y=-Math.PI/2;
    const length=52,height=12.15,z=5.24,bodyCol=A.brick(0x877d69,0xaaa08f,9,5);
    B(p,bodyCol,0,height*.5,-.90,length,height,9.5);
    pitched(p,0,0,height,length,11.4,1.4,0x786b58);
    for(let k=-9;k<=9;k++){
      const x=k*2.65,proj=k===-9||k===9;
      for(let j=0;j<2;j++)windowBay(p,x,4.63+3.64*j,z-.98,1.18,2.32,k+9);
      const a=group(p,x,0,z);const w=2.63,rt=1.01,spring=2.04;
      const face=new T.Shape();face.moveTo(-w/2,0);face.lineTo(-rt,0);face.lineTo(-rt,spring);
      face.absarc(0,spring,rt,Math.PI,0,true);face.lineTo(rt,0);face.lineTo(w/2,0);face.lineTo(w/2,4.04);face.lineTo(-w/2,4.04);face.closePath();
      mesh(a,new T.ExtrudeGeometry(face,{depth:.40,bevelEnabled:false,curveSegments:16}),bodyCol);
      for(const s of [-1,1])B(a,stone,s*(w/2-.115),spring,.24,.25,.16,.47);
      if(proj)B(a,stone,0,3.87,.22,w,.16,.44);
    }
    for(const y of [4.02,7.81,12.04]) mould(p,0,y,z-.33,length+.24,darkStone);
    for(const x of [-19.05,0,19.05]){
      const outline=[[-4.9,0],[-4.9,.2],[-2.0,1.76],[-1.38,1.76],[-1.28,2.23],[-1.05,2.58],[-.56,2.86],[0,2.99],[.56,2.86],[1.05,2.58],[1.28,2.23],[1.38,1.76],[2.0,1.76],[4.9,.20],[4.9,0]];
      polygon(p,bodyCol,outline.map(([u,v])=>[u+x,v+11.99]),z-.99,.32);
      const rosace=C(p,darkStone,x,13.42,z-.60,.34,.34,.09,28);rosace.rotation.x=Math.PI/2;
    }
  }
  function shengHouse(){
    const p=group(root,-17.6,0,-23);p.rotation.y=.11;
    B(p,greyWall,0,3.93,0,11.60,7.86,10.8);B(p,stone,0,.40,0,11.73,.8,10.87);
    pitched(p,0,0,7.85,11.92,10.9,2.89,0x665c50);
    for(const s of [-1,1]){
      const f=group(p,5.80*s,0,0);f.rotation.y=s*Math.PI/2;
      polygon(f,greyWall,[[-5.4,7.84],[0,10.75],[5.4,7.84]],-.12,.22);
      for(const x of [-3.56,0,3.56])for(const y of [1.07,4.80])windowBay(f,x,y,.02,1.66,2.13);
      for(const x of [-1.97,1.97])windowBay(f,x,8.02,.16,.71,1.04);
      mould(f,0,4.06,.03,10.8,redBrick);
    }
    for(const s of [-1,1]){
      const f=group(p,0,0,s*5.41);if(s<0)f.rotation.y=Math.PI;
      for(const x of [-3.96,-1.32,1.32,3.96])for(const y of [1.08,4.80])windowBay(f,x,y,0,1.27,2.12);
    }
  }
  function flooring(kind,repeatU,repeatV) {
    const cv=document.createElement('canvas');cv.width=cv.height=384;
    const brush=cv.getContext('2d');
    let seed=24;const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    brush.fillStyle=kind==='asphalt'?'#898984':'#b8b3a6';brush.fillRect(0,0,384,384);
    if(kind==='granite')for(let j=0;j<8;j++)for(let i=-1;i<4;i++){
      const v=Math.round(172+random()*26);
      brush.fillStyle='rgb('+[v+4,v+2,v-6].join(',')+')';
      brush.fillRect(i*96+(j%2)*48+1,j*48+1,94.7,46.7);
    }
    for(let j=0;j<22000;j++){brush.fillStyle=random()>.52?'#ffffff15':'#352f2a12';brush.fillRect(random()*384,random()*384,1.3,1);}
    const map=new T.CanvasTexture(cv);map.wrapS=map.wrapT=T.RepeatWrapping;
    map.repeat.set(repeatU,repeatV);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    return new T.MeshStandardMaterial({map,roughness:.97});
  }
  const granite=flooring('granite',2,2),street=A.asphaltSurface(0x82817c),sidewalk=flooring('granite',68,1.7);
  function contact(p,x,z,w,d,alpha=.22){
    const cv=document.createElement('canvas');cv.width=cv.height=96;
    const ctx=cv.getContext('2d'),g=ctx.createRadialGradient(48,48,0,48,48,48);
    g.addColorStop(0,'rgba(61,51,43,'+alpha+')');g.addColorStop(.62,'rgba(61,51,43,'+alpha*.50+')');g.addColorStop(1,'rgba(61,51,43,0)');
    ctx.fillStyle=g;ctx.fillRect(0,0,96,96);
    const m=new T.MeshBasicMaterial({map:new T.CanvasTexture(cv),transparent:true,depthWrite:false});
    ground(p,m,x,z,w,d,.059);
  }
  function gardenBeds(){
    // Box hedges edged with granite, with patches of low flowering perennials.
    const beds=[[-8.2,-16.6,4.5,1.4],[8.3,-9.0,4.5,1.6],[39.15,-21.95,4.8,1.5],[7,-45.4,3.8,1.35],[46,-39.1,4.2,1.4]];
    for(const [x,z,len,width] of beds){
      B(root,darkStone,x,.11,z,len,.18,width);
      B(root,0x625b44,x,.21,z,len-.14,.10,width-.14);
      for(let i=0;i<Math.ceil(len*3.1);i++){
        const xx=x-len*.43+(i/(len*3.1))*len*.89;
        for(let j=0;j<2;j++){
          const zz=z+(j*2-1)*width*.17+Math.sin(1.4*i)*.10;
          S(root,(i+j)%2?0x677953:0x687d48,xx,.37,zz,.26,.20+Math.abs(Math.sin(i*19.6))*.13,.26);
          if((i+j)%3!==1)S(root,[0xc59885,0xe4d4a4,0xc4ad87][i%3],xx+.04,.61,zz,.085,.07,.089);
        }
      }
    }
    const branchStrips=[[10,-62,9,.6],[42,-60,6,.7],[52,-70,7,.6],[66,-71,7,.6],[6,-15.6,4,.5]];
    for(const [x,z,w,d] of branchStrips){
      B(root,0x61734c,x,.37,z,w,.68,d*2);
      for(let i=0;i<8;i++)S(root,i%2?0x788856:0x71854f,x-w*.45+i*w*.125,.67,z,d*.79,.16,d*.90);
    }
    for(const x of [-4.86,4.86])contact(root,x,4.05,2.5,2.7,.30);
    contact(root,0,0,17.8,7.65,.24);contact(root,25.5,-53.9,10.5,5.7,.36);
    for(const [x,z] of [[-13,2],[12,-4],[18,-7],[36,-5],[51,-57],[5,-57]])contact(root,x,z,5.3,4.6,.38);
  }
  function pavedPath(points,width) {
    path(root,points,width+.40,0xa59f8f,.034);
    path(root,points,width,granite,.043);
  }
  function hedgeSkin(){
    const can=document.createElement('canvas');can.width=256;can.height=128;
    const c=can.getContext('2d');c.fillStyle='#546640';c.fillRect(0,0,256,128);
    let seed=52;function rand(){return(seed=(1664525*seed+1013904223)>>>0)/4294967296;}
    for(let i=0;i<3700;i++){
      const tone=rand(),x=rand()*256,y=rand()*128;
      c.fillStyle='hsl('+(78+rand()*25)+',22%,'+(23+tone*26)+'%)';
      c.beginPath();c.ellipse(x,y,1+rand()*2,.60+rand()*1.30,rand()*6,0,Math.PI*2);c.fill();
    }
    const map=new T.CanvasTexture(can);map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(2.5,1.5);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    return new T.MeshStandardMaterial({map,roughness:.96,bumpMap:map,bumpScale:.022});
  }
  const hedgeMat=hedgeSkin();
  function landscape(){
    lawn(root,22,-89,280,285);
    ground(root,street,1,14,253,12,.033);
    ground(root,sidewalk,0,5.50,252,5.1,.039);
    ground(root,sidewalk,0,22.20,250,4.50,.041);
    for(let i=-14;i<=14;i++)ground(root,0xd0c7a7,i*8.3,14,3.1,.13,.047);
    for(let i=-4;i<=4;i++)ground(root,0xcdc9b8,i*.65+24,14,.25,9.5,.048);
    pavedPath([[0,8.2],[0,0],[-1.5,-12],[-4.5,-22],[-6.2,-36],[-9.1,-67],[-10,-118],[-10,-200]],5);
    pavedPath([[-4.8,-22],[4,-20],[12,-16],[27,-15],[39,-16],[50,-26],[53,-43],[51,-59],[42,-65],[28,-67],[-9,-67]],3.55);
    pavedPath([[-9,-67],[18,-69],[52,-69],[76,-69],[84,-58]],4.20);
    pavedPath([[76,-69],[76,-169],[-9,-169],[-9,-67]],4.2);
    pavedPath([[35,-68],[35,-106],[35,-167]],2.9);
    pavedPath([[-9,-109],[35,-109],[76,-109]],2.9);
    pavedPath([[10,-67],[14,-59],[24,-56],[30,-56],[39,-60],[43,-67]],2.7);
    ground(root,0xc6baa2,25.5,-52.8,11,4,.045);
    // The entry garden east of the library and formal hedges around the lawn.
    const plants=[[8,-10,1.3],[14,-11,1.45],[17.5,-12,1.05],[38,-12,1.15],[46,-20,1.66],
      [44,-36,1.33],[49,-50,1.54],[-6.8,-19,1.46],[-13,-34,1.57],
      [5,-54,1.63],[7,-55,1.35],[46,-58,1.32],[52,-60,1.28],
      [8,-70,1.19],[57,-69,1.25],[63,-69,1.39],[72,-74,1.37]];
    for(let i=0;i<plants.length;i++){
      const [x,z,r]=plants[i];
      for(let j=0;j<4;j++){
        const off=(j-1.5)*r*.59,seed=Math.sin((i+1)*(j+2)*67.9);
        S(root,hedgeMat,x+off,r*.40,z+seed*.38,r*.86,r*.57,r*.78);
      }
    }
    const veggies=[
      [-13,2,12],[-22,-4,14],[12,-4,13],[18,-7,7.8],[41,-7,13],[58,-5,16],
      [36,-5,10.5],[-10,-15,10],[-22,-35,15],[-34,-21,14],[-28,-49,14],[5,-26,10],[48,-28,13],[55,-38,13],
      [51,-57,15],[49,-71,13],[63,-65,12],[12,-50,7.3],[42,-53,7.9],[67,-54,14],[5,-57,10.4],[6,-79,9],
      [64,-81,13],[79,-78,14],[78,-95,13],[77,-122,14],[76,-141,13],[78,-156,15],
      [-15,-80,14],[-16,-100,15],[-16,-124,13],[-17,-146,15],[-15,-160,13],
      [-35,-72,16],[-49,-69,15],[-60,-76,17],[84,-185,17],[70,-183,14],[50,-184,16],
      [26,-184,13],[6,-183,14],[-9,-184,14],[-33,-184,14],[67,-20,15],[84,-27,15]];
    veggies.forEach(([x,z,h],i)=>tree(root,x,z,h,18+i));
    for(const side of [-1,1]){
      const terrace=group(root,side*6.2,0,6.1);
      C(terrace,darkStone,0,.13,0,.53,.39,.25);C(terrace,stone,0,.35,0,.73,.48,.22,18);
      S(terrace,0x667848,0,.54,0,.67,.27,.67);
    }
  }
  // Older plane trees have spreading scaffold limbs above the pedestrian clear zone.
  function planeTrees() {
    function random(seed){let s=seed>>>0;return ()=>((s=(1664525*s+1013904223)>>>0)/4294967296);}
    function picture(size,draw){
      const can=document.createElement('canvas');can.width=can.height=size;
      draw(can.getContext('2d'),size);
      const tx=new T.CanvasTexture(can);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=4;return tx;
    }
    const skin=picture(256,(ctx,n)=>{
      const r=random(75);ctx.fillStyle='#a5a48a';ctx.fillRect(0,0,n,n);
      for(let i=0;i<480;i++){
        const x=r()*n,y=r()*n,size=2+r()*13;ctx.fillStyle=['#747b67','#c9c4a5','#95947c','#aaa890','#858672','#b8b298'][i%6];
        ctx.beginPath();for(let j=0;j<8;j++){
          const a=j*Math.PI/4,ra=size*(.52+r()*.62),xx=x+Math.cos(a)*ra,yy=y+Math.sin(a)*ra*1.55;
          if(j===0)ctx.moveTo(xx,yy);else ctx.lineTo(xx,yy);
        }ctx.closePath();ctx.fill();
      }
    });
    skin.wrapS=skin.wrapT=T.RepeatWrapping;
    const bark=new T.MeshStandardMaterial({map:skin,roughness:1});
    const leaves=picture(256,(ctx,n)=>{
      const r=random(109);
      function leaf(x,y,length,a){
        ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.scale(length,length);
        ctx.beginPath();ctx.moveTo(0,0);
        for(const [u,v] of [[-.60,-.29],[-.38,-.34],[-.77,-.71],[-.37,-.62],[-.40,-1.02],[-.11,-.80],[.11,-1.32],[.28,-.76],[.56,-.95],[.46,-.54],[.82,-.55],[.48,-.25],[.62,-.21],[.12,-.03]])ctx.lineTo(u,v);
        ctx.closePath();ctx.fillStyle='hsl('+(67+r()*29)+','+(22+r()*23)+'%,'+(23+r()*25)+'%)';ctx.fill();ctx.strokeStyle='#53613c';ctx.lineWidth=.023;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(.10,-.98);ctx.stroke();ctx.restore();
      }
      function shoot(x,y,a,len,level){
        const xx=x+Math.sin(a)*len,yy=y-Math.cos(a)*len;
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(xx,yy);ctx.lineWidth=.8+level*.38;ctx.strokeStyle=level>1?'#665f43':'#6a7247';ctx.stroke();
        for(let j=0;j<5;j++){
          const t=.21+j*.17;for(const side of [-1,1]){
            const ang=a+side*(.50+r()*.71),px=x+(xx-x)*t,py=y+(yy-y)*t;
            if(level>1&&j%2===0)shoot(px,py,ang,len*(.40+r()*.18),level-1);
            else leaf(px,py,5+r()*5+level*.9,ang);
          }
        }
        leaf(xx,yy,8+r()*5,a);
      }
      for(const [x,y,a,l] of [[126,238,-.63,105],[122,235,.69,103],[125,214,-.12,115],[104,213,-.91,62],[145,215,.99,67]])shoot(x,y,a,l,3);
    });
    const foliage=A.foliageMaterial(leaves,.38);
    function prototype(variant){
      const r=random(2800+variant*87), wood={p:[],uv:[],idx:[]},green={p:[],uv:[],idx:[],col:[],norm:[]};
      const V=(x,y,z)=>new T.Vector3(x,y,z);
      function tube(points,radii,n=8){
        const base=wood.p.length/3;
        for(let j=0;j<points.length;j++){
          const dir=points[Math.min(j+1,points.length-1)].clone().sub(points[Math.max(j-1,0)]).normalize();
          const axis=dir.clone().cross(V(0,0,1)).normalize(),other=axis.clone().cross(dir).normalize();
          for(let k=0;k<=n;k++){
            const a=k*Math.PI*2/n,point=points[j].clone().addScaledVector(axis,radii[j]*Math.cos(a)).addScaledVector(other,radii[j]*Math.sin(a));
            wood.p.push(...point.toArray());wood.uv.push(k/n,j*.7);
            if(j&&k){const index=base+j*(n+1)+k;wood.idx.push(index-(n+2),index,index-1,index-(n+2),index-(n+1),index);}
          }
        }
      }
      function sprig(center,width,a,tilt){
        const right=V(Math.cos(a),0,Math.sin(a)).multiplyScalar(width*.5);
        const up=V(-Math.sin(a)*Math.cos(tilt),Math.sin(tilt),Math.cos(a)*Math.cos(tilt)).multiplyScalar(width*.57);
        const i=green.p.length/3,n=center.clone().sub(V(0,7.6,0));n.y=Math.max(.7,n.y+1.8);n.normalize();
        const crownExposure=Math.min(1,Math.hypot(center.x,center.z)*.08+(center.y-5)*.10);
        const tint=.50+crownExposure*.38+r()*.32;
        for(const [sx,sy] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
          green.p.push(...center.clone().addScaledVector(right,sx).addScaledVector(up,sy).toArray());
          green.norm.push(...n.toArray());green.col.push(tint,.98*tint,.92*tint);
        }
        green.uv.push(0,0,1,0,1,1,0,1);green.idx.push(i,i+1,i+2,i,i+2,i+3);
      }
      const base=V(0,0,0),shoulder=V(.16,3.0,-.05),fork=V(.25,4.1,.10);
      tube([base,V(.08,.54,-.01),V(.05,1.73,.09),shoulder,fork],[.49,.39,.315,.32,.28],11);
      for(let j=0;j<7;j++){
        const az=j*2.4+r()*.76,reach=3.0+r()*2.5,start=shoulder.clone().lerp(fork,r()),h=7.7+r()*2.3;
        const joint=V(Math.cos(az+.10)*reach*.47,5.3+r()*.75, Math.sin(az+.10)*reach*.47);
        const end=V(Math.cos(az)*reach,h,Math.sin(az)*reach);
        tube([start,joint,end],[.21+r()*.035,.14,.065]);
        for(let j2=0;j2<4;j2++){
          const theta=az+(j2-1.5)*.50+r()*.55,ext=1.25+r()*1.55;
          const tip=V(end.x+Math.cos(theta)*ext,end.y+1+r()*1.58,end.z+Math.sin(theta)*ext);
          const knee=end.clone().lerp(tip,.50);knee.y-=.24;
          tube([end,knee,tip],[.068,.045,.019],6);
          for(let k=0;k<22;k++){
            const a=r()*Math.PI*2,rr=Math.sqrt(r())*(1.2+r()*.85),u=r();
            sprig(V(tip.x+Math.cos(a)*rr,tip.y+(u-.53)*2.10,tip.z+Math.sin(a)*rr),1.60+r()*1.30,r()*6.28,.36+r()*1.14);
          }
        }
      }
      // An off-centre upright fills the gap over the pollard forks.
      for(let j=0;j<82;j++){
        const a=r()*Math.PI*2,rr=Math.sqrt(r())*3.15;
        sprig(V(.50+Math.cos(a)*rr,10.6+r()*2.04,Math.sin(a)*rr),1.9+r()*1.18,r()*6.28,.45+r()*1.04);
      }
      function geometry(obj){
        const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(obj.p,3));
        g.setAttribute('uv',new T.Float32BufferAttribute(obj.uv,2));g.setIndex(obj.idx);
        if(obj.norm){g.setAttribute('normal',new T.Float32BufferAttribute(obj.norm,3));g.setAttribute('color',new T.Float32BufferAttribute(obj.col,3));}
        else g.computeVertexNormals();return g;
      }
      return [geometry(wood),geometry(green)];
    }
    const models=[prototype(0),prototype(1),prototype(2)];
    const sites=[
      [-15.1,5.9,15.8,1],[16.0,5.9,16.7,0],[-23.8,20.9,15.6,2],[19.7,21.8,16.0,1],
      [-28,-12,16.9,0],[-8.0,-7.7,13.3,2],[10.2,-8.7,13.2,1],[39.5,-7.4,15.2,0],[17.15,-10.30,10.8,2],
      [53.8,-21.4,16.5,2],[56.5,-47.4,15.3,1],[46.1,-63.7,15.1,0],
      [8.7,-65.6,14.6,2],[38.9,-76.2,15.6,1],[11.1,-81.4,16.9,0],
      [52.8,-86.3,15.4,2],[-13,-60,16.3,1],[-10.5,-92,15.8,0]
    ];
    for(let i=0;i<sites.length;i++){
      const [x,z,h,k]=sites[i],p=group(root,x,0,z);p.scale.setScalar(h/13.3);p.rotation.y=i*2.399;
      mesh(p,models[k][0],bark);mesh(p,models[k][1],foliage).userData.foliage=true;
    }
  }

  function campusStreet() {
    const v=(x,y,z)=>new T.Vector3(x,y,z);
    const bronze=0x45544d,graniteEdge=0xb3aea0,oak=0x877456;
    function streetLamp(x,z,streetSide=false) {
      const p=group(root,x,0,z),height=streetSide?7.0:3.85;
      C(p,0x8c8e84,0,.07,0,.17,.22,.13);C(p,bronze,0,.37,0,.09,.15,.52);
      C(p,bronze,0,height*.50,0,.042,streetSide?.10:.077,height-.30);
      if(streetSide){
        const pts=[v(0,height-.30,0),v(0,height-.07,.48),v(0,height+.04,1.20),v(0,height+.02,2.0)];
        mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(pts),12,.044,6,false),bronze);
        S(p,0x566159,0,height,1.82,.16,.075,.37);S(p,0xe5e0ca,0,height-.037,1.84,.13,.036,.31);
      }else{
        C(p,bronze,0,height+.02,0,.22,.07,.16);C(p,0xc3c9b2,0,height+.19,0,.19,.13,.24,8);
        C(p,bronze,0,height+.33,0,.047,.25,.09);C(p,bronze,0,height+.43,0,.019,.046,.13);
      }
    }
    streetLamp(-17.2,7.90,true);streetLamp(21.1,7.90,true);streetLamp(-10.8,-24.9);
    streetLamp(3.5,-23.7);streetLamp(43.1,-25.7);streetLamp(55.8,-49.5);
    streetLamp(40.6,-62.1);streetLamp(13.9,-63.7);streetLamp(40.5,-91.2);
    // Small cast kerbs and drain grates establish the edge of Huashan Road.
    for (const z of [8.10,20.0]){
      for(let x=-31.5;x<31;x+=1.25) B(root,graniteEdge,x,.073,z,1.235,.14,.21);
      for(const x of [-10.8,14.25,27.3]){
        const drain=group(root,x,0,z+(z<10?.31:-.31));
        B(drain,0x4c514c,0,.042,0,.67,.036,.32);
        for(let j=0;j<10;j++)B(drain,0x818077,(j-4.5)*.058,.066,0,.023,.018,.26);
      }
    }
    function sign(x,z,yaw,lines){
      const g=group(root,x,0,z);g.rotation.y=yaw;
      C(g,0x686e62,-.36,.88,0,.038,.055,1.72);
      for(let i=0;i<lines.length;i++){
        const y=1.63-i*.25;
        B(g,0x5c645a,.13,y,0,1.15,.235,.058);
        A.label(g,lines[i],.13,y,.034,1.08,.208,{bg:'#606c61',fg:'#eee8cf',font:'500 91px "PingFang SC", sans-serif'});
      }
    }
    sign(3.45,-9.8,.55,['老图书馆　→','大草坪　　↑']);sign(42.2,-62.75,-.85,['←　老图书馆','大草坪　　→']);
    function smallPine(x,z,scale,angle){
      const g=group(root,x,0,z);g.scale.setScalar(scale);g.rotation.y=angle;
      const branch=(a,b,r,e)=>beam(g,0x574e3b,a,b,r,7,e);
      branch([0,0,0],[.15,.92,.08],.12,.095);branch([.15,.88,.08],[-.15,1.75,-.02],.10,.068);
      branch([-.15,1.71,-.02],[.08,2.37,0],.066,.035);
      for(const [xx,yy,zz,spread] of [[-.87,.85,.13,.75],[.83,1.2,-.16,.84],[-.66,1.58,-.21,.72],[.56,1.89,.24,.61],[.065,2.36,0,.66]]){
        branch([.03,Math.max(.51,yy-.40),0],[xx,yy,zz],.058,.024);
        for(let k=0;k<7;k++){
          const ang=k*2.4;S(g,k%3===0?0x485a39:0x506642,xx+Math.cos(ang)*spread*.44,yy+.050+Math.sin(k*4)*.05,zz+Math.sin(ang)*spread*.32,spread*.59,.17+(k%2)*.045,spread*.43);
        }
      }
    }
    smallPine(-12.0,1.7,1.04,.52);smallPine(12.7,1.5,1.05,2.2);smallPine(17.7,1.5,.80,1.7);
    // Cycads, flower edging and clipped pines are visible in the entrance project photographs.
    function cycad(x,z,scale,spin) {
      const g=group(root,x,0,z);g.scale.setScalar(scale);g.rotation.y=spin;
      C(g,0x6c654a,0,.34,0,.22,.16,.68,12);
      const pts=[],cols=[],idx=[];
      for(let j=0;j<24;j++){
        const a=2.4*j,elev=.29+(j%4)*.11,range=.88+(j%7)*.066;
        const at=t=>v(Math.cos(a)*range*t,.53+Math.sin(t*2.45)*elev+.27*t,Math.sin(a)*range*t);
        beam(g,0x7c8560,at(.04).toArray(),at(.78).toArray(),.011,5,.006);
        for(let k=1;k<15;k++){
          const t=k/16,l=Math.sin(Math.PI*t)*(.10+(j%3)*.018)+.025;
          for(const side of [-1,1]){
            const base=at(t),tip=at(Math.min(1,t+.09));
            tip.x+=Math.cos(a+side*Math.PI*.5)*l;tip.z+=Math.sin(a+side*Math.PI*.5)*l;tip.y+=.032;
            const end=at(t+.035),i=pts.length/3;
            pts.push(...base.toArray(),...tip.toArray(),...end.toArray());idx.push(i,i+1,i+2);
            const c=new T.Color(k%4===0?0x79885a:0x566f48);for(let q=0;q<3;q++)cols.push(c.r,c.g,c.b);
          }
        }
      }
      const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.setAttribute('color',new T.Float32BufferAttribute(cols,3));geo.setIndex(idx);geo.computeVertexNormals();
      mesh(g,geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
    }
    cycad(-7.2,2.8,1.04,-.2);cycad(7.15,2.75,1.08,.55);cycad(15.45,1.4,.75,2.6);
    function flowerBorder(x,z,length,depth,palette,seed){
      const g=group(root,x,0,z),p=[],c=[],idx=[];let state=seed;const r=()=>((state=(state*1664525+1013904223)>>>0)/4294967296);
      function triangle(a,b,d,color){
        const i=p.length/3;p.push(...a,...b,...d);idx.push(i,i+1,i+2);const tc=new T.Color(color);for(let j=0;j<3;j++)c.push(tc.r,tc.g,tc.b);
      }
      B(g,0x837963,0,.052,0,length,.09,depth);
      for(let i=0;i<Math.ceil(length*depth*57);i++){
        const xx=(r()-.5)*(length-.05),zz=(r()-.5)*(depth-.07),h=.085+r()*.18;
        for(let k=0;k<5;k++){
          const aa=k*2.38+r()*.52,ll=.07+r()*.09,dx=Math.cos(aa)*ll,dz=Math.sin(aa)*ll;
          triangle([xx,.07,zz],[xx+dx+.024,h*.72,zz+dz],[xx+dx*1.3,h,zz+dz*1.3],k%3===0?0x76804c:0x50613a);
        }
        if(r()<.68){
          const tone=palette[Math.floor(r()*palette.length)],rad=.027+r()*.029;
          for(let k=0;k<5;k++){
            const a=6.28*k/5,xx2=xx+Math.cos(a)*rad,zz2=zz+Math.sin(a)*rad;
            triangle([xx,h+.017,zz],[xx2-Math.sin(a)*.014,h+.028,zz2+Math.cos(a)*.014],[xx2+Math.sin(a)*.014,h+.022,zz2-Math.cos(a)*.014],tone);
          }
        }
      }
      const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(p,3));geometry.setAttribute('color',new T.Float32BufferAttribute(c,3));geometry.setIndex(idx);geometry.computeVertexNormals();
      mesh(g,geometry,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
    }
    const pink=[0xb35472,0xd66a87,0xc64b78,0xdd9ba6],gold=[0xe6bc60,0xd49251,0xdba54f];
    for(const side of [-1,1]){
      flowerBorder(side*5.03,5.09,2.62,.45,gold,38+side);
      flowerBorder(side*7.03,3.77,1.60,.50,pink,80+side);
      flowerBorder(side*12.65,2.45,5.75,.63,pink,65+side);
    }
    flowerBorder(15.4,-10.10,5.9,.59,[0xa76080,0xcba0b8,0xe0d4ba],98);
    flowerBorder(38.5,-13.2,3.85,.52,[0xc48974,0xcda27b,0xbc8a98],39);
    // Low granite seating terraces in the lawn, set back from the garden loop.
    const terracePath=[[8.0,-24.7],[11,-23.3],[15.6,-22.7],[21.6,-22.32],[30.7,-22.25],[36.0,-22.62],[40.8,-24.4]];
    function terraceFace(points,tread,y,h){
      const pos=[],ind=[];for(let i=0;i<points.length;i++){
        const [x,z]=points[i];pos.push(x,y,z,x,y+h,z,x,y+h,z-tread);
        if(i){const j=i*3;ind.push(j-3,j,j-2,j,j+1,j-2,j-2,j+1,j-1,j+1,j+2,j-1);}
      }
      const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(ind);geo.computeVertexNormals();
      const m=new T.MeshStandardMaterial({color:0xb8b4a5,roughness:.92,side:T.DoubleSide});mesh(root,geo,m);
    }
    for(let i=0;i<3;i++) terraceFace(terracePath.map(([x,z])=>[x,z-i*.66]),.67,.027+i*.16,.16);
    const lawnList=terracePath.map(([x,z])=>[x,z-1.98]);
    const lawnShape=new T.Shape();lawnShape.moveTo(lawnList[0][0],-lawnList[0][1]);for(const [x,z] of lawnList.slice(1))lawnShape.lineTo(x,-z);
    for(const [x,z] of [[40.2,-28.2],[37,-29],[15,-29.4],[7.8,-27.7]])lawnShape.lineTo(x,-z);
    lawnShape.closePath();const turf=mesh(root,new T.ShapeGeometry(lawnShape),0x83965f);turf.rotation.x=-Math.PI/2;turf.position.y=.505;
    // Campus café tables sit by the rear elevation, like those in the school’s landscaping photographs.
    function cafe(x,z,r,angle){
      const p=group(root,x,0,z);p.rotation.y=angle;
      C(p,bronze,0,.11,0,.24,.32,.14);C(p,bronze,0,1.40,0,.033,.043,2.61,10);
      C(p,0xa98768,0,.75,0,.61,.61,.071,28);
      const canopy=new T.ConeGeometry(r,.42,8,1,true);
      mesh(p,canopy,new T.MeshStandardMaterial({color:0xc26c65,roughness:.99,side:T.DoubleSide}),0,2.54,0);
      C(p,0xaa5e58,0,2.31,0,r,r,.09,8);C(p,bronze,0,2.78,0,.033,.035,.10);
      for(const side of [-1,1]){
        const chair=group(p,side*.86,0,0);chair.rotation.y=side*Math.PI/2;
        B(chair,oak,0,.45,0,.45,.066,.44);B(chair,oak,0,.68,.20,.46,.20,.044);
        for(const dx of [-.17,.17])for(const dz of [-.16,.16])beam(chair,bronze,[dx*.93,.43,dz],[dx*1.2,.08,dz*1.22],.018,6);
      }
    }
    ground(root,0xcac2b0,26,-30.55,19.5,2.75,.045);
    cafe(19.65,-30.6,1.52,.27);cafe(30.3,-30.6,1.71,-.1);
    // Narrow waiting and parking bays keep furniture away from the guided walk.
    ground(root,0xc4bcab,-13.8,5.60,5.5,1.72,.047);
    ground(root,0xbab4a3,46.10,-66.85,5.9,2.05,.046);
    ground(root,0xbcb6a6,16.1,-64.4,6.9,1.49,.044);
    ground(root,0xbcb6a6,30.25,-71.4,5.9,1.46,.044);
    ground(root,0xc4bfaf,11.85,-12.7,5.2,1.45,.044);
    // The entrance project combines a curving gravel walk and heavy stone seats under deciduous trees.
    pavedPath([[26.2,2.8],[26.15,-2.6],[25.1,-5.6],[22.70,-8.4],[20.8,-10.5],[19.60,-12.9],[19.1,-15.45]],1.92);
    const stoneBench=group(root,18.64,0,-11.63);stoneBench.rotation.y=-.46;
    for(const side of [-1,1])B(stoneBench,0x837f70,side*.81,.21,0,.30,.36,.55);
    B(stoneBench,0xaaa394,0,.435,0,2.29,.17,.66);
    B(stoneBench,0xc3b9a6,0,.514,0,2.31,.053,.67);
    function borderPlants(patches){
      let state=947;const r=()=>((state=(state*1664525+1013904223)>>>0)/4294967296);
      const arr=[],cols=[],indices=[];
      function tri(a,b,c,tone){
        const i=arr.length/3;arr.push(...a,...b,...c);indices.push(i,i+1,i+2);
        const co=new T.Color(tone);for(let j=0;j<3;j++)cols.push(co.r,co.g,co.b);
      }
      for(const [x,z,width,depth,height] of patches)for(let k=0;k<Math.ceil(width*depth*15);k++){
        const a=r()*6.28,dist=Math.sqrt(r()),cx=x+width*.5*Math.cos(a)*dist,cz=z+depth*.5*Math.sin(a)*dist;
        const tone=[0x526145,0x647651,0x789162,0x73825a,0x82916a][k%5];
        for(let l=0;l<6;l++){
          const angle=l*2.40+r()*.45,reach=.14+r()*.17,w=.013+r()*.029,dx=Math.cos(angle),dz=Math.sin(angle);
          const yy=height*(.44+r()*.70),base=[cx,.045,cz],mx=cx+dx*reach*.42,mz=cz+dz*reach*.42;
          const lft=[mx-dz*w,yy*.79,mz+dx*w],rgt=[mx+dz*w,yy*.75,mz-dx*w];
          const tip=[cx+dx*reach,yy*(.68+r()*.35),cz+dz*reach];
          tri(base,lft,rgt,tone);tri(lft,tip,rgt,tone);
        }
      }
      const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(arr,3));geo.setAttribute('color',new T.Float32BufferAttribute(cols,3));geo.setIndex(indices);geo.computeVertexNormals();
      mesh(root,geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
    }
    borderPlants([[16.6,-10.4,3.5,1.4,.50],[17.4,-9.15,3.1,1.25,.30],[16.4,-12.1,2.8,1.25,.36],[29.8,-10.6,4.8,1.2,.48],[32.6,-9.7,3.3,1.45,.43],[33.6,-12.1,2.5,1.12,.54],[12.0,-66.3,5.3,.68,.40],[40.1,-72.8,5.25,1.5,.43],[12.6,-76.7,5.6,1.6,.36]]);
    function floweringTree(x,z,seed,scale){
      const g=group(root,x,0,z);g.scale.setScalar(scale);
      let state=seed;const r=()=>((state=(state*1664525+1013904223)>>>0)/4294967296);
      const points=[],colors=[],index=[];
      function foliage(a,b,c,color){
        const i=points.length/3;points.push(...a,...b,...c);index.push(i,i+1,i+2);
        const tone=new T.Color(color);for(let j=0;j<3;j++)colors.push(tone.r,tone.g,tone.b);
      }
      for(let j=0;j<4;j++){
        const ang=1.97*j+r()*.35,dx=Math.cos(ang),dz=Math.sin(ang),len=.67+r()*.47;
        const joint=[dx*len,2.85+r()*.4,dz*len];
        beam(g,0x736757,[0,.04,0],[dx*.32,1.59,dz*.35],.115,7,.080);
        beam(g,0x776c5c,[dx*.32,1.59,dz*.35],joint,.081,8,.057);
        for(let f=0;f<4;f++){
          const a=ang+(f-1.5)*.59+r()*.25;
          const end=[joint[0]+Math.cos(a)*(1.03+r()*.67),joint[1]+1.3+r()*.80,joint[2]+Math.sin(a)*(1.19+r()*.65)];
          beam(g,0x796956,joint,end,.051,6,.015);
          for(let l=0;l<135;l++){
            const az=r()*6.28,rr=Math.sqrt(r())*.83,px=end[0]+Math.cos(az)*rr,py=end[1]+(r()-.61)*1.03,pz=end[2]+Math.sin(az)*rr;
            const leafA=r()*6.28,rad=.08+r()*.12,xx=Math.cos(leafA)*rad,zz=Math.sin(leafA)*rad,w=.025+r()*.032;
            const c=[0x7d845a,0x65774b,0x8f935d,0x796a50][l%4];
            foliage([px,py,pz],[px+xx*.5-zz/rad*w,py+.046,pz+zz*.5+xx/rad*w],[px+xx,py+.06,pz+zz],c);
            if(l%4===1){
              const fc=[0xbd7d85,0xcf8a97,0xd9a3ad,0xb87588][(l+f)%4],d=.038+r()*.04;
              for(let j=0;j<4;j++){
                const t=j*1.57;foliage([px,py,pz],[px+Math.cos(t)*d,py+.03+pz*.002,pz+Math.sin(t)*d],[px+Math.cos(t+.75)*d,py+.026,pz+Math.sin(t+.75)*d],fc);
              }
            }
          }
        }
      }
      const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(points,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(index);geo.computeVertexNormals();mesh(g,geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
    }
    floweringTree(31.6,-11.4,177,1.13);floweringTree(13.05,-61.6,281,.93);
    const placements={
      people:[
        [-7.85,6.0,-1.48,'walk',12,.12,3.9],[-2.40,3.95,.58,'stand',8,.05],
        [-3.34,4.58,-.86,'stand',31,.05],[8.48,6.13,-.65,'walk',15,.06],[9.53,6.03,-1.01,'walk',18,.06],
        [7.82,12.9,-1.57,'cycle',21,.05,3.6],[1.30,-5.20,-2.97,'walk',37,.05],
        [5.40,-17.85,.72,'walk',24,.05],[10.55,-13.02,.10,'sit',22,.05],[18.5,-11.72,-.46,'sit',46,.05],
        [16.0,-14.35,1.56,'walk',5,.05],[17.14,-16.9,-1.35,'walk',13,.05],
        [23.5,-23.80,.10,'sit',27,.00],[24.5,-23.78,-.14,'sit',14,.00],[25.35,-23.78,.08,'sit',4,.00],
        [30.91,-29.66,.13,'stand',28,.05],[30.1,-29.36,2.35,'stand',25,.05],
        [48.05,-26.65,-.35,'walk',19,.05],[54.18,-42.17,-3.10,'cycle',30,.05],
        [46.95,-65.70,-2.58,'stand',11,.05],[47.72,-65.33,-.32,'stand',34,.05],
        [15.58,-64.27,-.05,'sit',2,.05],[18.24,-65.25,-.75,'walk',23,.05],
        [23.70,-68.7,1.57,'cycle',10,.05,4.2],[28.15,-71.36,-.04,'sit',17,.05],
        [38.66,-60.04,1.97,'walk',40,.05],[20.46,-56.8,-.47,'walk',7,.05],
        [24.19,-54.59,2.05,'stand',50,.05],[26.12,-55.05,-1.19,'stand',36,.05]
      ],
      bikes:[[-12.34,5.48,1.04,4,.05],[-13.20,5.61,1.23,13,.05],[-14.07,5.57,1.08,22,.05],
        [44.9,-66.75,.36,8,.05],[45.76,-66.90,.41,21,.05],[46.65,-66.87,.35,28,.05],[47.52,-66.82,.29,16,.05]],
      benches:[[10.60,-13.05,.10,3,.05],[16.0,-64.42,-.05,12,.05],[28.75,-71.50,-.04,17,.05],[32.00,-71.5,-.04,25,.05]]
    };
    if(window.addCampusLife)window.addCampusLife(T,root,placements);
  }

  function context(){
    // The contemporary blocks read at a distance; they establish the street scale.
    const tower=group(root,-30,0,-44);
    B(tower,0xa09886,0,22.7,0,17,45.4,16.4);
    for(let i=0;i<15;i++){
      for(const s of [-1,1]){
        B(tower,0x718185,s*8.52,1.47+i*2.94,0,.17,1.90,15.40);
        B(tower,0xa09888,s*8.57,2.61+i*2.94,0,.32,.18,16.5);
        for(let k=0;k<4;k++)B(tower,0xa59685,s*8.64,1.47+i*2.94,-5.55+k*3.65,.16,1.88,.17);
      }
      B(tower,0x657677,0,1.45+i*2.94,8.24,15.75,1.88,.15);
      B(tower,0x998b7c,0,2.62+i*2.94,8.39,17.31,.20,.43);
      for(let j=0;j<6;j++)B(tower,0xa99a89,-6.5+j*2.6,1.43+i*2.94,8.40,.16,1.90,.16);
    }
    for(const [x,z,w,d,h,col] of [[-60,-92,19,34,13,0xbeaa8b],[99,-41,20,27,12,0xb6a594],[94,-163,30,28,15,0xb7a88f],[-33,-163,23,33,13,0xb7a28e],[35,-194,54,13,12,0xbbad98],[63,52,14,19,34,0xb5a58e],[-56,52,18,17,31,0xb8a999]]){
      B(root,col,x,h/2,z,w,h,d);
      for(let floor=2.0;floor<h-1;floor+=3)for(const side of [-1,1]){
        B(root,0x768382,x,floor,z+side*(d/2+.03),w*.86,1.5,.07);
        B(root,0xa99c88,x,floor-.88,z+side*(d/2+.10),w,.18,.23);
      }
    }
  }
  landscape();gardenBeds();planeTrees();gate();shengHouse();oldLibrary();middleHall();context();campusStreet();
  return {
    views:[
      {name:'华山路老校门',eye:[-.78,2.04,23.5],target:[0,3.89,0]},
      {name:'入口花园',eye:[24.5,1.67,-1.7],target:[25.5,6.2,-41],fov:53},
      {name:'草坪边的老图书馆',eye:[27.8,2.05,-88.8],target:[25.4,7.9,-43]}
    ],
    route:[[0,1.70,22],[0,1.70,7],[0,1.70,0],[-1.5,1.70,-12],[-4.5,1.70,-22],
      [4,1.70,-20],[12,1.70,-16],[26,1.70,-15],[39,1.70,-16],[41.8,1.70,-19.9],[46,1.70,-23.7],[50,1.70,-26],
      [53,1.70,-43],[52.1,1.70,-51.7],[50.25,1.70,-55],[50,1.70,-57.2],[49.6,1.70,-59.1],[48.6,1.70,-60.5],
      [42,1.70,-65],[35,1.70,-69],[35,1.70,-88]]
  };
};
