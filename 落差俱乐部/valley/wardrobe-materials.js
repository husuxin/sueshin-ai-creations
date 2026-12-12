/* One shared, mipmapped print sheet for all three rigs. Print coordinates are
   attached to the unposed pieces, so artwork follows a flip or a moving sleeve. */
((scope)=>{
  'use strict';
  const W=2048,H=3072,cache=new WeakMap();
  const skiIds=['pine','walnut','glacier','carbon'],bikeIds=['copper','alloy','carbon','tundra'];
  const skateIds=['sawmill','contour','checker','sticker'],outfitIds=['altai','street','retro','obsidian','club'];
  const defaults={outfit:'altai',ski:'pine',bike:'copper',skate:'sawmill',accessory:true};
  const clamp=(x,min=0,max=1)=>Math.max(min,Math.min(max,x));
  const deckColors=['#16392e','#243c42','#dcd6ae','#223642'];
  const wheelColors=[0xeac078,0xf1e3b8,0xe69736,0x8cd9bf];
  const kit=[
    {coat:0xb56d48,sleeve:0xa96340,shoulder:0x284941,cuff:0x283e3b,trousers:0x374644,knee:0x3c504a,glove:0x34433e,shell:0xeae6d8,lens:0x77cbec,trim:0xd6ab68},
    {coat:0xab9271,sleeve:0x728077,shoulder:0x81735c,cuff:0x47584f,trousers:0x454e51,knee:0x53605d,glove:0x515b54,shell:0x475856,lens:0xa4ab95,trim:0xcbbb97},
    {coat:0xe7b58a,sleeve:0x485e82,shoulder:0x384767,cuff:0x762f46,trousers:0x374461,knee:0x4e5874,glove:0x703849,shell:0x48546e,lens:0xf4bb5f,trim:0xffdb9a},
    {coat:0x252c32,sleeve:0x252e36,shoulder:0x151c22,cuff:0x202426,trousers:0x262c32,knee:0x333b41,glove:0x20272b,shell:0x262e35,lens:0x69949a,trim:0x6dc8bd},
    {coat:0xe8e3d0,sleeve:0xe8e5d7,shoulder:0xc7d0bf,cuff:0x374e4c,trousers:0x667571,knee:0x7f8a7e,glove:0x50615b,shell:0xf0e8d1,lens:0x8fa7b5,trim:0xb9824c}];
  const skiRects=skiIds.map((_,i)=>[1024+i*256,0,256,1024]),deckRects=skateIds.map((_,i)=>[i*256,0,256,1024]);
  const clothRects=outfitIds.map((_,i)=>[384*i,1024,384,552]);
  const faceRect=[1120,1584,420,450],fibres=[1556,1584,432,448];
  const gripRect=[0,1584,224,450],white=[2012,1990,20,20];
  const weave=[382,1600,220,408],brush=[614,1600,220,408],knit=[854,1600,240,408];

  function seeded(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
  function poly(c,points,fill,stroke,width=1,close=true){
    c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));if(close)c.closePath();
    if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
  }
  function ellipse(c,x,y,rx,ry,fill,stroke,line=1){
    c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=line;c.stroke()}
  }
  function word(c,str,x,y,size,color,bold=true){c.fillStyle=color;c.textAlign='center';c.font=(bold?'900 ':'600 ')+size+'px sans-serif';c.fillText(str,x,y)}
  function stripe(c,y,h,color,slant=0){
    poly(c,[[-5,y+slant],[261,y-slant],[261,y+h-slant],[-5,y+h+slant]],color);
  }
  function grain(c,w,h,seed,amount,alpha=.16){
    const r=seeded(seed);c.save();c.globalAlpha=alpha;
    for(let i=0;i<amount;i++){c.fillStyle=r()>.58?'#fff':'#111';const k=r();c.fillRect(r()*w,r()*h,1+k*1.8,1+k*1.8)}
    c.restore();
  }
  function summit(c,x,y,k,ink){
    poly(c,[[x-69*k,y+20*k],[x-25*k,y-34*k],[x-8*k,y-15*k],[x+17*k,y-52*k],[x+70*k,y+20*k]],null,ink,5*k);
    poly(c,[[x-24*k,y-31*k],[x-17*k,y-12*k],[x-8*k,y-15*k],[x+8*k,y-24*k],[x+16*k,y-15*k],[x+21*k,y-27*k],[x+34*k,y-12*k]],null,ink,3*k,false);
  }
  function contour(c,w,h,ink){
    // Marching squares produces continuous topographic lines around real maxima and saddles.
    const d=7,nx=Math.ceil(w/7)+1,ny=Math.ceil(h/7)+1,heights=new Float32Array(nx*ny);
    const field=(x,y)=>Math.sin(y*.009+x*.008)+.61*Math.cos(x*.024-y*.009)
      +.27*Math.sin(x*.034+y*.017)+.27*Math.cos(y*.031)-.33*Math.cos((x+.4*y)*.045);
    for(let y=0;y<ny;y++)for(let x=0;x<nx;x++)heights[y*nx+x]=field(x*d,y*d);
    for(let level=-2.05,n=0;level<2.15;level+=.12,n++){
      c.beginPath();
      for(let y=0;y<h;y+=d)for(let x=0;x<w;x+=d){
        const off=y/d*nx+x/d,p=[[x,y],[x+d,y],[x+d,y+d],[x,y+d]],f=[heights[off],heights[off+1],heights[off+1+nx],heights[off+nx]],cut=[];
        for(let i=0;i<4;i++){const j=(i+1)%4;if((f[i]<level)===(f[j]<level))continue;
          const t=(level-f[i])/(f[j]-f[i]);cut.push([p[i][0]+t*(p[j][0]-p[i][0]),p[i][1]+t*(p[j][1]-p[i][1])])}
        for(let i=0;i+1<cut.length;i+=2){c.moveTo(...cut[i]);c.lineTo(...cut[i+1])}
      }
      c.strokeStyle=ink;c.lineWidth=n%5===0?3:1.2;c.stroke();
    }
  }
  function deck(c,i){
    c.fillStyle=deckColors[i];c.fillRect(0,0,256,1024);
    if(i===0){
      for(let j=0;j<6;j++)stripe(c,70+j*31,12,'#e08a47',55);
      // A timber end-grain print over broad saw-cut diagonals.
      c.save();c.translate(122,490);c.rotate(-.27);c.scale(.86,1.14);
      for(let k=9;k<162;k+=8){const points=[];for(let a=0;a<=120;a++){
        const t=a*Math.PI/60,r=k*(1+.034*Math.sin(t*5+k*.015)+.028*Math.cos(t*7));
        points.push([r*Math.cos(t),r*Math.sin(t)])}poly(c,points,null,k%3?'#d39555':'#eed8a3',2.4)}
      for(const [a,k] of [[.7,132],[2.4,102],[-1.8,144]])poly(c,[[Math.cos(a)*k,Math.sin(a)*k],[Math.cos(a+.05)*62,Math.sin(a+.05)*62],[Math.cos(a)*39,Math.sin(a)*39]],null,'#16392e',4,false);
      c.restore();stripe(c,670,100,'#ec9b54',21);word(c,'SAWMILL',128,740,43,'#1d392f');
      word(c,'SU E SHIN   /   TIMBER SERIES',128,810,12,'#e5c69a');summit(c,128,902,.59,'#daaa76');
    }else if(i===1){
      contour(c,256,1024,'#e1e1c4');c.fillStyle='#293f43';c.fillRect(46,433,164,101);
      word(c,'1016',128,499,55,'#eee8cf');word(c,'SUMMIT SURVEY',128,524,13,'#dedcc2');
      for(const [x,y] of [[55,335],[185,672],[133,861]]){poly(c,[[x,y-10],[x-10,y+8],[x+10,y+8]],'#253b40','#dfdfc5',2);ellipse(c,x,y+2,2,2,'#dfdfc5')}
    }else if(i===2){
      c.save();c.translate(-85,-30);c.rotate(-.13);for(let y=-1;y<28;y++)for(let x=-1;x<10;x++){
        c.fillStyle=(x+y)%2?'#263c42':'#eedfb1';c.fillRect(x*39,y*39,40,40)}c.restore();
      stripe(c,310,284,'#c66049',83);stripe(c,348,9,'#e9c482',83);stripe(c,580,8,'#183c4c',83);
      c.save();c.translate(128,487);c.rotate(-.52);word(c,'FALL',0,-3,66,'#f3deb2');word(c,'LINE',0,54,66,'#f3deb2');c.restore();
      stripe(c,862,78,'#53777b',-28);word(c,'SU E SHIN',128,916,25,'#f1ddb2');
    }else{
      const colors=['#b8dfbd','#efae74','#e36f54','#e1dcab','#8dc4ce'];const r=seeded(130);
      for(let j=0;j<25;j++){
        const x=38+(j%2)*125+r()*36,y=-10+j*45;c.save();c.translate(x,y);c.rotate((r()-.5)*.74);
        const col=colors[j%5],style=j%4;
        if(style===0){ellipse(c,0,0,64,45,col,'#f6ead2',5);ellipse(c,0,0,55,36,null,'#27444a',3);summit(c,0,6,.55,'#27444a')}
        else if(style===1){poly(c,[[-53,-26],[38,-32],[55,-7],[49,28],[-43,31],[-61,5]],col,'#f4e6c8',5);word(c,'RIDGE',-2,9,26,'#293d3b')}
        else if(style===2){poly(c,[[-50,32],[-8,-48],[47,35]],col,'#f1e6c9',6);poly(c,[[-23,7],[-8,-23],[-1,-10],[9,-5]],null,'#263d43',4,false)}
        else{c.fillStyle=col;c.strokeStyle='#fae8c8';c.lineWidth=4;c.fillRect(-51,-22,103,44);c.strokeRect(-51,-22,103,44);word(c,'SUESHIN',0,7,20,'#263d43')}
        c.restore();
      }
    }
    grain(c,256,1024,32+i,4800,.16);
  }
  function skiPrint(c,i){
    c.fillStyle=['#20453e','#ad7448','#67c9ce','#22292c'][i];c.fillRect(0,0,256,1024);
    if(i===1){
      const r=seeded(61);
      for(let j=-30;j<290;j+=2+r()*4){const p=[];for(let y=-5;y<1035;y+=6)p.push([j+8*Math.sin(y*.012+j*.034)+17*Math.sin(y*.004+j*.019)+3*Math.sin(y*.039+j*.025),y]);
        poly(c,p,null,j%3>1?'#765038':'#c59061',1+r()*2,false)}
      for(let k=1;k<11;k++)ellipse(c,158,340,k*2.6,k*10,null,'#855033',1.2);
      for(let i=0;i<8;i++)summit(c,128,167+20*i,1.11-i*.035,'#463a2a');
    }else if(i===2){
      const g=c.createLinearGradient(0,0,245,520);g.addColorStop(0,'#d3f5e8');g.addColorStop(.42,'#49b4c8');g.addColorStop(.61,'#95e1de');g.addColorStop(1,'#3a91a7');c.fillStyle=g;c.fillRect(0,0,256,1024);
      for(let j=0;j<9;j++)stripe(c,210+j*23,8,'#d8faf3',73);
      poly(c,[[31,1024],[85,650],[194,423],[104,810],[83,1024]],'#20879b');
    }else if(i===3){
      carbonPrint(c,256,1024,false);for(let j=0;j<3;j++)stripe(c,235+j*31,8,'#ccab62',53);
      summit(c,128,698,1.05,'#d7bb72');
    }else{
      c.fillStyle='#d0ae70';c.fillRect(17,0,5,1024);c.fillRect(234,0,5,1024);
      for(let j=0;j<3;j++)stripe(c,190+j*21,5,'#d8b579',47);summit(c,128,721,1.05,'#d7bd8d');
    }
    if(i!==3){word(c,'SUESHIN',128,128,39,i===1?'#3c3228':i===2?'#21596a':'#e0c58e')}
    word(c,['ALPINE','WALNUT','GLACIER','CARBON'][i],128,885,29,i===2?'#e1f7ee':i===1?'#46392c':'#ddc691');
  }
  function carbonPrint(c,w,h,neutral){
    const colors=neutral?['#f6f6f6','#d8dada','#ced0d0','#e9eaea']:['#272e31','#404447','#262c2e','#343d40'];
    // A 4x4 repeat is enough for a twill. Let the 2D renderer tile the proof.
    const tile=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(36,36):document.createElement('canvas');
    tile.width=tile.height=36;const t=tile.getContext('2d');
    for(let j=0;j<4;j++)for(let i=0;i<4;i++){
      const x=9*i,y=9*j,warp=((i+j)&3)<2;t.fillStyle=colors[warp?1:2];t.fillRect(x,y,9,9);
      t.fillStyle=colors[3];for(let k=1;k<9;k+=3){if(warp)t.fillRect(x+k,y,1,9);else t.fillRect(x,y+k,9,1)}
    }
    c.save();c.translate(w/2,h/2);c.rotate(-.67);
    c.fillStyle=c.createPattern(tile,'repeat');const span=Math.max(w,h);c.fillRect(-span,-span,span*2,span*2);
    c.restore();
  }
  function portrait(c,w,h){
    // Local planar UV follows the cheek surface. Windburn, stubble and eyelid
    // colour remain on the face as the sky and viewing direction change.
    const tone=c.createLinearGradient(0,0,w,0);
    for(const [u,ink] of [[0,'#875840'],[.18,'#bd896a'],[.5,'#c89472'],[.82,'#bd896a'],[1,'#875840']])tone.addColorStop(u,ink);
    c.fillStyle=tone;c.fillRect(0,0,w,h);
    const seed=seeded(173);
    function blush(x,y,r,rgb){
      const g=c.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,rgb);g.addColorStop(1,'rgba(178,90,77,0)');
      c.fillStyle=g;c.fillRect(0,0,w,h);
    }
    for(const side of [-1,1]){
      blush(210+102*side,218,79,'rgba(182,69,47,.40)');
      blush(210+72*side,150,73,'rgba(70,31,17,.68)');
      blush(210+72*side,155,40,'rgba(52,29,20,.54)');
      blush(210+37*side,241,21,'rgba(104,50,27,.37)');
      c.save();c.translate(210,0);c.scale(side,1);
      poly(c,[[34,125],[49,117],[75,114],[96,112],[113,116],[132,127],[114,122],[99,121],[74,124],[44,130]],'#493127');
      for(let n=0;n<70;n++){
        const x=34+seed()*91,y=118+(x-89)**2*.003+seed()*9;
        poly(c,[[x,y],[x+9,y-6+seed()*9]],null,'#38281f8b',.75,false);
      }
      c.restore();
    }
    blush(210,235,42,'rgba(190,71,52,.40)');
    blush(210,268,28,'rgba(94,43,37,.25)');
    for(const s of [-1,1]){
      c.save();c.translate(210,0);c.scale(s,1);
      ellipse(c,20,262,8,3,'#714234');
      poly(c,[[12,262],[17,259],[23,259],[27,261],[19,264]],'#563329');
      c.restore();
    }
    blush(210,315,57,'rgba(152,71,48,.29)');
    poly(c,[[157,312],[193,301],[210,305],[227,301],[263,312],[210,318]],'#965446');
    poly(c,[[160,313],[181,323],[210,328],[239,323],[260,313],[210,318]],'#b26e59');
    poly(c,[[157,312],[188,314],[210,317],[232,314],[263,312]],null,'#5d332c',2.25,false);
    poly(c,[[192,323],[210,325],[228,323]],null,'#d58a6e',1.5,false);
    const ash=c.createLinearGradient(0,340,0,h);ash.addColorStop(0,'#4e3b3300');ash.addColorStop(1,'#3b2d2a73');
    c.fillStyle=ash;c.fillRect(0,330,w,h-330);
    for(let i=0;i<8700;i++){
      const x=seed()*w,y=seed()*h,t=Math.abs(x-210)/210;
      if(y<363-t*125&&(y<278||y>296||t>.235))continue;
      c.fillStyle=seed()<.48?'#7347364b':'#3b302935';
      c.fillRect(x,y,.7+seed(),1+seed()*1.5);
    }
    // Freckles cluster below the eye rather than reading as uniform grain.
    for(let i=0;i<158;i++){
      const x=109+(seed()+seed()-1)*62;
      ellipse(c,210+x*(i%2?1:-1),189+seed()*41+.15*x,.6+seed()*1.8,.5+seed()*1.35,seed()<.55?'#9149344f':'#873d292b');
    }
    for(const d of [-1,1]){
      c.save();c.translate(210,0);c.scale(d,1);
      poly(c,[[33,163],[57,172],[94,170],[112,160],[91,177],[52,176]],'#8141335b');
      poly(c,[[42,180],[69,185],[102,180]],null,'#f9b49b4c',2,false);
      poly(c,[[29,263],[38,269],[53,292],[56,309]],null,'#773f313b',3,false);
      c.restore();
    }
    blush(210,340,27,'rgba(91,50,38,.35)');
    grain(c,w,h,553,23700,.076);
  }
  function garment(c,i){
    const colors=[['#b46a43','#2e5047','#dcc195'],['#ae9877','#706b55','#484d41'],['#e5b48c','#485977','#7e3c52'],
      ['#303740','#20292f','#78ada9'],['#e8e4d3','#bbc6b8','#576a61']][i];
    // Two separate proofs on the sheet for the front and back of each jacket.
    for(let face=0;face<2;face++){
      c.save();c.translate(face*192,0);c.beginPath();c.rect(0,0,192,552);c.clip();
      c.fillStyle=colors[0];c.fillRect(0,0,192,552);
      if(i===3){carbonPrint(c,192,552,false)}
      if(i===2){
        poly(c,[[-3,70],[195,130],[195,281],[-3,196]],colors[1]);poly(c,[[-3,168],[195,251],[195,316],[-3,233]],colors[2]);poly(c,[[-3,231],[195,314],[195,323],[-3,240]],'#edcd9f');
      }else if(i===1){
        c.fillStyle='#807764';c.fillRect(0,0,192,65);c.fillStyle='#84745f';c.fillRect(0,435,192,13);
        if(!face){for(const x of [13,108]){c.fillStyle='#958266';c.fillRect(x,244,70,117);c.strokeStyle='#635a4b';c.lineWidth=3;c.strokeRect(x,244,70,117);
          poly(c,[[x,244],[x+70,244],[x+66,268],[x+9,276]],'#a89470','#796c55',2)}}
      }else{
        poly(c,[[-1,0],[193,0],[193,119],[153,143],[96,102],[39,145],[-1,121]],colors[1]);
        poly(c,[[-1,423],[29,375],[39,552],[-1,552]],colors[1]);poly(c,[[193,423],[163,374],[153,552],[193,552]],colors[1]);
      }
      const line=i===3?'#6c9894':i===4?'#a0aa9d':i===1?'#766c54':'#654b3d';
      poly(c,[[12,116],[47,152],[70,140]],null,line,i===3?3:2,false);
      poly(c,[[180,116],[147,152],[122,140]],null,line,i===3?3:2,false);
      if(!face){
        c.fillStyle=i===3?'#526565':'#454941';c.fillRect(94,0,4,522);

        if(i!==1)for(const x of [31,158])poly(c,[[x,277],[x+(x<60?-7:7),365]],null,line,4,false);
        summit(c,135,215,.24,colors[2]);
      }else{
        const ink=i===1?'#4c483c':i===3?'#8ebebc':'#efe3c7';
        c.save();c.translate(96,215);
        summit(c,0,0,i===4?.42:.22,ink);
        word(c,i===4?'SUMMIT CLUB':'S U E S H I N',0,23,i===4?11:9,ink);
        c.restore();
      }
      // Flatlocked raglan seams, underarm gussets and zip welts.
      for(const side of [-1,1]){
        c.save();if(side>0){c.translate(192,0);c.scale(-1,1)}
        const seam=[[41,21],[29,67],[26,126],[21,185],[15,253],[24,328],[20,422],[19,545]];
        poly(c,seam,null,'rgba(13,24,20,.32)',2,false);
        c.setLineDash([2,3]);poly(c,seam.map(([x,y])=>[x+1.8,y]),null,'rgba(251,242,212,.55)',.8,false);
        c.setLineDash([]);
        if(!face&&i!==1){
          poly(c,[[31,271],[20,371]],null,'rgba(24,28,24,.62)',5,false);
          c.fillStyle=colors[2];c.fillRect(29,272,4,16);
        }
        c.restore();
      }
      c.fillStyle=colors[1];c.fillRect(0,534,192,18);
      if(!face&&i!==1){
        c.fillStyle='#21352e';c.fillRect(116,156,44,4);
        c.fillStyle=colors[2];c.fillRect(151,155,5,13);
      }
      grain(c,192,552,i+face+17,2900,.065);
      c.restore();
    }
  }
  const snowIds=['ibex','tide','eclipse','birch'];
  const snowRects=snowIds.map((_,i)=>[i*256,2048,256,1024]);
  function snowPrint(c,i,base){
    const palettes=[['#ae573d','#efe2bd','#293d39'],['#264d60','#91d4d0','#e0e5c8'],['#202c33','#d9b471','#af6552'],['#d9d7bb','#355850','#a25944']];
    const [ground,ink,accent]=palettes[i];c.fillStyle=ground;c.fillRect(0,0,256,1024);
    if(i===0){
      for(let k=0;k<6;k++)poly(c,[[-10,600+k*40],[70,540+k*52],[145,620+k*22],[270,490+k*40],[270,670+k*44],[-10,740+k*39]],k%2?accent:ink);
      for(const s of [-1,1]){c.strokeStyle=ink;c.lineWidth=11;c.beginPath();c.moveTo(128+s*16,420);c.bezierCurveTo(128+s*119,382,128+s*107,237,128+s*48,274);c.stroke()}
      poly(c,[[88,388],[129,403],[167,383],[152,439],[128,474],[101,439]],accent);
    }else if(i===1){
      for(let k=-4;k<36;k++){c.beginPath();for(let x=-5;x<=260;x+=3){const y=k*35+42*Math.sin(x*.016+k*.21)+28*Math.sin(x*.006-k*.25);if(x===-5)c.moveTo(x,y);else c.lineTo(x,y)}c.strokeStyle=k%6?ink:accent;c.lineWidth=k%6?3:10;c.stroke()}
    }else if(i===2){
      for(let k=0;k<15;k++)ellipse(c,125,465,147-k*7,158-k*8,null,ink,2.5);
      ellipse(c,162,436,86,89,ground);stripe(c,711,20,accent,83);stripe(c,755,4,ink,83);
    }else{
      const rand=seeded(590);for(let k=0;k<15;k++){const x=rand()*270,w=3+rand()*12;
        poly(c,[[x,0],[x+w,0],[x+w-75,1024],[x-77,1024]],ink);
        for(let j=0;j<17;j++){const y=rand()*1024,at=x-y*.075;poly(c,[[at,y],[at+32,y-40],[at+3,y+19]],j%3?ink:accent)}
      }
    }
    if(!base){for(const z of [360,680]){c.fillStyle=accent;c.fillRect(88,z,80,4)}}
    word(c,'SUESHIN',128,158,36,ink);word(c,['IBEX','TIDE','ECLIPSE','BIRCH'][i],128,887,31,ink);grain(c,256,1024,250+i,17500,.10);
  }
  function atlas(T){
    if(cache.has(T))return cache.get(T);
    if(typeof document==='undefined'&&typeof OffscreenCanvas==='undefined')return null;
    const canvas=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(W,H):document.createElement('canvas');
    canvas.width=W;canvas.height=H;
    const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);
    function proof(rect,draw){const [x,y,w,h]=rect;ctx.save();ctx.translate(x,y);ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip();draw(ctx,w,h);ctx.restore()}
    snowRects.forEach((r,i)=>{proof(r,c=>snowPrint(c,i,true));proof([r[0]+1024,r[1],r[2],r[3]],c=>snowPrint(c,i,false))});
    deckRects.forEach((r,i)=>proof(r,c=>deck(c,i)));skiRects.forEach((r,i)=>proof(r,c=>skiPrint(c,i)));clothRects.forEach((r,i)=>proof(r,c=>garment(c,i)));
    proof(faceRect,portrait);
    // Shared directional fibre swatch in the unused corner beside the face.
    // Long strands, fine flyaways and short guard hairs mip together at distance.
    proof(fibres,(c,w,h)=>{
      const r=seeded(977);c.fillStyle='#e7e5e3';c.fillRect(0,0,w,h);
      for(let i=0;i<3200;i++){
        const x=r()*w,y=r()*(h+180)-180,len=12+145*r(),sweep=6*Math.sin(x*.073+y*.012);
        c.lineWidth=i<290?2.9:.45+r()*1.1;
        c.strokeStyle=r()>.55?'#ffffffdb':i<290?'#6f655f34':'#382b2344';
        c.beginPath();c.moveTo(x,y);c.bezierCurveTo(x+sweep,y+len*.3,x-sweep,y+len*.65,x+6*r(),y+len);c.stroke();
      }
    });
    proof(gripRect,(c,w,h)=>{c.fillStyle='#353a39';c.fillRect(0,0,w,h);grain(c,w,h,161,17500,.45);
      poly(c,[[-5,h*.68],[w+5,h*.56],[w+5,h*.59],[-5,h*.71]],'#bb9066');poly(c,[[-5,h*.72],[w+5,h*.60],[w+5,h*.608],[-5,h*.728]],'#ad845e');summit(c,w*.5,h*.19,.31,'#a7a893')});
    proof(weave,(c,w,h)=>carbonPrint(c,w,h,true));proof(brush,(c,w,h)=>{c.fillStyle='#f2f3f3';c.fillRect(0,0,w,h);const r=seeded(133);for(let j=0;j<820;j++){c.fillStyle=r()>.6?'#d0d1d0':'#fcfbf8';const x=r()*w;c.fillRect(x,r()*h,.4,15+r()*105)}});
    proof(knit,(c,w,h)=>{c.fillStyle='#e3e3de';c.fillRect(0,0,w,h);for(let x=0;x<w;x+=7){c.fillStyle='#b9c0bb';c.fillRect(x,0,2,h);c.fillStyle='#fcfcf8';c.fillRect(x+3,0,1,h)}grain(c,w,h,245,3500,.09)});
    const tex=new T.CanvasTexture(canvas);tex.name='Sueshin / equipment print sheet';tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;cache.set(T,tex);return tex;
  }
  function bind(T,geometry,ranges,name){
    const rest=geometry.attributes.position.array.slice(),initial=geometry.attributes.color.array.slice();
    const num=rest.length/3,uv=new T.Float32BufferAttribute(new Float32Array(num*2),2);
    // x roughness, y metalness, z emission, w back UV offset or negative finish ID (-1 woven, -2 skin, -3 hair, -4 hide).
    const pbr=new T.Float32BufferAttribute(new Float32Array(num*4),4);
    geometry.setAttribute('uv',uv);geometry.setAttribute('kitFinish',pbr);
    const color=geometry.attributes.color,position=geometry.attributes.position,normal=geometry.attributes.normal,ink=new T.Color();
    const sky={value:new T.Color(0xaebfcd)},fittingBounce={value:0},day={value:0},tex=atlas(T);
    const material=new T.MeshStandardMaterial({vertexColors:true,map:tex,roughness:1,metalness:1});
    material.name=name;material.customProgramCacheKey=()=>'sueshin-print-v4';
    material.onBeforeCompile=shader=>{
      shader.uniforms.kitSky=sky;shader.uniforms.kitDay=day;shader.uniforms.kitFittingBounce=fittingBounce;
      shader.vertexShader='attribute vec4 kitFinish; varying vec4 vKitFinish; varying vec2 vKitCloth; varying float vKitBack;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvKitFinish=kitFinish;vKitBack=normal.z;vKitCloth=(position.xy+vec2(.53,.17)*position.z)*162.;');
      shader.fragmentShader='uniform vec3 kitSky; uniform float kitDay; uniform float kitFittingBounce; varying vec4 vKitFinish; varying vec2 vKitCloth; varying float vKitBack;\n'+shader.fragmentShader
        .replace('#include <map_fragment>',`
          #ifdef USE_MAP
            vec2 printUV=vMapUv+vec2(step(.0,vKitBack)*max(0.,vKitFinish.w),0.);
            vec4 pigment=texture2D(map,printUV);
            if(vKitFinish.w< -3.5)pigment.rgb=mix(vec3(.72),pigment.rgb,.36);
            diffuseColor*=pigment;
          #endif
        `)
        .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=vKitFinish.x;')
        .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=vKitFinish.y;')
        .replace('#include <color_fragment>',`#include <color_fragment>
          vec2 footprint=max(fwidth(vKitCloth),vec2(.002));
          vec2 thread=(1.-smoothstep(vec2(.04),vec2(.04)+footprint,abs(fract(vKitCloth)-.5)))*(1.-smoothstep(vec2(.28),vec2(.8),footprint));
          diffuseColor.rgb*=1.+.042*(thread.x+thread.y)*smoothstep(.57,.81,vKitFinish.x);
        `)
        .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
          // Compressed folds follow the rest surface, including a turned sleeve.
          // Perturb only its shading normal, preserving the animated silhouette.
          if(vKitFinish.w!=0.&&vKitFinish.w> -1.5){
            vec2 p=vKitCloth;
            float tension=vKitFinish.w>0.?1.-smoothstep(20.,62.,p.y):.72;
            float bias=sin(.19*p.x+.12*p.y);
            float phase=.81*p.y+.28*p.x+2.95*bias+1.35*cos(.21*p.x-.46*p.y);
            float fold=.5+.5*cos(phase);
            float cut=smoothstep(.3,.93,fold);
            float bump=.0028*cut*tension*(.6+.36*sin(.42*p.x+.18*p.y));
            vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
            vec3 q=cross(dy,normal),r=cross(normal,dx);
            float det=dot(dx,q);
            vec3 gradient=(q*dFdx(bump)+r*dFdy(bump))*sign(det);
            float mask=1.-smoothstep(1.,4.,max(footprint.x,footprint.y));
            normal=normalize(normal-mask*gradient/max(abs(det),1e-8));
            diffuseColor.rgb*=1.-.09*mask*cut*tension;
          }
        `)
        .replace('#include <opaque_fragment>',`
          vec3 kitReflectionRay=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
          float grazing=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);
          outgoingLight+=kitSky*(.045+.32*grazing)*vKitFinish.y*smoothstep(-.15,.27,kitReflectionRay.y);
          if(vKitFinish.y>.83&&vKitFinish.y<.86){
            vec3 r=kitReflectionRay;
            float ridge=.10+.09*sin(r.x*12.+r.z*5.)+.043*sin(r.x*30.-r.z*13.)+.019*sin(r.x*108.);
            vec3 rim=mix(vec3(.033,.045,.052),kitSky*.60,smoothstep(ridge-.01,ridge+.012,r.y));
            rim+=vec3(.25,.29,.28)*smoothstep(.03,.32,-r.y);
            outgoingLight+=rim*(.16+.74*kitDay)*(.30+.64*grazing);
          }
          if(vKitFinish.y>.90){
            // A curved dielectric/metal film catches an alpine horizon. The
            // reflection is evaluated in world space so it slides as you turn.
            vec3 r=kitReflectionRay;
            float a=r.x*.8+r.z*.58;
            float peaks=.065+.091*sin(a*8.)+.037*sin(a*27.)+.018*cos(a*73.)+.009*sin(a*186.);
            float distortion=.013*sin(a*22.+r.y*11.)+.004*sin(a*79.+r.y*44.);
            float mountain=smoothstep(peaks-.024,peaks+.006,r.y);
            float snow=1.-smoothstep(-.18,-.055,r.y+.044*sin(a*19.));
            vec3 mirror=mix(vec3(.022,.051,.092),vec3(.32,.61,.82)*(1.-.87*smoothstep(.08,.64,r.y)),mountain);
            mirror+=vec3(.32,.49,.60)*(1.-mountain)*smoothstep(peaks-.114,peaks+.009,r.y+distortion)
              *smoothstep(.31,.73,.55+.36*cos(a*103.+r.y*63.)-.28*sin(a*194.-r.y*83.));
            mirror+=vec3(.34,.44,.50)*snow*(.57+.43*smoothstep(-.66,-.31,r.y+distortion));
            mirror*=.92+.075*sin(11.*r.y+4.*a);
            mirror+=.47*exp(-abs(r.y-.16)*10.)*mountain;
            float skyGain=.14+dot(kitSky,vec3(.34,.57,.34));
            outgoingLight+=skyGain*mirror*mix(diffuseColor.rgb,vec3(.85,.92,.98),grazing*.72);
          }
          float piping=vKitFinish.z>=0.?vKitFinish.z:-vKitFinish.z*smoothstep(.011,.075,diffuseColor.g-diffuseColor.r);
          outgoingLight+=diffuseColor.rgb*piping;
          // Diffuse skylight returned by the snow. Only lift unlit faces,
          // leaving direct sun and the dark midnight preset untouched.
          vec3 bankN=inverseTransformDirection(normal,viewMatrix);
          float indirect=kitDay*(1.-.83*kitFittingBounce);
          float shade=1.-smoothstep(.17,.63,dot(outgoingLight,vec3(.21,.72,.07)));
          vec3 flood=mix(vec3(.72,.79,.94),kitSky,.26);
          outgoingLight+=indirect*shade*diffuseColor.rgb*flood*(.19-.083*bankN.y)*(1.-vKitFinish.y);
          if(vKitFinish.w< -1.5){
            if(vKitFinish.w> -2.5){
              // Warm transmission at the cheek and a softer specular response.
              outgoingLight-=reflectedLight.directSpecular*.38;
              outgoingLight+=diffuseColor.rgb*vec3(.142,.073,.043)*(.33+grazing)*max(indirect,kitFittingBounce);
            }else{
              float velvet=vKitFinish.w> -3.5?.041:.021;
              outgoingLight+=kitSky*(.025+velvet)*grazing*(.66+.34*bankN.y);
            }
          }
          if(kitFittingBounce>0.){
            // A broad snowy bank just outside the fitting camera bounces cool sky
            // onto the cheek and front yoke. Smooth falloff preserves folds at the sides.
            vec3 kitBankDir=vec3(-.35,-.24,.905);
            float kitBank=smoothstep(-.47,.93,dot(normal,kitBankDir));
            vec3 kitFillColor=vec3(.85,.95,1.);
            if(vKitFinish.y<.90)
              outgoingLight+=kitFittingBounce*kitFillColor*diffuseColor.rgb*(.10+.51*kitBank);
            float kitPolish=vKitFinish.y*(1.-smoothstep(.22,.64,vKitFinish.x));
            vec3 kitLobe=reflect(-normalize(vViewPosition),normal);
            float kitPanel=pow(max(0.,dot(kitLobe,vec3(-.24,.54,.806))),4.);
            outgoingLight+=kitFittingBounce*kitPolish*(.019+.19*kitPanel)*mix(kitFillColor,diffuseColor.rgb,.53);
          }
          #include <opaque_fragment>
        `);
    };
    let applied='',ghost=false;
    function apply(appearance=defaults){
      const {outfit=defaults.outfit,ski=defaults.ski,bike=defaults.bike,skate=defaults.skate,snowboard='ibex',accessory=true}=appearance;
      const key=[outfit,ski,bike,skate,snowboard,accessory].join('/');if(applied===key)return;applied=key;
      const oi=Math.max(0,outfitIds.indexOf(outfit)),si=Math.max(0,skiIds.indexOf(ski));
      const bi=Math.max(0,bikeIds.indexOf(bike)),di=Math.max(0,skateIds.indexOf(skate));
      const k=kit[oi];
      for(const range of ranges){
        const {start,end,role,metal}=range;
        let shade=k[role],rect=white,kind='solid',rough=metal?.38:.82,metalness=metal?.44:.02,emission=0,hide=false;
        const isCloth=role==='jacket'||role==='sleeve'||role==='trousers'||role==='knee'||role==='armBand';
        switch(role){
          case 'jacket': rect=clothRects[oi];kind='jacket';shade=0xffffff;rough=[.81,.92,.72,.58,.78][oi];if(oi===3)emission=-.32;break;
          case 'sleeve': if(oi===3){rect=weave;kind='tube';rough=.60}break;
          case 'shell': rough=oi===1?.93:oi===3?.48:.74;metalness=oi===3?.24:.06;if(oi===1){rect=knit;kind='helmet'}break;
          case 'lens': hide=oi===1;rough=.11;metalness=.94;break;
          case 'snood': rect=weave;kind='snood';shade=[0x344643,0x605947,0x403650,0x292e32,0xc9bc9e][oi];rough=.94;break;
          case 'streetFrame': hide=oi!==1;break;
          case 'streetOptic': hide=oi!==1;rough=.14;metalness=.84;shade=0x61482e;break;
          case 'sportOptic': rough=.14;metalness=.84;shade=[0x425252,0x604834,0x563755,0x3c484a,0x7b5942][oi];break;
          case 'glasses': hide=oi===1;break;
          case 'winterStrap': hide=oi===1;shade=k.cuff;break;
          case 'helmVent': hide=oi===1;shade=0x283131;break;
          case 'lampPart': hide=oi===1;break;
          case 'streetPatch': hide=oi!==1;rough=.94;break;
          case 'streetRib': hide=oi!==1;rect=knit;kind='helmet';shade=0x667369;break;
          case 'clubEar': hide=oi!==4||!accessory;shade=0xc5b498;rough=.91;break;
          case 'clubPin': hide=oi!==4||!accessory;shade=0xcb955e;rough=.34;metalness=.54;break;
          case 'horseHide': rect=fibres;kind='bay';rough=.58;break;
          case 'horseHair':case 'hair': rect=fibres;kind=role;rough=.59;break;
          case 'neoprene': rough=.38;metalness=.11;break;
          case 'surfTrim': shade=[0x50dacf,0xeabc64,0xf18157,0x85cbe9,0xfce9ca][oi];rough=.4;emission=.12;break;
          case 'skin': shade=0xffffff;rect=faceRect;kind='skin';rough=.68;metalness=0;break;

          case 'armBand':case 'hood':case 'collar': shade=k.shoulder;break;
          case 'helmetGuard': shade=k.shoulder;hide=oi===1;break;
          case 'vestPocket': hide=oi!==1;shade=0xa38e6c;rough=.94;break;
          case 'vestFlap': hide=oi!==1;shade=0x87765f;rough=.92;break;
          case 'piping': hide=oi!==3;shade=0x86bdb2;emission=.38;rough=.38;metalness=.25;break;
          case 'trim': rough=.52;metalness=.24;emission=oi===3?.28:0;break;
          case 'ski': rect=skiRects[si];kind='ski';shade=0xffffff;rough=[.43,.53,.17,.29][si];metalness=[.22,.08,.46,.36][si];break;
          case 'frame': case 'frameAccent':
            shade=(role==='frame'?[0xb86a45,0xbcc4c4,0x303638,0x667353]:[0x694737,0x8e9899,0x353e42,0x464f3c])[bi];
            rough=[.34,.27,.54,.65][bi];metalness=[.58,.78,.24,.12][bi];
            if(bi===1||bi===2){rect=bi===1?brush:weave;kind='frame'}break;
          case 'stanchion': shade=[0xa7aaa3,0xacb4b5,0xe0af55,0x989d8c][bi];rough=.21;metalness=.75;break;
          case 'sidewall': shade=[0x4b463c,0xc49b6a,0x3a3b37,0x4e4e3f][bi];rough=.89;break;
          case 'frameMark': shade=[0xeacba2,0x3d5c60,0xc9a761,0xddd3ab][bi];break;
          case 'snowTop':case 'snowBase':{
            rect=snowRects[Math.max(0,snowIds.indexOf(snowboard))];
            if(role==='snowTop')rect=[rect[0]+1024,rect[1],rect[2],rect[3]];
            kind='snowboard';shade=0xffffff;rough=role==='snowBase'?.32:.43;metalness=.12;break;
          }
          case 'grip': rect=gripRect;kind='deck';shade=0xffffff;rough=.97;break;
          case 'deck': rect=deckRects[di];kind='deck';shade=0xffffff;rough=.41;metalness=.07;break;
          case 'wheel': shade=wheelColors[di];rough=.67;break;
        }
        if(shade!==undefined)ink.setHex(shade);
        for(let i=start;i<end;i++){
          const j=i*3,x=rest[j],y=rest[j+1],z=rest[j+2];
          let sx=1,sy=1,sz=1,dy=0;
          if((isCloth||role==='zip')&&oi===2){sx=1.065;sz=1.065;dy=role==='jacket'||role==='zip'?-.008:0}
          if((isCloth||role==='zip')&&oi===1){sx=1.025;sz=1.03}
          if(role==='shell'&&oi===1){sx=.99;sz=.97;sy=1.13;dy=.007}
          if(role==='ski'&&si===3&&z>.48)dy+=.072*clamp((z-.48)/.29)**2;
          position.setXYZ(i,hide?0:x*sx,hide?0:y*sy+dy,hide?0:z*sz);
          if(shade!==undefined)color.setXYZ(i,ink.r,ink.g,ink.b);
          else color.setXYZ(i,initial[j],initial[j+1],initial[j+2]);
          let u=.5,v=.5;
          if(kind==='jacket'){u=clamp(x/.415+.5);v=clamp((.493-y)/.523)}
          if(kind==='skin'){u=clamp(x/.18+.5);v=clamp((.05-y)/.19)}
          if(kind==='hair'){u=clamp(.5+x*3.47-z*1.36);v=clamp(.4-y*5.5)}
          if(kind==='horseHair'){u=clamp(.52+x*1.18+z*.28);v=clamp(.49-y*.49)}
          if(kind==='bay'){
            u=clamp(.54+x*.55+z*.37);v=clamp(.87-y*.48);
            // Bay coat pigmentation varies along the flank and lower legs.
            const f=1.25+.048*Math.sin(23*x+9*y-12*z)+.023*Math.sin(45*y+16*z);
            color.setXYZ(i,initial[j]*f,initial[j+1]*f,initial[j+2]*f);
          }
          if(kind==='snowboard'){u=clamp((role==='snowBase'?-x:x)/.323+.5);v=clamp((z+.805)/1.61)}
          if(kind==='deck'){u=clamp((role==='deck'?-x:x)/.216+.5);v=clamp((z+.42)/.84)}
          if(kind==='ski'){u=clamp(x/.13+.5);v=clamp((z+.92)/1.695)}
          if(kind==='snood'){u=clamp(.5+x*4);v=clamp((-y-.018)*5.85)}
          if(kind==='helmet'){u=clamp(x/.24+.5);v=clamp((.17-y)/.23)}
          if(kind==='tube'){u=clamp(x/.16+.5);v=clamp(y/.30)}
          if(kind==='frame'){u=clamp(.5+x*.55+z*.63);v=clamp((y+.04)*.95)}
          if(kind==='ski'&&normal.getY(i)<-.15){
            // Colour the running base without splitting rings along their normals.
            if(normal.getY(i)<-.62)color.setXYZ(i,.29,.35,.36);
          }
          const w=kind==='jacket'?rect[2]/2:rect[2];
          uv.setXY(i,(rect[0]+3+u*(w-6))/W,1-(rect[1]+3+v*(rect[3]-6))/H);
          const finish=kind==='snood'?-1:kind==='skin'?-2:kind==='bay'?-4:rect===fibres?-3:kind==='jacket'?w/W:isCloth&&role!=='armBand'?-1:0;
          pbr.setXYZW(i,rough,metalness,emission,finish);
        }
      }
      position.needsUpdate=color.needsUpdate=uv.needsUpdate=pbr.needsUpdate=true;
    }
    function setGhost(opacity,atmosphere){
      if(!ghost){
        ghost=true;material.transparent=true;material.depthWrite=false;material.polygonOffset=true;
        material.polygonOffsetFactor=material.polygonOffsetUnits=-1;
        material.emissive.setHex(0x87c4c4);material.emissiveIntensity=.16;material.needsUpdate=true;
        atmosphere?.applyMaterial?.(material);
      }
      material.opacity=opacity;
    }
    function setAtmosphere(info){day.value=clamp(info.daylight??1)**2;sky.value.copy(info.fogColor).lerp(info.skyColor,.32)}
    apply(defaults);
    return {material,apply,setGhost,setAtmosphere,setFittingLighting(strength){fittingBounce.value=clamp(strength||0)}};
  }
  scope.ValleyWardrobeMaterials={bind,defaults};
})(globalThis);
