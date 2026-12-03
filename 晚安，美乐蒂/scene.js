/* Offline scenery and first-person movement for Goodnight, My Melody. */
(() => {
  'use strict';
  const T = window.THREE;
  const TAU = Math.PI * 2;
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const areas = [
    { name:'晚安长廊', x0:-2.4,x1:2.4,z0:-9,z1:10 },
    { name:'玫瑰茶室', x0:-9,x1:-2.4,z0:0.25,z1:7.75 },
    { name:'月影琴房', x0:2.4,x1:9,z0:-2.8,z1:4.8 },
    { name:'星星育婴室', x0:-4.5,x1:4.5,z0:-15.8,z1:-9 }
  ];
  const hunterRadius=.28;
  const circleSamples=[[1,0],[-1,0],[0,1],[0,-1],[.72,.72],[-.72,.72],[.72,-.72],[-.72,-.72]];
  const chaseEntries=[[-.68,8.1],[.55,5.1],[-.77,1.8],[.81,-2.7],[-.30,-7.9],
    [-3.45,4.15],[-5.85,2.2],[3.54,1.2],[6.4,2.65],[.48,-10.1],[-1.5,-13.2]];
  const openings = [
    { axis:'x', at:-2.4, lo:2.75,hi:5.25 },
    { axis:'x', at:2.4, lo:-.25,hi:2.25 },
    { axis:'z', at:-9, lo:-1.3,hi:1.3 }
  ];
  const keys = [
    { id:'rose',kind:'key',label:'拾取玫瑰发条',x:-7.55,z:4, y:1.23 },
    { id:'moon',kind:'key',label:'拾取月亮发条',x:7.55,z:1,y:1.36 },
    { id:'star',kind:'key',label:'拾取星星发条',x:0,z:-14.35,y:1.27 }
  ];
  // Rotation of a cabinet whose doors face local +Z.
  const covers = [
    { x:1.93,z:6.65,r:-Math.PI/2 }, {x:-1.93,z:-5.3,r:Math.PI/2},
    { x:-5.6,z:7.22,r:Math.PI }, {x:5.55,z:-2.27,r:0}, {x:3.96,z:-12.8,r:-Math.PI/2}
  ].map((p,i) => ({...p,id:'wardrobe-'+i,kind:'hide',label:'躲进衣柜',y:1.35}));
  const evidence = [
    ['portrait','查看兔子肖像',-2.30,7.23,2.12], ['clock','查看长廊挂钟',2.27,-7.28,1.96],
    ['cup','查看空茶杯',-7.95,6.49,.94], ['ledger','查看座位簿',-5.35,.91,.99],
    ['score','查看摇篮曲乐谱',7.57,-1.92,1.37], ['piano','查看玩具琴键',5.25,4.09,.87],
    ['crib','查看摇篮',-2.90,-13.68,.95], ['mirror','查看梳妆镜',2.67,-15.25,1.62]
  ].map(([id,label,x,z,y])=>({id,label,x,z,y,kind:'inspect'}));
  const powerMarks = {
    1:{id:'score',x:7.76,y:1.43,z:-1.79,label:'照读谱纸上的三角刻痕'},
    2:{id:'clock',x:2.045,y:1.42,z:-6.775,label:'检查挂钟旁的保险闸'}
  };
  const stationNames = {rose:'查看玫瑰上弦台',moon:'查看月亮上弦台',star:'查看星星上弦台'};
  const exit = {id:'exit',kind:'exit',label:'打开宅邸正门',x:0,z:9.82,y:1.5};
  let randomState = 262488;
  const rand = () => ((randomState = (1664525 * randomState + 1013904223) >>> 0) / 4294967296);
  function makeCanvas(w,h) {const c=document.createElement('canvas');c.width=w;c.height=h;return [c,c.getContext('2d',{willReadFrequently:true})];}
  function ellipse(c,x,y,rx,ry,fill,rot=0) {
    c.beginPath();c.ellipse(x,y,Math.max(.05,rx),Math.max(.05,ry),rot,0,TAU);c.fillStyle=fill;c.fill();
  }
  function stroke(c,col,width,points) {
    c.beginPath();c.moveTo(...points[0]);for(const p of points.slice(1))c.lineTo(...p);
    c.strokeStyle=col;c.lineWidth=width;c.stroke();
  }
  function grain(c,scale, stain=0) {
    const w=c.canvas.width,h=c.canvas.height,im=c.getImageData(0,0,w,h),d=im.data;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(x+y*w)*4;
      const n=(rand()-.5)*scale+Math.sin(x*.032+Math.sin(y*.02))*Math.cos(y*.037)*stain;
      d[i]+=n;d[i+1]+=n*.88;d[i+2]+=n*.8;
    }c.putImageData(im,0,0);
  }
  function texture(c,repeat=false) {
    const t=new T.CanvasTexture(c); t.colorSpace=T.SRGBColorSpace;
    if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;
    return t;
  }
  function rose(c,x,y,s,dark,light) {
    c.save();c.translate(x,y);c.scale(s,s);
    for(let i=0;i<7;i++){c.save();c.rotate(i*TAU/7+.3);ellipse(c,0,-4,3.5,5,dark);c.restore();}
    for(let i=0;i<5;i++){c.save();c.rotate(i*TAU/5);ellipse(c,0,-2.3,2.8,3.4,light);c.restore();}
    ellipse(c,.4,-.2,1.75,1.4,dark);c.restore();
  }
  function wallpaper(base,ink) {
    const [cv,c]=makeCanvas(256,256);c.fillStyle=base;c.fillRect(0,0,256,256);
    for(let x=0;x<256;x+=16){c.fillStyle='rgba(24,12,20,.075)';c.fillRect(x,0,4,256);c.fillStyle='rgba(236,209,179,.06)';c.fillRect(x+5,0,1,256);}
    for(let row=-1;row<4;row++)for(let col=-1;col<3;col++){
      const x=col*128+(row%2?64:0),y=row*64;c.save();c.translate(x,y);
      for(const sign of [-1,1]){c.save();c.scale(sign,1);c.strokeStyle=ink;c.lineWidth=1.1;c.beginPath();c.moveTo(0,25);
        c.bezierCurveTo(9,19,1,7,17,1);c.bezierCurveTo(29,-4,28,-15,21,-13);c.bezierCurveTo(18,-11,19,-7,23,-8);c.stroke();
        ellipse(c,10,10,4.6,1.6,ink,-.77);ellipse(c,17,5,4,1.5,ink,.33);c.restore();}
      rose(c,0,-5,.82,ink,'#a07a78');ellipse(c,0,-21,1.2,2.5,ink);c.restore();
    }
    grain(c,13,5);return texture(cv,true);
  }
  function planks() {
    const [cv,c]=makeCanvas(512,512);for(let j=0;j<8;j++){const v=Math.floor(rand()*18);
      c.fillStyle='rgb('+(91+v)+','+(61+v)+','+(53+v)+')';c.fillRect(0,j*64,512,64);
      for(let k=0;k<100;k++){const y=j*64+rand()*62;c.strokeStyle=k%3?'rgba(38,21,22,.16)':'rgba(206,154,116,.17)';
        c.lineWidth=rand()*1.4;c.beginPath();const s=rand()*512;c.moveTo(s,y);c.bezierCurveTo(s+35,y-1,s+85,y+2,s+105+rand()*55,y+.5);c.stroke();}
      c.fillStyle='#392b2a';c.fillRect(0,j*64,512,2);c.fillRect((j*137)%512,j*64,3,64);
      for(const yy of [5,58]){ellipse(c,((j*137)%512)+8,j*64+yy,1.5,1,'#372626');}
    }grain(c,12,2);return texture(cv,true);
  }
  function clothTexture() {
    const [cv,c]=makeCanvas(192,192);c.fillStyle='#dfdad7';c.fillRect(0,0,192,192);
    for(let j=0;j<192;j+=2){stroke(c,'rgba(65,44,57,.15)',.7,[[0,j],[192,j]]);
      stroke(c,'rgba(255,249,240,.27)',.65,[[j,0],[j,192]]);}
    for(let i=0;i<1400;i++){const x=rand()*192,y=rand()*192;
      stroke(c,i%3?'rgba(83,53,68,.12)':'rgba(255,255,241,.33)',rand()*.9+.3,[[x,y],[x+rand()*2,y+2+rand()*4]]);}
    grain(c,38,15);const t=texture(cv,true);t.repeat.set(2,1);return t;
  }
  function outdoor() {
    const [cv,c]=makeCanvas(320,384);const sky=c.createLinearGradient(0,0,0,384);
    sky.addColorStop(0,'#343a50');sky.addColorStop(.66,'#778397');sky.addColorStop(1,'#54636d');c.fillStyle=sky;c.fillRect(0,0,320,384);
    const moon=c.createRadialGradient(217,83,2,217,83,55);moon.addColorStop(0,'#e5dcd1');moon.addColorStop(.17,'#c3c6cc');moon.addColorStop(.32,'rgba(180,185,199,.35)');moon.addColorStop(1,'rgba(179,181,199,0)');c.fillStyle=moon;c.fillRect(145,0,145,158);
    for(let i=0;i<95;i++){const x=rand()*320,y=rand()*195;ellipse(c,x,y,.3+rand()*.75,.3+rand()*.7,'rgba(231,228,225,.6)');}
    function branch(x,y,a,len,thick,depth,color){const dx=x+Math.cos(a)*len,dy=y+Math.sin(a)*len;stroke(c,color,thick,[[x,y],[dx,dy]]);
      if(depth<=0)return;branch(dx,dy,a+rand()*.58-.42,len*(.60+rand()*.20),thick*.69,depth-1,color);
      if(depth>1)branch(dx,dy,a+(rand()>.5?1:-1)*(.31+rand()*.65),len*(.45+rand()*.27),thick*.59,depth-1,color);}
    for(let i=0;i<12;i++)branch(i*30-7,389,-1.54+(rand()-.5)*.34,47+rand()*29,2.8+rand()*2,5,'#4a5664');
    branch(282,397,-1.73,105,13,7,'#2b3441');branch(5,391,-1.28,89,8,7,'#313947');
    for(let i=0;i<180;i++){const x=rand()*320,y=rand()*384;
      stroke(c,'rgba(177,193,204,.21)',.6,[[x,y],[x-1.7,y+rand()*12]]);}
    grain(c,12,5);return texture(cv);
  }
  function contactTexture() {
    const [cv,c]=makeCanvas(128,128);const g=c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'rgba(25,15,24,.70)');g.addColorStop(.46,'rgba(29,17,27,.60)');g.addColorStop(.84,'rgba(36,23,29,.14)');g.addColorStop(1,'rgba(38,26,31,0)');
    c.fillStyle=g;c.fillRect(0,0,128,128);return texture(cv);
  }
  function rugTexture() {
    const [cv,c]=makeCanvas(256,512);
    c.fillStyle='#713d48';c.fillRect(0,0,256,512);
    for(let i=0;i<7;i++){c.strokeStyle=['#47343d','#c39375','#985e66','#5c414b','#b98a70','#ac7580','#5f4446'][i];
      c.lineWidth=i%3+1;c.strokeRect(3+i*3,3+i*3,250-i*6,506-i*6);}
    function diamond(x,y,xr,yr,ink){stroke(c,ink,1.6,[[x,y-yr],[x+xr,y],[x,y+yr],[x-xr,y],[x,y-yr]]);}
    for(let y=40;y<500;y+=32){diamond(14,y,5,8,'#b08164');diamond(242,y,5,8,'#b08164');}
    for(let y=64;y<500;y+=96){diamond(128,y,63,41,'#97686d');diamond(128,y,51,32,'#a47873');
      rose(c,128,y,1.65,'#b48a79','#814f5c');for(const sx of [-1,1]){rose(c,128+sx*67,y+37,.65,'#ab7979','#c19880');}}
    grain(c,23,8);return texture(cv);
  }
  function portrait(variant=0) {
    const [cv,c]=makeCanvas(250,334);
    const bg=c.createRadialGradient(128,145,18,125,165,195);bg.addColorStop(0,['#695956','#69515b','#56545c'][variant]);bg.addColorStop(1,'#211e28');
    c.fillStyle=bg;c.fillRect(0,0,250,334);
    for(let i=0;i<850;i++){const x=rand()*250,y=rand()*334;stroke(c,'rgba(179,145,123,.09)',1+rand()*2,[[x,y],[x+rand()*7,y+rand()*4]]);}
    const xx=[130,118,133][variant],yy=185;
    ellipse(c,xx,309,66,65,'#59363c');ellipse(c,xx,285,41,33,'#ad8e78');ellipse(c,xx,291,25,25,'#91706b');
    ellipse(c,xx-37,112,22,66,'#824f5d',-.2);ellipse(c,xx+34,103,24,73,'#8c5865',.23);
    ellipse(c,xx-36,108,11,46,'#633f4f',-.2);ellipse(c,xx+33,100,12,51,'#69404e',.23);
    const hood=c.createRadialGradient(xx-20,yy-30,6,xx,yy,77);hood.addColorStop(0,'#b27880');hood.addColorStop(1,'#633f4d');ellipse(c,xx,yy,76,65,hood);
    const face=c.createRadialGradient(xx-20,yy-1,5,xx,yy+15,57);face.addColorStop(0,'#dfcbb0');face.addColorStop(1,'#95847a');
    ellipse(c,xx,yy+13,55,42,face);
    for(let s of [-1,1]){ellipse(c,xx+s*23,yy+12,4.3,8.3,'#241c22');ellipse(c,xx+s*23-1,yy+9,1.2,1.7,'#dbbdad');}
    ellipse(c,xx,yy+24,4.5,2.8,'#c59a6a');
    c.beginPath();c.moveTo(xx-5,yy+32);c.quadraticCurveTo(xx,yy+35,xx+5,yy+31);c.strokeStyle='#795557';c.lineWidth=1.5;c.stroke();
    for(let i=0;i<5;i++)ellipse(c,xx-42+Math.cos(i*TAU/5)*10,yy-46+Math.sin(i*TAU/5)*10,9,8,'#c3ad98');
    ellipse(c,xx-42,yy-46,6.3,5.7,'#b58e64');
    c.fillStyle='#463038';c.fillRect(0,323,250,11);
    for(let i=0;i<18;i++){let x=rand()*250,y=rand()*334;const pts=[[x,y]];for(let j=0;j<4;j++){x+=rand()*12-5;y+=rand()*9;pts.push([x,y]);}stroke(c,'rgba(25,19,26,.4)',.7,pts);}
    grain(c,18,4);return texture(cv);
  }
  function rabbitEcho(c,x,y,scale,sleeping=false) {
    c.save();c.translate(x,y);c.scale(scale,scale);
    ellipse(c,0,33,23,22,'#a6a09a');ellipse(c,-12,-28,6,18,'#c4bdb4',-.24);ellipse(c,12,-27,6,20,'#c3b6ae',.24);
    ellipse(c,0,0,25,22,'#cac3b6');ellipse(c,-2,4,19,14,'#dbd2c2');
    for(const sign of [-1,1]){if(sleeping){c.beginPath();c.moveTo(sign*8-3,2);c.quadraticCurveTo(sign*8,5,sign*8+3,2);c.strokeStyle='#473640';c.lineWidth=1.6;c.stroke();}
      else ellipse(c,sign*8,2,1.4,2.2,'#493d47');}
    ellipse(c,0,7.2,2.1,1.6,'#ae8c72');c.restore();
  }
  function changedPortrait(original,act) {
    const [cv,c]=makeCanvas(250,334);c.drawImage(original,0,0);
    if(act===2){c.globalAlpha=.47;ellipse(c,69,169,4,18,'#c9bbb0',-.34);}
    else if(act>=3){c.globalAlpha=act===3?.70:.92;rabbitEcho(c,67,246,1.27,act===4);}
    c.globalAlpha=1;
    if(act===4){for(const cx of [107,153]){ellipse(c,cx,197,5.4,9,'#c9b7a0');
      c.beginPath();c.moveTo(cx-4.2,197);c.quadraticCurveTo(cx,200.8,cx+4.2,196.5);c.strokeStyle='#4c3d41';c.lineWidth=1.5;c.stroke();}}
    return texture(cv);
  }
  function plaqueText(title,sub,w=512,h=132) {
    const [cv,c]=makeCanvas(w,h);const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#423333');g.addColorStop(.52,'#34272d');g.addColorStop(1,'#281c24');
    c.fillStyle=g;c.fillRect(0,0,w,h);c.strokeStyle='#ab8971';c.lineWidth=3;c.strokeRect(8,7,w-16,h-14);c.strokeStyle='#6a5750';c.lineWidth=1;c.strokeRect(14,13,w-28,h-26);
    c.textAlign='center';c.textBaseline='middle';c.fillStyle='#e7c9ad';c.font='bold '+(sub?52:58)+'px "Songti SC","Noto Serif CJK SC",serif';c.fillText(title,w/2,sub?h*.4:h*.5,w*.88);
    if(sub){c.font='20px Georgia,serif';c.fillStyle='#ccaa90';c.fillText(sub,w/2,h*.76,w*.85);}
    for(const x of [18,w-18])ellipse(c,x,h/2,3,3,'#b18c66');grain(c,6);return texture(cv);
  }
  function haloTexture() {
    const [cv,c]=makeCanvas(128,128);const g=c.createRadialGradient(64,64,0,64,64,63);
    g.addColorStop(0,'rgba(255,235,198,1)');g.addColorStop(.095,'rgba(255,211,154,.83)');g.addColorStop(.27,'rgba(255,182,115,.36)');g.addColorStop(.64,'rgba(246,125,83,.09)');g.addColorStop(1,'rgba(224,100,72,0)');
    c.fillStyle=g;c.fillRect(0,0,128,128);return texture(cv);
  }
  const distXZ = (a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  // Sample the same collision footprint used by movement, including the spaces between grid points.
  class HouseNavigation {
    constructor(scene) {
      this.scene=scene;this.spacing=.34;this.x0=-9;this.z0=-15.8;
      this.width=Math.ceil(18/this.spacing)+1;this.height=Math.ceil(25.8/this.spacing)+1;
      this.nodes=new Array(this.width*this.height);this.links=new Array(this.nodes.length);
      this.parent=new Int32Array(this.nodes.length);this.queue=new Int32Array(this.nodes.length);
      for(let iz=0;iz<this.height;iz++)for(let ix=0;ix<this.width;ix++){
        const x=this.x0+ix*this.spacing,z=this.z0+iz*this.spacing,id=iz*this.width+ix;
        if(scene.fits(x,z,hunterRadius+.045)){this.nodes[id]={x,z,id,ix,iz};this.links[id]=[];}
      }
      for(const a of this.nodes){if(!a)continue;
        for(const [dx,dz] of [[1,0],[0,1],[1,1],[-1,1]]){const ix=a.ix+dx,iz=a.iz+dz;
          if(ix<0||ix>=this.width||iz>=this.height)continue;
          const b=this.nodes[iz*this.width+ix];
          if(!b||!this.clear(a,b))continue;
          this.links[a.id].push(b.id);this.links[b.id].push(a.id);
        }
      }
      // Narrow decorative gaps can hold a single sample with no approach for a full-size toy.
      const entry=this.nodes.find(n=>n&&Math.abs(n.x)<.24&&Math.abs(n.z-7.8)<.24);
      const connected=new Set([entry.id]);let head=0,tail=1;this.queue[0]=entry.id;
      while(head<tail){const id=this.queue[head++];for(const next of this.links[id])if(!connected.has(next)){connected.add(next);this.queue[tail++]=next;}}
      for(const n of this.nodes)if(n&&!connected.has(n.id)){this.nodes[n.id]=undefined;this.links[n.id]=undefined;}
    }
    clear(a,b) {
      const dx=b.x-a.x,dz=b.z-a.z,n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.085));
      for(let k=1;k<=n;k++)if(!this.scene.fits(a.x+dx*k/n,a.z+dz*k/n,hunterRadius))return false;
      return true;
    }
    closest(p,fromInside) {
      const cx=Math.round((p.x-this.x0)/this.spacing),cz=Math.round((p.z-this.z0)/this.spacing);
      for(let r=1;r<=5;r+=2){let best=null,dist=Infinity;
        for(let z=Math.max(0,cz-r);z<=Math.min(this.height-1,cz+r);z++)for(let x=Math.max(0,cx-r);x<=Math.min(this.width-1,cx+r);x++){
          const n=this.nodes[z*this.width+x];if(!n)continue;
          const d=(p.x-n.x)**2+(p.z-n.z)**2;
          if(d>=dist||fromInside&&!this.clear(p,n))continue;
          // If the target itself only fits the player, never snap through a closed wall.
          if(!fromInside&&this.scene.eyeOcclusion(n,p)>=.76)continue;
          best=n;dist=d;
        }if(best)return best;
      }return null;
    }
    path(from,goal) {
      if(this.clear(from,goal))return [{x:goal.x,z:goal.z}];
      const start=this.closest(from,true),end=this.closest(goal,false);
      if(!start||!end)return [];
      const prev=this.parent,q=this.queue;prev.fill(-1);let head=0,tail=1;q[0]=start.id;prev[start.id]=start.id;
      while(head<tail&&prev[end.id]===-1){const id=q[head++];
        for(const next of this.links[id]){if(prev[next]!==-1)continue;prev[next]=id;q[tail++]=next;}
      }
      if(prev[end.id]===-1)return [];
      const chain=[];for(let id=end.id;id!==start.id;id=prev[id])chain.push(this.nodes[id]);chain.push(start);chain.reverse();
      if(this.clear(end,goal))chain.push({x:goal.x,z:goal.z});
      const route=[];let origin=from;
      for(let i=0;i<chain.length;){let last=i;
        // Pull a straight segment through the corridor but keep every furniture corner that matters.
        for(let k=i+1;k<chain.length;k++){if(!this.clear(origin,chain[k]))break;last=k;}
        if(distXZ(origin,chain[last])>.012){route.push(chain[last]);origin=chain[last];}i=last+1;
      }
      return route;
    }
  }
  // Parameter at which a horizontal ray enters an axis-aligned footprint.
  function entryTime(a,b,box) {
    let near=0,far=1;
    for(const [start,delta,low,high] of [[a.x,b.x-a.x,box.x0,box.x1],[a.z,b.z-a.z,box.z0,box.z1]]){
      if(Math.abs(delta)<.00001){if(start<low||start>high)return Infinity;continue;}
      let t0=(low-start)/delta,t1=(high-start)/delta;if(t0>t1)[t0,t1]=[t1,t0];
      near=Math.max(near,t0);far=Math.min(far,t1);if(near>far)return Infinity;
    }return near;
  }
  class MelodyScene {
    constructor(canvas) {
      this.canvas=canvas;
      this.renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false});
      this.maxPixelRatio=Math.min(window.devicePixelRatio||1,1.55);
      this.renderer.setPixelRatio(this.maxPixelRatio);
      this.renderer.outputColorSpace=T.SRGBColorSpace;
      this.scene=new T.Scene();this.scene.background=new T.Color('#19151e');this.scene.fog=new T.FogExp2('#241e29',.042);
      this.camera=new T.PerspectiveCamera(69,1,.045,52);this.camera.rotation.order='YXZ';this.scene.add(this.camera);
      this.fixed=new T.Group();this.scene.add(this.fixed);
      this.hitboxes=[];this.sightBlocks=[];this.items=new Map();this.wardrobeViews=new Map();
      this.cube=new T.BoxGeometry();this.ball=new T.SphereGeometry(1,14,9);this.round=new T.CylinderGeometry(1,1,1,16);
      this.plane=new T.PlaneGeometry();this.glows=[];this.flamePoints=[];this.paint={};
      const standard=(color,roughness=.85,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
      const lambert=(color,map)=>new T.MeshLambertMaterial({color,map:map||null});
      this.m={wood:lambert('#66433e'),dark:lambert('#493333'),ebony:lambert('#30262d'),gold:standard('#ac895c',.55,.3),
        brass:standard('#cd9b62',.44,.4),pink:lambert('#a66f78'),fabric:lambert('#794552'),silk:lambert('#af6979'),
        cream:lambert('#d8bda3'),ivory:lambert('#dfcabb'),blue:lambert('#66727d'),ceiling:lambert('#7c626b'),
        wax:lambert('#d0ab90'),floor:lambert('#fff5e4',planks()),wall:lambert('#fff3ed',wallpaper('#9d7c80','#73515e')),
        tea:lambert('#ffeddf',wallpaper('#b28786','#7e5c63')),music:lambert('#e3e1ed',wallpaper('#8d8392','#685965')),
        nursery:lambert('#f8efe1',wallpaper('#ad9497','#7f6874')),carpet:lambert('#fff4dd',rugTexture()),
        seam:lambert('#4b3443'),eye:standard('#120d17',.17,.25),nose:standard('#d5ab65',.62),
        key:standard('#eac290',.4,.4),window:new T.MeshBasicMaterial({color:'#8e9da8'}),
        flame:new T.MeshBasicMaterial({color:'#ffddaa'}),gem:new T.MeshBasicMaterial({color:'#ffe3a3'}),
        chalk:lambert('#bea18d'),dusk:lambert('#5d616c'),green:lambert('#666651')};
      this.m.key.emissive.setHex(0x6e3e19);this.m.key.emissiveIntensity=.75;
      this.m.glass=new T.MeshBasicMaterial({map:outdoor(),color:'#b4b7cf'});this.m.contact=new T.MeshBasicMaterial({map:contactTexture(),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
      this.weave=clothTexture();this.m.fabric.map=this.weave;this.m.silk.map=this.weave;
      this.halo=haloTexture();this.ill=createIllumination(this.scene,this.camera);
      this.buildArchitecture();this.buildInterior();this.buildEvidence();this.buildMemories();this.buildLightEffects();this.buildFuse();
      this.bakeGroup(this.fixed);this.ball=new T.SphereGeometry(1,20,14);this.makeItems();this.makeHunter();this.makeTorch();this.makeDust();
      this.camera.add(this.ill.torch);this.camera.add(this.ill.aim);this.resize();this.reset();
    }
    mesh(parent,geometry,material,x,y,z,sx=1,sy=1,sz=1) {
      const m=new T.Mesh(geometry,material);m.position.set(x,y,z);m.scale.set(sx,sy,sz);parent.add(m);return m;
    }
    box(p,m,x,y,z,w,h,d){return this.mesh(p,this.cube,m,x,y,z,w,h,d);}
    oval(p,m,x,y,z,w,h,d){return this.mesh(p,this.ball,m,x,y,z,w,h,d);}
    cyl(p,m,x,y,z,w,h,d=w){return this.mesh(p,this.round,m,x,y,z,w,h,d);}
    group(x,y,z,r=0,p=this.fixed){const g=new T.Group();g.position.set(x,y,z);g.rotation.y=r;p.add(g);return g;}
    planeAt(p,m,x,y,z,w,h,r=0){const mesh=this.mesh(p,this.plane,m,x,y,z,w,h,1);mesh.rotation.y=r;return mesh;}
    rectSurface(p,m,x,y,z,w,h,u,v,horizontal=false) {
      const g=new T.PlaneGeometry(w,h);const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*u,uv.getY(i)*v);
      const a=this.mesh(p,g,m,x,y,z);if(horizontal)a.rotation.x=-Math.PI/2;return a;
    }
    addObstacle(x,z,w,d,top=.98) {
      this.hitboxes.push({x,z,w:w/2,d:d/2});
      if(top>=1.18)this.sightBlocks.push({x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2,top,occlusion:.57});
      const shade=this.planeAt(this.fixed,this.m.contact,x,.019,z,w+1.0,d+.84);shade.rotation.x=-Math.PI/2;
    }
    rod(p,m,a,b,r) {
      const start=new T.Vector3(...a),end=new T.Vector3(...b),delta=end.clone().sub(start),mid=start.clone().add(end).multiplyScalar(.5);
      const s=this.cyl(p,m,mid.x,mid.y,mid.z,r,delta.length());s.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());return s;
    }
    ring(p,m,x,y,z,r,thick,rx=0,rz=0) {
      const s=this.mesh(p,new T.TorusGeometry(r,thick,7,24),m,x,y,z);s.rotation.set(rx,0,rz);return s;
    }
    label(parent,title,sub,x,y,z,width,r=0) {
      const key=title+sub;
      if(!this.paint[key]) this.paint[key]=new T.MeshBasicMaterial({map:plaqueText(title,sub),color:'#d2bdab'});
      return this.planeAt(parent,this.paint[key],x,y,z,width,width*132/512,r);
    }
    wallpaperWall(ax,az,bx,bz,mat,side=1) {
      this.sightBlocks.push({x0:Math.min(ax,bx)-.055,x1:Math.max(ax,bx)+.055,z0:Math.min(az,bz)-.055,z1:Math.max(az,bz)+.055,top:3.5,occlusion:.85});
      const w=Math.hypot(bx-ax,bz-az),g=this.group((ax+bx)/2,0,(az+bz)/2,-Math.atan2(bz-az,bx-ax)+(side<0?Math.PI:0));
      this.rectSurface(g,mat,0,2.28,0,w,2.44,w/1.85,2.44/1.82);
      this.box(g,this.m.dark,0,.54,0,w,1.08,.12);
      this.box(g,this.m.wood,0,.52,.067,w,.77,.019);
      for(let i=0,n=Math.max(1,Math.round(w/.96));i<n;i++) {
        const seg=w/n,x=-w/2+seg*(i+.5);this.box(g,this.m.dark,x,.5,.081,Math.max(.1,seg-.105),.58,.022);
        for(const yy of [.23,.77])this.box(g,this.m.wood,x,yy,.10,Math.max(.12,seg-.17),.032,.025);
        for(const sign of [-1,1])this.box(g,this.m.wood,x+sign*Math.max(0,seg/2-.09),.50,.10,.035,.55,.025);
      }
      [[.08,.15,.18],[1.03,.13,.18],[1.12,.035,.14],[3.40,.16,.23],[3.29,.038,.13]].forEach(([y,h,d])=>this.box(g,this.m.dark,0,y,.042,w,h,d));
      this.box(g,this.m.gold,0,1.095,.13,w,.018,.018);this.box(g,this.m.wood,0,3.32,.10,w,.05,.08);
    }
    floor(x0,x1,z0,z1) {
      const w=x1-x0,d=z1-z0,x=(x0+x1)/2,z=(z0+z1)/2;
      this.rectSurface(this.fixed,this.m.floor,x,0,z,w,d,w/3.1,d/3.1,true);
      this.box(this.fixed,this.m.ceiling,x,3.52,z,w,.06,d);
    }
    rug(x,z,w,d) {const a=this.planeAt(this.fixed,this.m.carpet,x,.013,z,w,d);a.rotation.x=-Math.PI/2;}
    arch(x,z,r,w,signTop) {
      const g=this.group(x,0,z,r),m=this.m;
      for(const s of [-1,1]) {
        this.box(g,m.dark,s*w/2,1.6,0,.19,3.2,.32);this.box(g,m.wood,s*w/2,.22,0,.29,.44,.40);
        this.box(g,m.wood,s*w/2,2.77,0,.33,.15,.42);this.box(g,m.gold,s*(w/2-.06),1.62,.167,.032,2.28,.025);
        for(const side of [-1,1]){const b=this.box(g,m.dark,s*(w/2-.14),3.05,.08*side,.17,.62,.26);b.rotation.z=-s*.70;}
      }
      this.box(g,m.dark,0,3.32,0,w+.32,.30,.35);this.box(g,m.gold,0,3.19,.19,w+.10,.022,.02);
      if(signTop)this.label(g,signTop,'',0,3.02,.2,1.34);
    }
    buildArchitecture() {
      const m=this.m;areas.forEach(a=>this.floor(a.x0,a.x1,a.z0,a.z1));
      // One-sided wall planes always face into the currently traversed room.
      const v=(x,a,b,mat,enterRight)=>this.wallpaperWall(x,a,x,b,mat,enterRight?-1:1);
      const h=(z,a,b,mat,enterSouth)=>this.wallpaperWall(a,z,b,z,mat,enterSouth?1:-1);
      for(const [lo,hi] of [[-9,2.75],[5.25,10]])v(-2.4,lo,hi,m.wall,true);
      for(const [lo,hi] of [[-9,-.25],[2.25,10]])v(2.4,lo,hi,m.wall,false);
      h(10,-2.4,2.4,m.wall,false);h(-9,-2.4,-1.3,m.wall,true);h(-9,1.3,2.4,m.wall,true);
      v(-9,.25,7.75,m.tea,true);h(.25,-9,-2.4,m.tea,true);h(7.75,-9,-2.4,m.tea,false);
      v(-2.4,.25,2.75,m.tea,false);v(-2.4,5.25,7.75,m.tea,false);
      v(9,-2.8,4.8,m.music,false);h(-2.8,2.4,9,m.music,true);h(4.8,2.4,9,m.music,false);
      v(2.4,-2.8,-.25,m.music,true);v(2.4,2.25,4.8,m.music,true);
      h(-15.8,-4.5,4.5,m.nursery,true);v(-4.5,-15.8,-9,m.nursery,true);v(4.5,-15.8,-9,m.nursery,false);
      h(-9,-4.5,-1.3,m.nursery,false);h(-9,1.3,4.5,m.nursery,false);
      this.arch(-2.4,4,Math.PI/2,2.5,'玫瑰茶室');this.arch(2.4,1,-Math.PI/2,2.5,'月影琴房');this.arch(0,-9,0,2.6,'星星育婴室');
      for(const z of [-6,-2.5,5.55])this.arch(0,z,0,4.56,'');
      this.rug(0,.45,1.92,17.6);this.rug(-5.85,4,4.82,4.9);this.rug(5.8,1,4.42,4.9);this.rug(0,-12.5,4.8,5.3);
    }
    glow(p,x,y,z,size,color='#ffbf8e',opacity=.55) {
      const sprite=new T.Sprite(new T.SpriteMaterial({map:this.halo,color,transparent:true,depthWrite:false,opacity,blending:T.AdditiveBlending}));
      p.add(sprite);sprite.position.set(x,y,z);sprite.scale.set(size,size,1);this.glows.push({sprite,size,opacity,seed:rand()*8});
    }
    candle(g,x,y,z,s=1) {
      const m=this.m;this.cyl(g,m.gold,x,y+.035*s,z,.125*s,.07*s);
      this.cyl(g,m.gold,x,y+.14*s,z,.045*s,.22*s);this.cyl(g,m.gold,x,y+.255*s,z,.082*s,.055*s);
      this.cyl(g,m.wax,x,y+.44*s,z,.045*s,.37*s);
      // Glow objects stay separate from the baked geometry.
      const v=new T.Vector3(x,y+.68*s,z);g.updateWorldMatrix(true,false);g.localToWorld(v);
      this.glow(this.scene,v.x,v.y,v.z,.63*s);
      this.flamePoints.push({x:v.x,y:v.y,z:v.z,s,intensity:1,glow:this.glows[this.glows.length-1]});
    }
    sconce(x,z,r) {
      const g=this.group(x,2.03,z,r),m=this.m;
      this.oval(g,m.gold,0,.22,0,.16,.24,.04);this.rod(g,m.brass,[0,.17,.03],[0,.03,.33],.027);
      this.candle(g,0,.04,.32,.88);
    }
    framed(x,z,r,variant,w=.91) {
      const g=this.group(x,2.13,z,r),h=w*1.36,m=this.m,mat='portrait'+variant;
      if(!this.paint[mat])this.paint[mat]=new T.MeshLambertMaterial({map:portrait(variant===3?0:variant),emissive:'#302026',emissiveIntensity:.14});
      this.box(g,m.ebony,0,0,0,w+.15,h+.15,.11);
      this.box(g,m.gold,0,0,.047,w+.08,h+.08,.08);this.box(g,m.dark,0,0,.085,w+.012,h+.012,.029);
      this.planeAt(g,this.paint[mat],0,0,.104,w,h);
      for(const s of [-1,1])for(const t of [-1,1]){this.oval(g,m.brass,s*(w*.5+.025),t*(h*.5+.025),.11,.048,.045,.023);}
    }
    wardrobe(info) {
      const {x,z,r}=info,g=this.group(x,0,z,r),m=this.m;
      this.box(g,m.ebony,0,1.24,0,1.51,2.36,.77);this.box(g,m.wood,0,.15,.03,1.63,.19,.86);
      this.box(g,m.wood,0,2.48,0,1.69,.16,.92);this.box(g,m.gold,0,2.39,0,1.58,.035,.83);
      this.box(g,m.dark,0,2.60,-.01,1.55,.13,.78);
      for(let s of [-1,1]){
        this.box(g,m.wood,s*.36,1.26,.385,.69,2.18,.075);this.box(g,m.dark,s*.36,1.31,.437,.54,1.79,.04);
        for(const y of [.59,1.72])this.box(g,m.wood,s*.36,y,.466,.43,y<1?.40:.64,.035);
        for(let i=0;i<6;i++)this.box(g,m.wood,s*.36,1.03+i*.071,.48,.42,.039,.053);
        this.oval(g,m.gold,s*.105,1.05,.51,.055,.07,.037);this.oval(g,m.brass,s*.105,1.05,.556,.035,.034,.034);
      }
      const pos=new T.Vector3(0,1.5,.54),out=new T.Vector3(0,0,2);g.updateWorldMatrix(true,false);g.localToWorld(pos);g.localToWorld(out);
      this.wardrobeViews.set(info.id,{x:pos.x,z:pos.z,yaw:Math.atan2(out.x-pos.x,-(out.z-pos.z))});
      this.addObstacle(x,z,Math.abs(Math.sin(r))>.5?.82:1.59,Math.abs(Math.sin(r))>.5?1.59:.82,2.66);
    }
    windowArt(x,z,r,w=1.6) {
      const g=this.group(x,2.12,z,r),m=this.m;const h=1.68;
      this.box(g,m.dark,0,0,0,w+.22,h+.24,.18);this.planeAt(g,m.glass,0,0,.104,w,h);
      for(const sx of [-1,0,1])this.box(g,m.wood,sx*w*.5,0,.16,.052,h+.06,.07);
      for(const sy of [-1,0,1])this.box(g,m.wood,0,sy*h*.5,.16,w+.08,.052,.07);
      this.box(g,m.gold,0,1.04,.13,w+.5,.043,.055);this.box(g,m.wood,0,-.90,.12,w+.32,.09,.32);
      for(const sx of [-1,1])for(let i=0;i<4;i++){
        const fold=this.oval(g,i%2?m.fabric:m.silk,sx*(w*.50-i*.052),.02,.19+(i%2)*.032,.12,.99,.085);
        fold.rotation.z=sx*(-.095+i*.034);}
    }
    chandelier(x,z) {
      const g=this.group(x,0,z),m=this.m;
      this.rod(g,m.ebony,[0,2.60,0],[0,3.5,0],.019);this.oval(g,m.gold,0,2.63,0,.115,.22,.115);
      for(let i=0;i<5;i++){const a=i*TAU/5,dx=.44*Math.cos(a),dz=.44*Math.sin(a);
        this.rod(g,m.gold,[0,2.6,0],[dx*.75,2.41,dz*.75],.026);this.rod(g,m.gold,[dx*.75,2.41,dz*.75],[dx,2.48,dz],.025);
        this.candle(g,dx,2.47,dz,.54);this.oval(g,m.cream,dx*.74,2.31,dz*.74,.025,.075,.025);}
    }
    table(x,z,w,d,y=.96,r=0) {
      const g=this.group(x,0,z,r),m=this.m;
      this.box(g,m.wood,0,y,0,w,.12,d);this.box(g,m.gold,0,y-.08,0,w-.08,.03,d-.08);
      for(const a of [-1,1])for(const b of [-1,1]){
        this.cyl(g,m.dark,a*(w*.5-.12),y*.48,b*(d*.5-.12),.063,y*.87);
        this.oval(g,m.wood,a*(w*.5-.12),y*.78,b*(d*.5-.12),.096,.13,.096);}
      return g;
    }
    chair(x,z,r) {
      const g=this.group(x,0,z,r),m=this.m;
      this.box(g,m.wood,0,.48,0,.61,.10,.63);this.oval(g,m.fabric,0,.56,0,.31,.078,.31);
      for(let a of [-1,1])for(let b of [-1,1])this.cyl(g,m.dark,a*.239,.23,b*.243,.035,.46);
      this.box(g,m.dark,0,.92,-.28,.58,.71,.08);this.oval(g,m.silk,0,.97,-.222,.23,.28,.04);
      for(const s of [-1,1])this.rod(g,m.wood,[s*.27,.54,-.26],[s*.28,1.41,-.28],.036);
      this.addObstacle(x,z,.56,.56);
    }
    boxOfMusic(g,x,y,z) {
      const m=this.m;this.box(g,m.dark,x,y+.075,z,.64,.15,.44);this.box(g,m.gold,x,y+.138,z,.61,.035,.42);
      this.box(g,m.silk,x,y+.165,z,.54,.035,.35);
      const lid=this.box(g,m.wood,x,y+.32,z-.20,.62,.31,.05);lid.rotation.x=-.25;
      const mirror=this.box(g,m.gold,x,y+.32,z-.16,.51,.24,.02);mirror.rotation.x=-.25;
      this.cyl(g,m.brass,x+.36,y+.08,z,.03,.11);this.rod(g,m.gold,[x+.30,y+.08,z],[x+.38,y+.08,z],.018);
    }
    teacup(g,x,z,s=1) {
      const m=this.m;this.cyl(g,m.cream,x,1.01,z,.13*s,.02*s);this.oval(g,m.ivory,x,1.07,z,.09*s,.071*s,.09*s);
      this.cyl(g,m.dark,x,1.127,z,.063*s,.011);this.ring(g,m.cream,x+.087*s,1.079,z,.046*s,.011*s);
    }
    piano() {
      const g=this.group(7.78,0,1,-Math.PI/2),m=this.m;
      this.box(g,m.ebony,0,.74,0,2.64,1.46,.68);
      this.box(g,m.wood,0,1.19,.36,2.46,.51,.07);this.box(g,m.dark,0,1.47,0,2.76,.12,.84);
      this.box(g,m.ebony,0,.79,.49,2.76,.115,.45);
      for(let i=0;i<29;i++){let x=(i-14)*.084;this.box(g,m.ivory,x,.880,.53,.08,.05,.34);
        if(![2,6].includes(i%7)&&i<28)this.box(g,m.ebony,x+.044,.921,.47,.043,.049,.20);}
      this.box(g,m.gold,0,1.02,.402,2.35,.027,.025);
      for(const sx of [-1,1])this.cyl(g,m.ebony,sx*1.2,.4,.59,.07,.78);
      this.box(g,m.gold,0,.08,.55,.43,.04,.18);this.addObstacle(7.78,1,.96,2.77,1.53);
      const bench=this.table(6.47,-.61,.89,.46,.52,-Math.PI/2);this.box(bench,m.fabric,0,.59,0,.91,.10,.48);this.addObstacle(6.47,-.61,.45,.91);
    }
    crib(x,z,r) {
      const g=this.group(x,0,z,r),m=this.m;
      this.box(g,m.wood,0,.43,0,1.71,.14,.92);this.box(g,m.pink,0,.55,0,1.59,.13,.81);
      for(let a of [-1,1])for(let b of [-1,1]){this.cyl(g,m.wood,a*.81,.62,b*.43,.052,1.12);this.oval(g,m.gold,a*.81,1.23,b*.43,.07,.078,.07);}
      for(let side of [-1,1]){this.box(g,m.wood,0,1.05,side*.43,1.69,.07,.08);
        for(let i=0;i<10;i++)this.cyl(g,m.cream,-.70+i*.155,.75,side*.43,.021,.57);}
      for(let side of [-1,1])this.box(g,m.wood,side*.81,.85,0,.076,.52,.84);
      this.oval(g,m.ivory,-.49,.67,0,.22,.08,.31);
      this.addObstacle(x,z,Math.abs(Math.sin(r))>.5?.91:1.7,Math.abs(Math.sin(r))>.5?1.7:.91);
    }
    exitDoor() {
      const g=this.group(0,0,9.82,Math.PI),m=this.m;
      this.box(g,m.dark,0,1.54,0,2.29,3.08,.14);
      // The right leaf stays bolted to the jamb; the left leaf actually swings on its hinge at midnight.
      const movement=this.group(0,0,9.82,Math.PI,this.scene);this.exitLeaf=this.group(-1.06,0,.045,0,movement);
      for(const sign of [-1,1]){
        const hinged=sign<0,leaf=hinged?this.exitLeaf:g;
        const center=.53,handle=hinged?.982:.08,depth=hinged?-.045:0;
        this.box(leaf,m.wood,center,1.51,.08+depth,1.06,2.93,.07);
        for(const [yy,hh] of [[.74,1.03],[2.10,1.13]]){
          this.box(leaf,m.dark,center,yy,.13+depth,.76,hh,.06);
          this.box(leaf,m.wood,center,yy,.17+depth,.63,hh-.13,.025);}
        this.box(leaf,m.gold,handle,1.29,.148+depth,.078,.31,.035);
        this.oval(leaf,m.brass,handle,1.31,.20+depth,.033,.094,.04);
      }
      this.box(this.exitLeaf,m.dark,.93,1.65,.169,.083,.10,.086);this.bakeGroup(this.exitLeaf);
      this.bolt=this.group(.025,1.65,.228,0,movement);
      this.box(this.bolt,m.brass,0,0,0,.45,.039,.06);
      this.box(this.bolt,m.ebony,.052,.046,.026,.035,.11,.06);this.bakeGroup(this.bolt);
      this.box(g,m.dark,.16,1.65,.214,.083,.10,.086);
      for(const sign of [-1,1])this.box(g,m.wood,sign*1.16,1.54,0,.15,3.11,.30);
      this.box(g,m.wood,0,3.06,0,2.46,.15,.3);
      this.label(g,'宅邸正门','V E S T I B U L E',0,3.005,.20,1.13);
      const [cv,c]=makeCanvas(128,320),sky=c.createLinearGradient(0,0,0,320);
      sky.addColorStop(0,'#95b1c3');sky.addColorStop(.54,'#d5dcda');sky.addColorStop(.78,'#90a4ae');sky.addColorStop(1,'#667c8b');
      c.fillStyle=sky;c.fillRect(0,0,128,320);
      for(let layer=0;layer<2;layer++){const by=206+layer*15;c.fillStyle=layer?'#94a8ae':'#b1c0c2';c.beginPath();c.moveTo(0,by);
        for(let x=0;x<132;x+=4){c.lineTo(x,by-6*Math.sin(x*.083+layer*2)-3*Math.sin(x*.27+layer*.8));}
        c.lineTo(128,254);c.lineTo(0,254);c.fill();}
      for(let i=0;i<14;i++){const x=5+i*11;stroke(c,'#81959e',1.1,[[x,248],[x,214-Math.sin(i)*2]]);}
      stroke(c,'#8a9da3',1.7,[[0,222],[128,222]]);stroke(c,'#81949a',1.1,[[0,235],[128,235]]);
      for(let i=0;i<8;i++){const y=255+i*8;c.fillStyle=i%2?'#8095a0':'#6d838f';c.fillRect(0,y,128,2+i*.2);}
      this.outside=this.planeAt(movement,new T.MeshBasicMaterial({map:texture(cv),fog:false}),-.16,1.48,.074,.78,2.88);
      this.outside.visible=false;
    }
    buildInterior() {
      const m=this.m;this.exitDoor();covers.forEach(c=>this.wardrobe(c));
      for(const [x,z,r,v,w] of [[-2.35,7.23,Math.PI/2,3,1.04],[-2.35,-1.30,Math.PI/2,1,.84],[2.35,-3.84,-Math.PI/2,2,.83],[2.35,3.96,-Math.PI/2,1,.59],[-2.35,-7.41,Math.PI/2,2,.69],[2.35,8.42,-Math.PI/2,0,.68],[-5.6,.36,0,1,.96],[6,.0+4.69,Math.PI,2,.92],[0,-15.69,0,0,1.26]])this.framed(x,z,r,v,w);
      for(const [x,z,r] of [[-2.29,5.77,Math.PI/2],[-2.29,.46,Math.PI/2],[2.28,-2.18,-Math.PI/2],[2.28,-6.07,-Math.PI/2],[-8.90,2.30,Math.PI/2],[8.91,2.88,-Math.PI/2],[-1.48,-15.72,0],[1.48,-15.72,0]])this.sconce(x,z,r);
      this.chandelier(0,3.25);this.chandelier(0,-4.15);this.chandelier(-5.58,3.93);
      this.windowArt(-8.88,5.94,Math.PI/2,1.26);this.windowArt(7.51,-2.68,0,1.28);this.windowArt(-4.40,-12.32,Math.PI/2,1.68);
      const t=this.table(-7.55,4,1.73,1.42,.94);
      this.oval(t,m.pink,0,.987,0,.86,.026,.69);this.boxOfMusic(t,0,1.015,0);this.teacup(t,-.53,.29);this.teacup(t,.45,-.41,.89);
      this.candle(t,-.62,.99,-.41,.70);this.chair(-7.54,2.65,0);this.chair(-7.83,5.43,2.78);this.addObstacle(-7.55,4,1.75,1.43);
      this.piano();this.crib(-2.9,-13.68,Math.PI/2);
      const n=this.table(0,-14.47,1.57,1,.96);this.boxOfMusic(n,0,1.02,0);this.candle(n,-.57,1.02,-.28,.78);this.addObstacle(0,-14.47,1.57,1);
      const stand=this.group(-2.86,0,-13.69);this.rod(stand,m.gold,[0,3.48,0],[0,2.51,0],.012);
      this.ring(stand,m.brass,0,2.52,0,.54,.017,Math.PI/2);
      for(let i=0;i<5;i++){const a=i*TAU/5,xx=.48*Math.cos(a),zz=.48*Math.sin(a),yy=2.05+(i%2)*.17;
        this.rod(stand,m.chalk,[xx,2.5,zz],[xx,yy,zz],.006);
        this.oval(stand,i%2?m.gold:m.pink,xx,yy-.07,zz,.073,.085,.035);}
      this.label(this.fixed,'正门','S O R T I E',-2.26,1.61,6.46,.80,Math.PI/2);
      const deco=this.group(1.79,0,-4.58);
      for(let i=0;i<4;i++)this.box(deco,i%2?m.wood:m.dark,0,.13+i*.126,0,.50-i*.023,.12,.41);
      this.cyl(deco,m.fabric,0,.70,0,.13,.28);for(let i=0;i<5;i++)this.rod(deco,m.green,[0,.82,0],[(i-2)*.075,1.22+(i%2)*.13,Math.sin(i)*.12],.012);
    }
    buildEvidence() {
      const m=this.m;
      const clock=this.group(2.28,1.98,-7.28,-Math.PI/2);
      this.box(clock,m.dark,0,-.13,.03,.69,1.40,.22);this.box(clock,m.wood,0,-.14,.14,.55,1.20,.045);
      this.oval(clock,m.gold,0,.17,.17,.355,.355,.035);this.oval(clock,m.cream,0,.17,.20,.318,.318,.022);
      for(let i=0;i<12;i++){const a=i*TAU/12;const tick=this.box(clock,m.dark,Math.sin(a)*.267,.17+Math.cos(a)*.267,.227,.016,.059,.012);tick.rotation.z=-a;}
      const hands=this.group(2.036,2.15,-7.28,-Math.PI/2,this.scene);
      this.hourHand=this.group(0,0,0,0,hands);this.minuteHand=this.group(0,0,0,0,hands);
      this.rod(this.hourHand,m.ebony,[0,0,0],[0,.174,0],.012);this.rod(this.minuteHand,m.ebony,[0,0,0],[0,.231,0],.008);
      this.box(clock,m.ebony,0,-.389,.171,.25,.34,.022);this.rod(clock,m.gold,[0,-.21,.215],[.05,-.45,.215],.012);this.oval(clock,m.brass,.054,-.45,.213,.069,.077,.025);
      this.box(clock,m.wood,0,.68,.03,.82,.11,.31);this.box(clock,m.gold,0,.735,.03,.66,.035,.24);
      const tray=this.table(-7.95,6.49,1.18,.72,.89);
      this.box(tray,m.gold,0,.97,0,.98,.02,.52);
      this.teacup(tray,-.21,-.02,1.35);this.teacup(tray,.23,.10,.99);
      this.oval(tray,m.ivory,.28,1.12,-.15,.138,.123,.13);
      this.cyl(tray,m.gold,.28,1.234,-.15,.077,.023);this.rod(tray,m.ivory,[.19,1.12,-.15],[.08,1.21,-.15],.027);
      this.ring(tray,m.cream,.405,1.141,-.15,.072,.018);this.addObstacle(-7.95,6.49,1.18,.72);
      const desk=this.table(-5.35,.91,1.62,.84,.87);
      this.openBook(desk,-.05,1.0,0,false);this.candle(desk,-.62,.94,-.16,.68);this.addObstacle(-5.35,.91,1.62,.84);
      const stand=this.group(7.57,0,-1.92,-.20);
      this.cyl(stand,m.gold,0,.67,0,.025,1.29);
      for(let i=0;i<3;i++){const a=i*TAU/3;this.rod(stand,m.gold,[0,.20,0],[Math.cos(a)*.27,.05,Math.sin(a)*.27],.023);}
      const rack=this.group(0,1.37,0,0,stand);rack.rotation.x=1.01;
      this.box(rack,m.dark,0,0,0,.87,.057,.55);this.openBook(rack,0,.048,0,true);this.addObstacle(7.57,-1.92,.49,.42);
      const toy=this.group(5.25,0,4.09,Math.PI);
      this.box(toy,m.fabric,0,.53,0,1.3,.94,.58);this.box(toy,m.silk,0,1.06,-.06,1.38,.13,.64);
      this.box(toy,m.dark,0,.72,.34,1.40,.075,.39);
      for(let i=0;i<14;i++){this.box(toy,m.ivory,(i-6.5)*.086,.77,.35,.082,.045,.30);
        if(![2,6].includes(i%7)&&i<13)this.box(toy,m.ebony,(i-6)*.086,.80,.30,.047,.045,.175);}
      this.label(toy,'玩具琴','',0,.94,.312,.46);this.addObstacle(5.25,4.09,1.38,.83);
      const mirror=this.table(2.67,-15.25,1.57,.63,.85);
      this.oval(mirror,m.wood,0,1.63,-.14,.516,.68,.082);this.oval(mirror,m.gold,0,1.63,-.045,.47,.626,.031);
      this.oval(mirror,m.dusk,0,1.63,-.014,.432,.587,.023);
      this.rod(mirror,m.chalk,[-.16,1.98,.012],[-.059,1.71,.013],.007);this.rod(mirror,m.chalk,[-.059,1.71,.013],[.13,1.54,.014],.007);
      this.rod(mirror,m.chalk,[-.059,1.71,.013],[-.17,1.56,.014],.006);
      for(const side of [-1,1]){this.rod(mirror,m.gold,[side*.45,.91,-.13],[side*.45,1.60,-.12],.027);}
      this.candle(mirror,-.64,.91,.13,.63);this.addObstacle(2.67,-15.25,1.56,.63,2.25);
    }
    buildFuse() {
      const m=this.m,box=this.group(2.27,1.41,-6.78,-Math.PI/2);
      this.box(box,m.ebony,0,0,0,.43,.54,.20);this.box(box,m.green,0,0,.114,.386,.488,.044);
      this.box(box,m.ebony,.055,-.027,.143,.11,.206,.03);
      for(let sx of [-1,1])for(let sy of [-1,1])this.oval(box,m.brass,sx*.153,sy*.203,.143,.013,.013,.008);
      this.box(box,m.gold,-.15,.043,.145,.023,.15,.021);this.box(box,m.gold,-.15,-.14,.145,.023,.086,.021);
      const lever=this.group(2.111,1.387,-6.721,-Math.PI/2,this.scene);this.lever=lever;
      this.rod(lever,m.gold,[0,0,0],[0,.095,.071],.013);this.box(lever,m.fabric,0,.095,.083,.082,.035,.032);
      const [cv,c]=makeCanvas(80,80);c.strokeStyle='#f5ffe3';c.lineWidth=6;c.lineJoin='round';
      c.shadowColor='#a8e8c2';c.shadowBlur=5;stroke(c,'#485e4c',10,[[39,10],[70,62],[10,62],[39,10]]);stroke(c,'#eff9d4',5,[[39,10],[70,62],[10,62],[39,10]]);stroke(c,'#65794e',5,[[42,29],[34,42],[44,40],[37,52]]);
      const ink=new T.MeshBasicMaterial({map:texture(cv),transparent:true,depthWrite:false,color:'#e7ffe0',polygonOffset:true,polygonOffsetFactor:-3});
      this.powerPaint={};for(const [stage,mark] of Object.entries(powerMarks)){const sheet=stage==='1';
        const p=this.planeAt(this.scene,ink,mark.x,mark.y,mark.z,sheet?.116:.104,sheet?.116:.104,sheet?-.20:-Math.PI/2);
        if(sheet)p.rotation.x=-.49;p.visible=false;this.powerPaint[stage]=p;}
    }
    updatePower(world,view) {
      const stage=Number(world.powerStage)||0,out=stage===1||stage===2,mark=powerMarks[stage];
      const lookX=Math.cos(view.pitch)*Math.sin(view.yaw),lookY=Math.sin(view.pitch),lookZ=-Math.cos(view.pitch)*Math.cos(view.yaw);
      let lit=false;
      if(mark&&world.flashlight!==false&&!world.hidden){const dx=mark.x-view.x,dy=mark.y-this.camera.position.y,dz=mark.z-view.z;
        const d=Math.hypot(dx,dy,dz),dot=(dx*lookX+dy*lookY+dz*lookZ)/Math.max(.01,d);
        lit=d<2.65&&dot>Math.cos(.39)&&this.roomAt(view.x,view.z)===this.roomAt(mark.x,mark.z);}
      for(const [key,p] of Object.entries(this.powerPaint))p.visible=lit&&Number(key)===stage;
      this.lever.rotation.x=out?-1.30:0;
      if(this.powerOut!==out){this.powerOut=out;this.m.glass.color.set(out?'#687384':'#a4adbf');
        for(const material of Object.values(this.paint))if(material.isMeshBasicMaterial)material.color.set(out?'#403442':'#b3a0a1');}
      return lit;
    }
    makeTorch() {
      const root=this.group(0,0,0,0,this.camera),body=this.group(0,0,0,0,root),m=this.m;this.torchProp=root;
      body.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(-.30,.36,-.89).normalize());
      const [cv,c]=makeCanvas(128,128),band=c.createLinearGradient(0,0,128,0);
      for(const [offset,color] of [[0,'#424047'],[.20,'#302f34'],[.39,'#79736a'],[.47,'#ada193'],[.55,'#605a56'],[.75,'#36353b'],[1,'#424047']])band.addColorStop(offset,color);
      c.fillStyle=band;c.fillRect(0,0,128,128);
      for(let i=0;i<44;i++){const x=rand()*128,y=rand()*128;stroke(c,'rgba(206,191,168,.26)',.6,[[x,y],[x+rand()*4,y+rand()*10]]);}grain(c,12,4);
      const map=texture(cv),metal=new T.MeshBasicMaterial({map,color:'#ac9f97',fog:false});
      const black=new T.MeshBasicMaterial({map,color:'#514951',fog:false});
      const brass=new T.MeshBasicMaterial({map,color:'#b9a181',fog:false});this.handMaterials=[metal,black,brass];
      this.cyl(body,metal,0,.042,0,.041,.213);this.cyl(body,black,0,-.032,0,.045,.096);
      for(let i=0;i<6;i++)this.cyl(body,black,0,-.067+i*.019,0,.046,.008);
      this.cyl(body,metal,0,.150,0,.049,.038);
      this.mesh(body,new T.CylinderGeometry(.065,.049,.045,22),metal,0,.187,0);
      this.cyl(body,black,0,.222,0,.065,.037);this.cyl(body,brass,0,.244,0,.067,.009);
      this.cyl(body,metal,0,.250,0,.061,.006);this.box(body,black,0,.087,.042,.022,.039,.009);
      this.box(body,brass,0,.097,.046,.016,.014,.005);this.ring(body,black,.019,-.105,.005,.027,.003,0,.20).scale.y=1.7;
      this.bakeGroup(body);
    }
    updateTorch(view,world,moving) {
      const f=this.torchProp;f.visible=!world.hidden&&world.phase!=='scare';
      const size=this.camera.aspect<1?.48:.71,walk=moving?Math.sin(this.bob)*.007:0;
      const edge=Math.min(.31,.183*this.camera.aspect);
      f.position.set(edge+walk,-.22+walk*.36,-.31);f.scale.setScalar(size);
      const lampOn=world.flashlight!==false,ink=this.powerOut?(lampOn?.82:.18):(lampOn?.95:.61);
      this.handMaterials[0].color.setRGB(.74*ink,.69*ink,.67*ink);
      this.handMaterials[1].color.setRGB(.22*ink,.20*ink,.24*ink);
      this.handMaterials[2].color.setRGB(.84*ink,.61*ink,.37*ink);
      f.rotation.z=.035*Math.sin(this.t*1.4);this.ill.bounce.intensity=this.slitHead.visible?.54:world.flashlight===false||world.hidden?0:.25;
    }
    buildLightEffects() {
      this.flames=new T.InstancedMesh(this.ball,this.m.flame,this.flamePoints.length);
      const holder=new T.Object3D();
      this.flamePoints.forEach((f,i)=>{holder.position.set(f.x,f.y,f.z);holder.scale.set(.032*f.s,.088*f.s,.030*f.s);
        holder.rotation.z=.12;holder.updateMatrix();this.flames.setMatrixAt(i,holder.matrix);this.flames.setColorAt(i,new T.Color(1,1,1));});
      this.scene.add(this.flames);this.emberColor=new T.Color();
      const [cv,c]=makeCanvas(256,192);const g=c.createLinearGradient(0,192,0,0);
      g.addColorStop(0,'rgba(181,221,241,.86)');g.addColorStop(.45,'rgba(143,192,220,.38)');g.addColorStop(1,'rgba(122,155,196,0)');
      c.filter='blur(7px)';c.fillStyle=g;c.beginPath();c.moveTo(87,200);c.lineTo(169,200);c.lineTo(238,2);c.lineTo(18,2);c.fill();
      this.dawnFloor=this.planeAt(this.scene,new T.MeshBasicMaterial({map:texture(cv),transparent:true,depthWrite:false,blending:T.AdditiveBlending}),0,.027,7.87,2.90,3.66);
      this.dawnFloor.rotation.x=-Math.PI/2;this.dawnFloor.visible=false;
      this.doorGap=this.box(this.scene,new T.MeshBasicMaterial({color:'#c6e6f4',transparent:true,depthWrite:false,blending:T.AdditiveBlending}),0,1.45,9.608,.025,2.83,.014);
      this.doorGap.visible=false;this.dawnColor=new T.Color(0xb0d7ed);this.originalLampColor=this.ill.house[0].color.clone();
    }
    updateLightEffects(dt,world) {
      const t=this.t,warn=world.phase==='chase'||world.phase==='scare'||(world.threat||0)>=.148;
      if(warn&&!this.waveActive){this.waveOrigin={x:this.x,z:this.z};this.waveStart=t;}
      this.waveActive=warn;
      const lighting=(point)=>{
        if(!warn)return 1;
        // The far end goes dark first, with one continuous wave advancing on the listener.
        const distance=distXZ(point,this.waveOrigin),delay=3.9*(1-clamp(distance/16,0,1));
        const u=clamp((t-this.waveStart-delay)/.95,0,1);
        return 1-.86*u*u*(3-2*u);
      };
      this.flamePoints.forEach((f,i)=>{
        const emergency=world.powerStage===1||world.powerStage===2;const want=lighting(f)*(emergency?(f.y>2.65?.012:.065):1);f.intensity+=clamp(dt*3.2,0,1)*(want-f.intensity);f.glow.darkness=f.intensity;
        const a=f.intensity;this.emberColor.setRGB(.15+.85*a,.024+.976*a,.012+.988*a);this.flames.setColorAt(i,this.emberColor);
      });this.flames.instanceColor.needsUpdate=true;
      const late=clamp(((world.elapsed||0)-1035)/165,0,1),dawn=late*((world.ritual||0)>=3 ? 1 : .40);
      const unlocked=world.elapsed>=1200&&(world.ritual||0)>=3&&(!world.keys||world.keys.length===3);
      this.exitOpening=clamp(this.exitOpening+(unlocked?dt*.83:-dt*3),0,1);
      const opened=this.exitOpening,swung=clamp((opened-.24)/.76,0,1);
      this.bolt.position.x=.025+Math.min(1,opened/.24)*.31;
      this.exitLeaf.rotation.y=-.94*swung*swung*(3-2*swung);this.outside.visible=swung>.005;
      this.dawnFloor.visible=dawn>.003;this.doorGap.visible=dawn>.003&&swung<.95;
      this.dawnFloor.scale.x=2.9+swung*.72;this.dawnFloor.material.opacity=dawn*(.75+swung*.22);
      this.doorGap.material.opacity=dawn*.88*(1-swung);
      this.ill.house.forEach((l,i)=>{const want=lighting(l.position),smooth=l.userData.wave??1;
        l.userData.wave=smooth+clamp(dt*3.2,0,1)*(want-smooth);
        const energy=world.powerStage===1||world.powerStage===2?.012:1;
        l.intensity=energy*l.userData.base*l.userData.wave*(.96+.026*Math.sin(t*2.87+i*4)+.02*Math.sin(t*7.81+i));});
      const lamp=this.ill.house[0];lamp.color.copy(this.originalLampColor).lerp(this.dawnColor,dawn);lamp.position.z=4.1+dawn*3.9;
      lamp.intensity+=3.5*dawn;
    }
    buildMemories() {
      const art=this.paint.portrait3.map;
      this.portraitActs=[art,...[2,3,4].map(act=>changedPortrait(art.image,act))];
      const [cv,c]=makeCanvas(200,240);c.globalAlpha=.74;rabbitEcho(c,96,145,1.7);c.globalAlpha=.57;rabbitEcho(c,146,168,.91);
      this.reflection=this.planeAt(this.scene,new T.MeshBasicMaterial({map:texture(cv),color:'#a6adc5',transparent:true,opacity:.24,depthWrite:false}),
        2.67,1.63,-15.222,.73,1.02);this.reflection.visible=false;
      const [gl,cg]=makeCanvas(64,64);const wash=cg.createRadialGradient(32,32,0,32,32,31);
      wash.addColorStop(0,'white');wash.addColorStop(.15,'rgba(255,244,208,.75)');wash.addColorStop(1,'rgba(255,221,180,0)');cg.fillStyle=wash;cg.fillRect(0,0,64,64);
      for(let i=0;i<4;i++){cg.save();cg.translate(32,32);cg.rotate(i*Math.PI/2);cg.fillStyle='rgba(255,244,230,.75)';
        cg.beginPath();cg.moveTo(-1.6,0);cg.lineTo(0,-24);cg.lineTo(1.6,0);cg.fill();cg.restore();}
      this.glint=new T.Sprite(new T.SpriteMaterial({map:texture(gl),transparent:true,opacity:.5,depthWrite:false,blending:T.AdditiveBlending}));
      this.scene.add(this.glint);this.glint.visible=false;this.glint.scale.set(.17,.17,1);
    }
    updateMemories(world,act,t) {
      const clockTime=world.elapsed||0;
      this.hourHand.rotation.z=-TAU*(11+40/60+clockTime/3600)/12;
      this.minuteHand.rotation.z=-TAU*(40+Math.floor(clockTime/6)/10)/60;
      this.reflection.visible=act>=3&&world.flashlight!==false;
      if(this.reflection.visible)this.reflection.material.opacity=.15+.06*Math.sin(t*1.2);
      const clue=evidence.find(o=>o.id===world.investigation?.id),near=clue&&distXZ({x:this.x,z:this.z},clue)<4.0;
      this.glint.visible=!!(near&&!world.hidden&&world.flashlight!==false);
      if(this.glint.visible){const dx=this.x-clue.x,dz=this.z-clue.z,d=Math.max(.01,Math.hypot(dx,dz));
        this.glint.position.set(clue.x+.30*dx/d,clue.y+.13,clue.z+.30*dz/d);
        this.glint.material.opacity=.16+.55*Math.pow(.5+.5*Math.sin(t*2.10),4);}
    }
    openBook(g,x,y,z,musical) {
      const m=this.m;this.box(g,m.fabric,x,y-.020,z,.78,.055,.50);
      for(const side of [-1,1]){const page=this.box(g,m.cream,x+side*.179,y+.023,z,.351,.039,.47);page.rotation.z=-side*.10;
        for(let j=0;j<6;j++)this.box(g,m.wood,x+side*.18,y+.050,z-.157+j*.059,.265-(j%2)*.058,.004,.009);
        if(musical)for(let j=0;j<8;j++){this.oval(g,m.dark,x+side*.18-.092+(j%4)*.055,y+.056,z-.099+Math.floor(j/4)*.14+(j%2)*.011,.012,.004,.009);}}
    }
    bakeGroup(group,keep=[]) {
      // Coalesce geometry under each separately animated pivot, in that pivot's local space.
      group.updateWorldMatrix(true,true);
      const inverse=group.matrixWorld.clone().invert(),children=group.children.filter(child=>!keep.includes(child));
      const batch=new Map(),toDrop=new Set();
      for(const child of children)child.traverse(o=>{
        if(!o.isMesh)return;const geo=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
        geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,o.matrixWorld));
        if(!batch.has(o.material))batch.set(o.material,{pos:[],norm:[],uv:[],count:0});
        const b=batch.get(o.material);b.pos.push(geo.attributes.position.array);b.norm.push(geo.attributes.normal.array);b.uv.push(geo.attributes.uv.array);
        b.count+=geo.attributes.position.count;toDrop.add(o.geometry);
      });
      group.remove(...children);
      batch.forEach((b,mat)=>{
        const merge=(list,n)=>{const out=new Float32Array(b.count*n);let offset=0;for(const array of list){out.set(array,offset);offset+=array.length;}return new T.BufferAttribute(out,n);};
        const g=new T.BufferGeometry();g.setAttribute('position',merge(b.pos,3));g.setAttribute('normal',merge(b.norm,3));g.setAttribute('uv',merge(b.uv,2));g.computeBoundingSphere();
        group.add(new T.Mesh(g,mat));
      });
      for(const geo of toDrop)if(![this.cube,this.ball,this.round,this.plane].includes(geo))geo.dispose();
    }
    makeItems() {
      keys.forEach((item,i)=>{
        const y=item.id==='moon'?1.75:item.y+.19;
        const g=this.group(item.x,y,item.z,0,this.scene),inner=this.group(0,0,0,0,g),m=this.m;
        const loop=(x,yy,rad)=>this.ring(inner,m.key,x,yy,0,rad,.021);
        if(i===0){loop(-.083,.066,.085);loop(.083,.066,.085);loop(0,.12,.064);}
        if(i===1){loop(-.052,.086,.10);loop(.075,.08,.067);}
        if(i===2){for(let k=0;k<5;k++){let a=k*TAU/5+Math.PI/2,b=a+Math.PI/5,c=a+TAU/5;
          this.rod(inner,m.key,[.152*Math.cos(a),.10+.152*Math.sin(a),0],[.069*Math.cos(b),.10+.069*Math.sin(b),0],.017);
          this.rod(inner,m.key,[.069*Math.cos(b),.10+.069*Math.sin(b),0],[.152*Math.cos(c),.10+.152*Math.sin(c),0],.017);}}
        this.rod(inner,m.key,[0,-.24,0],[0,.07,0],.029);this.box(inner,m.key,.038,-.18,0,.10,.035,.045);
        this.box(inner,m.key,.038,-.225,0,.10,.026,.045);this.oval(inner,m.gem,0,.045,.021,.028,.034,.022);
        g.scale.setScalar(1.23);this.glow(g,0,.04,-.025,.52,'#ffdfa6',.48);this.items.set(item.id,{g,inner,y});
      });
      const [cv,c]=makeCanvas(384,256);c.fillStyle='rgba(18,12,19,.97)';c.fillRect(0,0,384,256);
      for(let i=0;i<390;i++){const x=rand()*384,y=rand()*256;c.strokeStyle='rgba(110,74,67,'+(rand()*.18)+')';c.beginPath();c.moveTo(x,y);c.lineTo(x+rand()*2-1,y+rand()*96);c.stroke();}
      c.clearRect(166,0,39,256);
      const fade=c.createLinearGradient(163,0,210,0);fade.addColorStop(0,'rgba(18,11,14,.95)');fade.addColorStop(.21,'rgba(18,11,14,.10)');fade.addColorStop(.7,'rgba(18,11,14,.03)');fade.addColorStop(1,'rgba(18,11,14,.95)');
      c.fillStyle=fade;c.fillRect(163,0,47,256);
      this.shutter=this.planeAt(this.camera,new T.MeshBasicMaterial({map:texture(cv),transparent:true,depthTest:false,depthWrite:false,fog:false}),0,0,-.075,1,1);
      this.shutter.renderOrder=12;this.shutter.visible=false;
    }
    makeHunter() {
      const m=this.m,g=this.group(0,0,-8.3,0,this.scene);this.hunter=g;
      this.shadow=this.oval(g,new T.MeshBasicMaterial({color:'#251d26',transparent:true,opacity:.54}),0,.012,0,.37,.012,.27);
      const coat=new T.MeshStandardMaterial({color:'#ab6477',roughness:1,emissive:'#341626',emissiveIntensity:.19});
      coat.map=this.weave;coat.bumpMap=this.weave;coat.bumpScale=.008;
      const worn=new T.MeshStandardMaterial({color:'#ddb7ba',roughness:1});
      const face=new T.MeshStandardMaterial({color:'#ead9be',roughness:.92,emissive:'#59453d',emissiveIntensity:.13});
      this.toyGroup=this.group(0,0,0,0,g);const b=this.toyGroup;
      face.map=this.weave;face.bumpMap=this.weave;face.bumpScale=.0045;
      this.oval(b,coat,0,.67,0,.37,.41,.26);
      const skirt=this.mesh(b,new T.CylinderGeometry(.275,.43,.48,32,1),m.fabric,0,.48,0);skirt.scale.z=.72;
      this.ring(b,m.silk,0,.244,0,.425,.025,Math.PI/2).scale.y=.73;
      this.oval(b,m.cream,0,.67,.20,.22,.24,.044);
      this.limbs=[];
      for(const side of [-1,1]){
        const ankle=this.group(side*.21,.15,.04,0,b);
        this.oval(ankle,face,0,-.02,0,.17,.14,.22);
        const shoulder=this.group(side*.31,.82,.022,0,b);
        const sleeve=this.oval(shoulder,coat,side*.06,-.14,0,.12,.23,.13);
        sleeve.rotation.z=side*.38;
        this.oval(shoulder,face,side*.117,-.29,.04,.108,.105,.123);
        this.limbs.push({side,ankle,shoulder});
      }
      this.head=this.group(0,1.18,0,0,b);
      const h=this.head;this.oval(h,coat,0,.044,0,.595,.472,.37);
      const ear=this.oval(h,coat,.276,.61,-.065,.164,.498,.128);ear.rotation.z=-.18;
      const earL=this.oval(h,coat,-.30,.54,-.04,.165,.391,.137);earL.rotation.z=.37;
      const folded=this.oval(h,coat,-.48,.76,.038,.132,.218,.128);folded.rotation.z=.95;
      const inside=this.oval(h,worn,.289,.642,.025,.067,.276,.031);inside.rotation.z=-.18;
      const leftInner=this.oval(h,worn,-.311,.562,.044,.060,.187,.028);leftInner.rotation.z=.37;
      this.oval(h,face,0,-.024,.246,.458,.314,.177);
      for(const s of [-1,1]){this.oval(h,m.eye,s*.20,-.003,.408,.045,.066,.027);
        this.oval(h,m.cream,s*.20-.012,.02,.434,.010,.011,.005);}
      this.oval(h,m.nose,0,-.09,.427,.054,.031,.022);
      for(const s of [-1,1])this.rod(h,m.seam,[0,-.165,.391],[s*.044,-.153,.388],.006);
      const flower=this.group(-.388,.329,.214,.3,h);
      for(let i=0;i<5;i++){const a=i*TAU/5;const p=this.oval(flower,face,Math.cos(a)*.087,Math.sin(a)*.087,.015,.080,.068,.035);p.rotation.z=a;}
      this.oval(flower,m.nose,0,0,.043,.052,.046,.028);
      // Embroidery, displaced collar and a loose thread make the close-up visibly handmade.
      for(let i=0;i<8;i++){const a=.30+i*.12;this.rod(h,m.seam,[.474*Math.cos(a),.07+.379*Math.sin(a),.22],[.501*Math.cos(a+.055),.07+.395*Math.sin(a+.055),.215],.008);}
      for(let i=0;i<9;i++){const a=Math.PI*(i/8);this.oval(b,face,Math.cos(a)*.264,.91,.14+Math.sin(a)*.16,.068,.068,.055);}
      for(const s of [-1,1]){const ribbon=this.oval(b,m.silk,s*.087,.815,.264,.09,.052,.038);ribbon.rotation.z=s*.23;}
      this.oval(b,m.gold,0,.815,.286,.046,.04,.028);this.rod(h,m.seam,[.23,-.074,.406],[.251,-.18,.387],.005);
      this.nightFace=this.group(0,0,0,0,h);
      const voidCloth=new T.MeshStandardMaterial({color:'#20121b',roughness:.92,map:this.weave});
      const mouth=this.oval(this.nightFace,voidCloth,.009,-.178,.38,.123,.065,.028);mouth.rotation.z=.055;
      for(let i=0;i<7;i++){const u=(i-3)/3,yy=-.177+.012*u;
        this.rod(this.nightFace,m.dark,[u*.109,yy+.040*(1-u*u),.404],[u*.096+.007,yy-.038*(1-u*u),.406],.0048);}
      for(let i=0;i<5;i++){const yy=-.034-i*.022;this.oval(this.nightFace,voidCloth,.205+i*.002,yy,.414-i*.004,.009-i*.0008,.024,.007);}
      this.bakeGroup(this.nightFace);this.bakeGroup(h,[this.nightFace]);
      this.bakeGroup(b,[h,...this.limbs.flatMap(limb=>[limb.ankle,limb.shoulder])]);
      this.slitHead=h.clone(true);this.slitHead.visible=false;this.scene.add(this.slitHead);
      const shine=new T.MeshBasicMaterial({color:'#beaa9f'});this.oval(this.slitHead,shine,-.211,.016,.436,.013,.015,.007);
      this.nightFace.visible=false;this.hunter.visible=false;
    }
    updateSlit(dt,world,view) {
      let fired=false;const waiting=world.hidden&&world.phase==='chase'&&Number(world.chapter)>=2;
      this.peekWait=waiting?this.peekWait+dt:0;
      if(waiting&&!world.slitSeen&&!this.peekSeen&&this.peekWait>=1.52){
        this.peekSeen=true;this.peekLeft=.61;fired=true;window.MelodyAudio?.cue('knock',.03);}
      if(!world.hidden||world.phase==='scare')this.peekLeft=0;
      this.slitHead.visible=this.peekLeft>0;
      if(this.slitHead.visible){const q=.61-this.peekLeft,fwd=.58+.52*Math.exp(-q*36)+Math.max(0,q-.43)*3.8;
        const side=.18+.012*Math.sin(q*13),c=Math.cos(view.yaw),ss=Math.sin(view.yaw);
        this.slitHead.position.set(view.x+ss*fwd+c*side,1.52+.026*Math.sin(q*9),view.z-c*fwd+ss*side);
        this.slitHead.rotation.set(-.025,-view.yaw,-.073,'YXZ');this.peekLeft=Math.max(0,this.peekLeft-dt);}
      return fired;
    }
    makeDust() {
      const pos=new Float32Array(210*3);for(let i=0;i<pos.length;i+=3){pos[i]=(rand()-.5)*16;pos[i+1]=.20+rand()*3;pos[i+2]=-16+rand()*26;}
      const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));
      this.dust=new T.Points(g,new T.PointsMaterial({color:'#d8c4a6',size:.018,transparent:true,opacity:.37,depthWrite:false}));this.scene.add(this.dust);
    }
    meterResolution(now,playing) {
      let m=this.frameMeter;
      if(!playing||document.hidden||!m||now-m.last>850){
        this.frameMeter={last:now,ready:now+1800,span:0,frames:0,slow:0,fast:0,slowRuns:0,fastRuns:0};
        return;
      }
      const gap=now-m.last;m.last=now;
      if(now<m.ready||gap<4)return;
      m.span+=gap;m.frames++;if(gap>44)m.slow++;if(gap<24)m.fast++;
      if(m.span<1900)return;
      // Require two sustained slow windows. A single shader compile, pause or background tab cannot soften the image.
      m.slowRuns=m.frames>=7&&m.slow/m.frames>.72?m.slowRuns+1:0;
      m.fastRuns=m.frames>=55&&m.fast/m.frames>.88?m.fastRuns+1:0;
      m.span=m.frames=m.slow=m.fast=0;
      const ratio=this.renderer.getPixelRatio(),floor=Math.min(.84,this.maxPixelRatio);
      let next=ratio;
      if(m.slowRuns>=2)next=Math.max(floor,Math.round(ratio*.85*100)/100);
      else if(m.fastRuns>=8)next=Math.min(this.maxPixelRatio,Math.round((ratio+.11)*100)/100);
      if(next!==ratio){this.renderer.setPixelRatio(next);m.slowRuns=m.fastRuns=0;}
    }
    resize() {
      const w=this.canvas.clientWidth||window.innerWidth||960,h=this.canvas.clientHeight||window.innerHeight||540;
      if(w===this.width&&h===this.height)return;
      this.width=w;this.height=h;this.renderer.setSize(w,h,false);this.frameMeter=null;
      this.camera.aspect=w/h;this.camera.fov=w/h<.86?79:69;this.camera.updateProjectionMatrix();
      const shutterH=.157*Math.tan(this.camera.fov*Math.PI/360);
      this.shutter.scale.set(shutterH*this.camera.aspect,shutterH,1);
    }
    reset() {
      this.strideAngle=0;this.gaitBlend=0;this.hunterFootfall=false;
      this.x=0;this.z=7.8;this.yaw=0;this.pitch=-.018;this.bob=0;this.t=0;this.lastHidden=false;this.lastCab=null;this.peekSeen=false;this.peekWait=0;this.peekLeft=0;this.slitHead.visible=false;this.waveActive=false;this.flamePoints.forEach(f=>{f.intensity=1;f.glow.darkness=1;});this.ill.house.forEach(l=>l.userData.wave=1);
      this.hunter.position.set(.62,0,-8.15);this.hunter.visible=false;this.hunterOn=false;this.shutter.visible=false;this.scareClock=0;this.exitOpening=0;this.exitLeaf.rotation.y=0;this.outside.visible=false;this.frameMeter=null;
      this.items.forEach(v=>v.g.visible=true);
    }
    fits(x,z,r=.225) {
      for(const [dx,dz] of circleSamples){
        const xx=x+dx*r,zz=z+dz*r;
        if(!areas.some(a=>xx>=a.x0&&xx<=a.x1&&zz>=a.z0&&zz<=a.z1))return false;
      }
      for(const o of openings){
        const across=o.axis==='x'?x:z,along=o.axis==='x'?z:x;
        if(Math.abs(across-o.at)<r+.07&&(along<o.lo+r||along>o.hi-r)){
          // Along shared planes outside their physical extents is free inside the nursery.
          if(o.axis==='z' || z>=-9) return false;
        }
      }
      return !this.hitboxes.some(b=>Math.abs(x-b.x)<b.w+r&&Math.abs(z-b.z)<b.d+r);
    }
    roomAt(x,z) {
      return areas.find(a=>x>=a.x0&&x<=a.x1&&z>=a.z0&&z<=a.z1)||areas[0];
    }
    findTarget(world) {
      let best=null,bestScore=-Infinity;const loc={x:this.x,z:this.z};
      for(const candidate of [exit,...covers,...keys,...evidence]){
        const mark=powerMarks[Number(world.powerStage)];
        const o=candidate.id===mark?.id?{...candidate,...mark}:candidate.kind==='key'&&(world.keys||[]).includes(candidate.id)?{...candidate,kind:'station',label:stationNames[candidate.id]}:candidate;
        const dx=o.x-this.x,dz=o.z-this.z,dist=Math.max(.01,distXZ(loc,o));
        if(dist>(o.kind==='key'?2.60:2.35))continue;
        const dot=(dx*Math.sin(this.yaw)-dz*Math.cos(this.yaw))/dist;
        const cone=dist<.82?.48:o.kind==='hide'?.77:o.kind==='key'||o.kind==='station'?.66:.74;
        if(dot<cone)continue;
        const room=this.roomAt(this.x,this.z),there=this.roomAt(o.x,o.z);
        if(room!==there)continue;
        const vertical=Math.atan2((o.y||1)-1.52,dist);
        const score=dot-.17*dist-.09*Math.abs(vertical-this.pitch)+(o.kind==='key'?.09:0);
        if(score>bestScore){bestScore=score;best=o;}
      }
      return best?{id:best.id,label:best.label,kind:best.kind}:null;
    }
    eyeOcclusion(from,to) {
      let cover=0;
      for(const block of this.sightBlocks){
        const t=entryTime(from,to,block);
        if(t<=1&&1.20+t*.32<=block.top){cover=Math.max(cover,block.occlusion);if(cover>=.85)break;}
      }return cover;
    }
    startHunter(view,world) {
      this.nav=this.nav||new HouseNavigation(this);const mob=this.hunter,p=mob.position;
      // A distant doll already in view continues from where the player last saw it.
      let at=mob.visible&&distXZ(p,view)>5&&distXZ(p,view)<18&&this.eyeOcclusion(p,view)===0?{x:p.x,z:p.z}:null;
      if(!at){let best=Infinity;
        for(const [x,z] of chaseEntries){const a={x,z},d=distXZ(a,view);if(d<4.8||!this.fits(x,z,hunterRadius))continue;
          const front=((x-view.x)*Math.sin(view.yaw)-(z-view.z)*Math.cos(view.yaw))/d;
          const onScreen=front>.45&&this.eyeOcclusion(a,view)===0&&!world.hidden;
          const score=Math.abs(d-7.5)+(onScreen?7:0);if(score<best){at=a;best=score;}
        }
      }
      at=at||{x:.62,z:-8.15};p.set(at.x,.005,at.z);this.huntAge=0;this.lastPlan=null;this.replanAt=0;this.hunterPath=[];
      const patrol=[{x:.25,z:6.2},{x:-.32,z:1.6},{x:.53,z:-3.5},{x:.16,z:-7.7}];
      this.lastHeard=patrol.reduce((best,point)=>Math.abs(distXZ(point,p)-5.0)<Math.abs(distXZ(best,p)-5.0)?point:best);
      this.hunterHeading=Math.atan2(this.lastHeard.x-p.x,this.lastHeard.z-p.z);
    }
    advanceHunter(dt,world) {
      const p=this.hunter.position,aware=world.hunterAware!==false,supplied=world.hunterTarget;
      if(supplied&&Number.isFinite(supplied.x)&&Number.isFinite(supplied.z))this.lastHeard={x:supplied.x,z:supplied.z};
      else if(aware&&!world.hidden)this.lastHeard={x:this.x,z:this.z};
      const goal=this.lastHeard;this.huntAge+=dt;
      if(!this.lastPlan||this.t>=this.replanAt&&distXZ(this.lastPlan,goal)>.18){
        this.hunterPath=this.nav.path(p,goal);this.lastPlan={...goal};this.replanAt=this.t+.32;
      }
      const age=clamp(this.huntAge/1.15,0,1),chapter=Number(world.chapter)||1;
      const speed=(world.hidden?1.35:aware?1.92+chapter*.14:1.48)*(.56+.44*age);
      let budget=dt*speed;const beforeX=p.x,beforeZ=p.z;
      while(budget>.0001&&this.hunterPath.length){
        const next=this.hunterPath[0],dx=next.x-p.x,dz=next.z-p.z,d=Math.hypot(dx,dz);
        const stop=this.hunterPath.length===1&&distXZ(next,goal)<.04?(aware&&!world.hidden?.69:.13):0;
        if(d<=stop+.008){
          if(this.hunterPath.length>1){this.hunterPath.shift();continue;}
          break;
        }
        const ux=dx/d,uz=dz/d,gx=goal.x-p.x,gz=goal.z-p.z,gap=Math.hypot(gx,gz);
        const clearance=aware&&!world.hidden?.69:.13;
        let step=Math.min(budget,d-stop),arrived=false;
        if(gap<clearance+step+.005&&this.eyeOcclusion(p,goal)===0){
          if(gap<=clearance+.005)break;
          const along=gx*ux+gz*uz,discriminant=clearance*clearance-(gap*gap-along*along);
          if(along>0&&discriminant>=0){const contact=along-Math.sqrt(discriminant);
            if(contact>=0&&contact<=step){step=contact;arrived=true;}}
        }
        const nx=p.x+ux*step,nz=p.z+uz*step;
        if(!this.fits(nx,nz,hunterRadius)){this.lastPlan=null;break;}
        p.x=nx;p.z=nz;budget-=step;
        if(step>=d-.008)this.hunterPath.shift();if(arrived)break;
      }
      const moved=Math.hypot(p.x-beforeX,p.z-beforeZ);this.hunterMoving=moved>.00025;
      const nextStride=this.strideAngle+moved*3.2;
      this.hunterFootfall=Math.floor(nextStride/Math.PI)!==Math.floor(this.strideAngle/Math.PI);
      this.strideAngle=nextStride%TAU;
      if(this.hunterMoving)this.hunterHeading=Math.atan2(p.x-beforeX,p.z-beforeZ);
      return aware;
    }
    hunterRoute(dt,world,view) {
      const t=this.t,phase=world.phase||'playing',mob=this.hunter,p=mob.position;
      this.hunterMoving=false;this.hunterFootfall=false;this.hunterDistance=Infinity;this.hunterOcclusion=world.hidden?1:0;this.hunterHasSight=false;
      if(phase==='scare'){
        this.scareClock+=dt;mob.visible=true;this.nightFace.visible=true;const d=.98+1.45*Math.exp(-this.scareClock*15);
        p.set(view.x+Math.sin(view.yaw)*d,.38+.066*Math.sin(this.scareClock*23),view.z-Math.cos(view.yaw)*d);
        mob.rotation.y=Math.atan2(view.x-p.x,view.z-p.z);this.head.rotation.z=-.17+.045*Math.sin(this.scareClock*31);
        return 0;
      }
      this.scareClock=0;const hunt=phase==='chase';this.nightFace.visible=hunt;
      if(hunt){
        if(!this.hunterOn){this.strideAngle=0;this.gaitBlend=0;this.startHunter(view,world);}
        const aware=this.advanceHunter(dt,world),listener=world.hidden?view:{x:this.x,z:this.z};
        this.hunterDistance=distXZ(p,listener);this.hunterOcclusion=world.hidden?1:this.eyeOcclusion(p,listener);
        this.hunterHasSight=!world.hidden&&this.hunterOcclusion===0;
        const face=aware&&this.hunterHasSight?Math.atan2(listener.x-p.x,listener.z-p.z):this.hunterHeading+(this.hunterMoving?0:.23*Math.sin(t*1.35));
        const turn=Math.atan2(Math.sin(face-mob.rotation.y),Math.cos(face-mob.rotation.y));
        mob.rotation.y+=turn*(1-Math.exp(-dt*7));
      }else{
        p.set(.62,.005,-8.15);mob.rotation.y=Math.atan2(view.x-p.x,view.z-p.z);
      }
      mob.visible=hunt||((world.keys||[]).length===0&&this.z>1.5&&this.roomAt(this.x,this.z)===areas[0]);
      this.hunterOn=hunt;
      this.gaitBlend+=((this.hunterMoving?1:0)-this.gaitBlend)*(1-Math.exp(-dt*12));
      const swing=this.gaitBlend*Math.sin(this.strideAngle);
      this.toyGroup.position.y=.017*Math.abs(swing)+.005*Math.sin(t*2.1);
      this.toyGroup.rotation.z=.032*swing;
      for(const {side,ankle,shoulder} of this.limbs){
        const step=swing*side;
        ankle.position.y=.15+.07*Math.max(0,step);
        ankle.position.z=.04+.088*step;
        ankle.rotation.x=-.22*step;
        shoulder.rotation.x=.32*step;
      }
      const near=hunt&&world.hunterAware!==false&&this.hunterHasSight?clamp(1-this.hunterDistance/4.8,0,1):0;
      const bearing=Math.atan2(view.x-p.x,view.z-p.z)-mob.rotation.y;
      const look=clamp(Math.atan2(Math.sin(bearing),Math.cos(bearing)),-.48,.48);
      const scan=.085*Math.sin(t*.65);
      const headAim=scan+(look-scan)*near;
      this.head.rotation.y+=(headAim-this.head.rotation.y)*(1-Math.exp(-dt*10));
      this.head.rotation.z=-.105+.075*Math.sin(t*.81)-.31*near;
      this.head.rotation.x=-.12*near;
      const dx=p.x-view.x,dz=p.z-view.z,dist=Math.max(.001,Math.hypot(dx,dz));return clamp((dx*Math.cos(view.yaw)+dz*Math.sin(view.yaw))/dist,-1,1);
    }
    update(dt,input={},world={}) {
      this.resize();this.meterResolution(performance.now(),dt>0&&(world.phase==='playing'||world.phase==='chase'));
      dt=clamp(Number(dt)||0,0,.12);this.t+=dt;const t=this.t,hidden=!!world.hidden;
      const canWalk=!hidden&&['playing','chase','hiding','warning',''].includes(world.phase||'playing');
      this.yaw+=(canWalk?Number(input.yaw)||0:0);this.pitch=clamp(this.pitch+(canWalk?Number(input.pitch)||0:0),-.96,.97);
      const f=canWalk?(Number(input.forward)||0):0,s=canWalk?(Number(input.strafe)||0):0,len=Math.max(1,Math.hypot(f,s));
      const stride=dt*2.65/len,dx=(Math.sin(this.yaw)*f+Math.cos(this.yaw)*s)*stride,dz=(-Math.cos(this.yaw)*f+Math.sin(this.yaw)*s)*stride;
      const ox=this.x,oz=this.z,n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.13));
      for(let i=0;i<n;i++){if(this.fits(this.x+dx/n,this.z))this.x+=dx/n;if(this.fits(this.x,this.z+dz/n))this.z+=dz/n;}
      const moved=Math.hypot(this.x-ox,this.z-oz),moving=moved>.0002;
      this.bob+=moved*5.6;
      const closest=covers.reduce((a,b)=>distXZ({x:this.x,z:this.z},a)<distXZ({x:this.x,z:this.z},b)?a:b);
      if(hidden&&!this.lastHidden)this.lastCab=closest;this.lastHidden=hidden;
      const view={x:this.x,z:this.z,yaw:this.yaw,pitch:this.pitch};
      if(hidden&&this.lastCab){Object.assign(view,this.wardrobeViews.get(this.lastCab.id));view.pitch=0;}
      if(world.phase==='scare')view.pitch=0;
      this.camera.position.set(view.x,1.52+(moving?Math.sin(this.bob)*.024:Math.sin(t*1.7)*.008),view.z);
      this.camera.rotation.set(view.pitch,-view.yaw,0,'YXZ');this.shutter.visible=hidden&&world.phase!=='scare';
      const pan=this.hunterRoute(dt,world,view);const slitScare=this.updateSlit(dt,world,view);
      const powerMarkLit=this.updatePower(world,view);this.updateTorch(view,world,moving);
      const danger=world.threat||0,scar=world.phase==='scare';
      this.ill.torch.intensity=scar?.67:world.flashlight===false||hidden?0:32.0*(1-danger*.055*(.5+.5*Math.sin(t*17.3)));
      const act=clamp(Number(world.chapter)||1,1,4);
      if(act!==this.act){this.act=act;this.scene.fog.color.set(['#14131e','#191423','#171624','#211722'][act-1]);this.scene.background.copy(this.scene.fog.color);this.paint.portrait3.map=this.portraitActs[act-1];
        this.ill.fill.color.set(['#ffe1d2','#efd6dc','#e2d6e8','#ffd9cc'][act-1]);}
      this.updateMemories(world,act,t);
      this.ill.fill.intensity=scar?.68:this.powerOut?.018:.17;this.ill.sky.intensity=this.powerOut?.015:.125;
      this.scene.fog.density=this.powerOut?.080:.061;
      this.updateLightEffects(dt,world);
      this.items.forEach((o,id)=>{o.g.visible=!(world.keys||[]).includes(id);o.g.position.y=o.y+Math.sin(t*2.75)*.044;o.inner.rotation.y=t*1.08;});
      for(const glow of this.glows)glow.sprite.material.opacity=glow.opacity*(glow.darkness??1)*(.9+.1*Math.sin(t*4.39+glow.seed));
      this.dust.rotation.z=Math.sin(t*.09)*.017;this.dust.position.y=Math.sin(t*.23)*.045;
      this.renderer.render(this.scene,this.camera);
      const room=this.roomAt(this.x,this.z),hall=room===areas[0],coverDistance=distXZ({x:this.x,z:this.z},closest);
      return {playerX:this.x,playerZ:this.z,hunterDistance:this.hunterDistance,hunterHasSight:this.hunterHasSight,hunterOcclusion:this.hunterOcclusion,hunterMoving:this.hunterMoving,hunterFootfall:this.hunterFootfall,hunterPan:pan,room:room.name,inSideRoom:!hall,nearCover:coverDistance,moving,powerMarkLit,slitScare,surface:hall&&Math.abs(this.x)>.99?'wood':'carpet',pan,
        target:hidden?{id:this.lastCab.id,label:'离开衣柜',kind:'hide'}:this.findTarget(world)};
    }
  }
  function createIllumination(scene,camera) {
    const fill=new T.HemisphereLight(0xffe1d2,0x724f66,.68);scene.add(fill);
    const sky=new T.DirectionalLight(0xb0bfdc,.45);sky.position.set(-4,6,1);scene.add(sky);
    const house=[];
    for(const [x,y,z,col,p,r] of [[0,2.65,4.1,0xf6b692,6.7,5.9],[.5,2.25,-4.1,0xd4a7b8,3.7,5.7],[-6.8,2.25,4.8,0xf4c6a0,4.8,5.6],[7.2,2.26,.7,0xc7b8db,4.2,5.5],[0,2.20,-14.4,0xd3aabc,5.3,5.7]]){
      const l=new T.PointLight(col,p,r,2);l.position.set(x,y,z);l.userData.base=p;scene.add(l);house.push(l);}
    const torch=new T.SpotLight(0xffead7,32,11.4,.395,.76,1.85);
    torch.position.set(.12,-.13,.03);const aim=new T.Object3D();aim.position.set(0,-.09,-5.7);torch.target=aim;
    const bounce=new T.PointLight(0xeacdc3,.25,1.85,1.65);bounce.position.set(.04,-.11,-.18);camera.add(bounce);
    return {fill,house,torch,aim,sky,bounce};
  }
  window.MelodyScene=MelodyScene;
})();
