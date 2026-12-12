// A working resort at the foot of the valley. All street signs, glazing and
// printed matter share one local atlas, with a separate dusk response per pane.
(() => {
  'use strict';
  const pi=Math.PI,tau=2*pi;
  const asphalt='#4b5050',iron='#34494b',bronze='#98735a',ivory='#eee0bd';
  const oldFloor=z=>22.8+.008*(z+800);
  function printShop(T,random){
    const sheet=document.createElement('canvas'),ctx=sheet.getContext('2d');
    sheet.width=sheet.height=2048;
    const tiles={};let i=0;
    function tile(name,paint){
      const x=i%4*512,y=Math.floor(i/4)*256;i++;
      if(y>=sheet.height)throw Error('Town atlas full');
      ctx.save();ctx.translate(x,y);ctx.beginPath();ctx.rect(0,0,512,256);ctx.clip();paint();
      ctx.restore();tiles[name]=[(x+4)/2048,1-(y+252)/2048,(x+508)/2048,1-(y+4)/2048];
    }
    const ink=(fill,x,y,w,h)=>{ctx.fillStyle=fill;ctx.fillRect(x,y,w,h)};
    function label(text,x,y,color,font,size=476){
      ctx.fillStyle=color;ctx.font=font;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,x,y,size);
    }
    // Glazing has separate muntins, drapes, suspended lights, shelf stock and
    // a cool reflection of the opposite roofline. Only occupied bays light up.
    for(let k=0;k<8;k++)tile('window'+k,()=>{
      const glass=ctx.createLinearGradient(0,0,0,256),warm=k<4;
      glass.addColorStop(0,warm?'#443024':'#283d47');glass.addColorStop(.56,warm?'#c59665':'#567780');
      glass.addColorStop(1,warm?'#584234':'#1e343a');ink(glass,0,0,512,256);
      for(let x=-5;x<512;x+=25){
        const y=random()*52+95;
        ink('#2f394077',x,y,26,256-y);
      }
      if(k===0||k===4){
        for(let x=0;x<512;x+=14)ink(x%28?'#e3ba7a83':'#f4dab697',x,0,14,256);
        ink('#43403688',0,168,512,7);
      }else{
        for(let j=0;j<4;j++){
          const x=j*144+37,drop=38+random()*30;
          ink('#212930',x,0,2,drop);ink('#39322e',x-21,drop,42,14);
          ink(warm?'#ffeaba':'#aac6c8',x-18,drop+12,36,6);
          for(let r=0;r<2;r++){
            const y=161+48*r;
            for(let u=0;u<8;u++)ink(['#dac584','#9d5335','#734337','#b3b398','#193d41'][Math.floor(random()*5)],
              x-31+u*13,y,9+random()*3,-9-random()*23);
            ink('#283433',x-39,y,126,7);
          }
        }
      }
      for(let i=0;i<3;i++){
        const x=random()*520-30;
        ctx.fillStyle='#caf0ff19';ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+38,0);ctx.lineTo(x-126,256);ctx.lineTo(x-185,256);ctx.fill();
      }
      ink('#172a30',0,0,512,13);ink('#172a30',0,243,512,13);
      for(let j=0;j<=4;j++)ink('#213339',j*128-5,0,10,256);
      ink('#253131',0,64,512,8);ink('#afaea1',0,64,512,2);
      if(k===3||k===7)for(let y=0;y<128;y+=9)ink('#d6d5c567',0,y,512,6);
    });
    tile('clock',()=>{
      ink('#1c3436',0,0,512,256);ctx.scale(2,1);ctx.translate(128,128);
      const ring=(r,c)=>{ctx.beginPath();ctx.arc(0,0,r,0,tau);ctx.fillStyle=c;ctx.fill()};
      ring(122,'#bd905e');ring(117,'#333a36');ring(110,'#fff2cf');
      for(let k=0;k<60;k++){ink('#27343a',k%5?-1:-3,-105,k%5?2:6,k%5?7:20);ctx.rotate(tau/60)}
      ctx.rotate(.96);ink('#27343a',-5,-62,10,72);ctx.rotate(-2.21);ink('#27343a',-3,-90,6,101);ring(9,'#963b28');
    });
    tile('brick',()=>{
      for(let y=0;y<256;y+=16)for(let x=-30;x<512;x+=60){
        const left=x+(y%32?0:30);
        ink('hsl(19,25%,'+(39+random()*10)+'%)',left,y,60,16);
        ink('#bda98d',left,y,60,1);ink('#938679',left,y,1,16);
      }
    });
    tile('shutter',()=>{
      ink('#536963',0,0,512,256);
      for(let i=0;i<256;i+=8){ink('#394441',0,i,512,2);ink('#84938b',0,i+2,512,1)}
      ctx.rotate(-.08);label('SUESHIN',233,132,'#e3d2a4','italic 900 82px system-ui');
      label('RIDING COMPANY',235,191,'#ecc36b','700 27px system-ui');
    });
    tile('poster',()=>{
      ink('#dfc48f',0,0,512,256);ink('#cf613a',8,8,496,240);
      ctx.beginPath();ctx.arc(350,83,55,0,tau);ctx.fillStyle='#f2cd88';ctx.fill();
      for(const [x,y] of [[286,81],[138,136],[390,120]]){
        ctx.fillStyle='#193e42';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-154,255);ctx.lineTo(x+114,255);ctx.fill();
      }
      label('ALPINE',133,53,ivory,'900 58px system-ui',225);label('OPEN  12.24',234,211,ivory,'900 58px system-ui');
    });
    tile('terminal',()=>{
      ink('#1d3e42',0,0,512,256);
      label('SUESHIN',256,94,'#fff0d3','850 138px system-ui',440);
      label('THE OLD MILL   /   EST. 1912',256,190,'#e3b478','650 43px system-ui',441);
      ink('#d3a571',12,15,488,5);ink('#d3a571',12,236,488,5);
    });
    const signs=[
      ['station','雪 谷 站','VALLEY  TERMINAL    /    01','#1a4042'],
      ['mill','木  作  社','SUESHIN   /   BOARD WORKS','#804132'],
      ['cafe','山 风 咖 啡','MOUNTAIN   ROASTERS','#924331'],
      ['hotel','落 差 旅 店','FALLLINE   LODGE','#2a4142'],
      ['bike','林 道 车 行','TRAIL   /   CYCLES','#23443e'],
      ['bakery','谷  仓','BAKERY    EST. 1975','#af522e'],
      ['market','东 埠 集 市','QUAYSIDE   MARKET','#275666'],
      ['lodge','林 海 公 寓','EVERGREEN   COURT','#6b5940'],
      ['tram','雪谷站   ⇄   东埠','S01   /   LOCAL SHUTTLE','#1c3434'],
      ['tracks','往  雪  冠  峰','↑   SUMMIT   TRANSFER','#334846'],
      ['store','峰 顶 雪 具','RIDGE   /   OUTFITTERS','#785837'],
      ['tea','山 谷 茶 室','PINE   &   TEA','#32584a']
    ];
    for(const [id,name,sub,fill] of signs)tile(id,()=>{
      ink(fill,0,0,512,256);
      ctx.strokeStyle='#e5be83';ctx.lineWidth=4;ctx.strokeRect(10,11,492,234);
      label(name,256,98,'#fff4cc','750 108px "PingFang SC",system-ui',425);
      label(sub,256,197,'#efc988','650 37px system-ui',411);
    });
    tile('bulb',()=>ink('#ffe8af',0,0,512,256));
    tile('taillight',()=>ink('#fa4d23',0,0,512,256));
    const map=new T.CanvasTexture(sheet);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    return {tiles,map};
  }

  function create(T,terrain,scene,atmosphere,relief){
    const district=new T.Group();district.name='雪谷站 · 锯木场旧街与东埠';
    scene.add(district);
    let seed=114781;
    const rand=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
    const surface=(x,z)=>terrain.getHeight(x,z)+relief(x,z);
    const atlas=printShop(T,rand),night={value:0};
    const surfaces=atmosphere.applyMaterial(new T.MeshStandardMaterial({roughness:.78,metalness:.04}));
    // PBR for the larger surfaces. Small trim stays in the single colour batch.
    const brick=ValleyArchitecture.surface(T,atmosphere,'brick',3.2);
    const lime=ValleyArchitecture.surface(T,atmosphere,'concrete_wall_004',3.9);
    const larch=ValleyArchitecture.surface(T,atmosphere,'weathered_plank_siding',3.1);
    const slate=ValleyArchitecture.surface(T,atmosphere,'grey_roof_tiles',3.3);
    const signage=new T.MeshStandardMaterial({map:atlas.map,roughness:.61});
    signage.onBeforeCompile=program=>{
      program.uniforms.townNight=night;
      program.vertexShader='attribute float occupied; varying float interior;\n'+program.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n interior=occupied;');
      program.fragmentShader=program.fragmentShader.replace('#include <opaque_fragment>',`
        if(vMapUv.y>.75){
          vec2 pane=fract(vMapUv*vec2(4.,8.));
          vec3 reflectDir=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
          vec2 edge=abs(pane-.5);
          float glazing=(1.-smoothstep(.451,.484,max(edge.x,edge.y)));
          float sky=smoothstep(.012,.21,reflectDir.y-.07*sin(reflectDir.z*16.+reflectDir.x*37.));
          vec3 env=mix(vec3(.037,.041,.039),skyRim*.24+skyTop*.08,sky);
          float inside=smoothstep(.25,.84,interior)*townNight;
          outgoingLight=mix(outgoingLight,outgoingLight*mix(.44,1.,inside)+env*(1.-.79*townNight),glazing);
        }
        #include <opaque_fragment>`);
      program.fragmentShader='uniform float townNight; varying float interior;\n'+program.fragmentShader.replace('#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*interior*(.17+townNight*2.24);');
    };
    signage.customProgramCacheKey=()=>'town-shopfront';atmosphere.applyMaterial(signage);
    // Render static structures and each moving vehicle with identical batches.
    const cube=new T.BoxGeometry(),pipe=new T.CylinderGeometry(1,1,1,8);
    const o=new T.Object3D(),normal=new T.Vector3(),Y=new T.Vector3(0,1,0),color=new T.Color();
    function batch(parent){
      const groups=new Map(),positions=[],tex=[],occ=[],index=[];
      function save(g,c,surface=surfaces){
        if(!groups.has(surface))groups.set(surface,new Map());
        const family=groups.get(surface);

        if(!family.has(g))family.set(g,[]);
        o.updateMatrix();family.get(g).push(o.matrix.clone(),c);
      }
      function box(c,x,y,z,w,h,d,ry=0,rx=0,rz=0,skin){
        o.position.set(x,y,z);o.rotation.set(rx,ry,rz,'YXZ');o.scale.set(w,h,d);save(cube,c,skin);
      }
      function rod(c,r,x,y,z,a,b,d){
        normal.set(a-x,b-y,d-z);const length=normal.length();
        o.position.set((x+a)/2,(y+b)/2,(z+d)/2);o.scale.set(r,length,r);
        o.quaternion.setFromUnitVectors(Y,normal.normalize());save(pipe,c);
      }
      function panel(id,x,y,z,w,h,yaw=0,lit=0){
        const [u0,v0,u1,v1]=atlas.tiles[id],i=positions.length/3;
        const dx=Math.cos(yaw)*w*.5,dz=-Math.sin(yaw)*w*.5;
        positions.push(x-dx,y-h/2,z-dz,x+dx,y-h/2,z+dz,x+dx,y+h/2,z+dz,x-dx,y+h/2,z-dz);
        index.push(i,i+1,i+2,i,i+2,i+3);
        tex.push(u0,v0,u1,v0,u1,v1,u0,v1);occ.push(lit,lit,lit,lit);
      }
      function finish(){
        for(const [material,family] of groups)for(const [g,items] of family){
          const mesh=new T.InstancedMesh(g,material,items.length/2);
          for(let i=0;i<items.length;i+=2){mesh.setMatrixAt(i/2,items[i]);mesh.setColorAt(i/2,color.set(items[i+1]))}
          mesh.castShadow=mesh.receiveShadow=true;mesh.computeBoundingSphere();parent.add(mesh);
        }
        const g=new T.BufferGeometry();
        g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(tex,2));
        g.setAttribute('occupied',new T.Float32BufferAttribute(occ,1));g.setIndex(index);g.computeVertexNormals();
        const m=new T.Mesh(g,signage);m.receiveShadow=true;parent.add(m);
      }
      return {box,rod,panel,finish};
    }
    const street=batch(district),{box,rod,panel}=street;
    const litPool=[],lights=[];
    function windowBay(x,y,z,w,h,yaw,live=rand()>.48){
      const k=Math.floor(rand()*4)+(live?0:4);
      panel('window'+k,x,y,z,w,h,yaw,live?.35+rand()*.57:.08);
    }
    function shop(id,x,y,z,w,yaw,tint){
      const c=Math.cos(yaw),s=Math.sin(yaw),X=(u,v)=>x+c*u+s*v,Z=(u,v)=>z-s*u+c*v;
      const beam=(paint,u,h,v,width,height,depth,tilt=0)=>box(paint,X(u,v),y+h,Z(u,v),width,height,depth,yaw,tilt);
      beam(iron,0,1.76,.18,w,3.5,.37);
      beam('#a49076',0,.14,.31,w+.6,.32,1.12);
      const wing=(w-2.38)/2;
      for(const side of [-1,1]){
        const u=side*(1+wing*.5);
        windowBay(X(u,.4),y+1.50,Z(u,.4),wing,2.04,yaw,true);
        beam(bronze,u,.45,.44,wing+.1,.23,.18);
        beam(iron,side*(w*.5-.09),1.60,.48,.22,3.25,.29);
        beam(ivory,side*(w*.5-.09),2.39,.54,.24,.11,.26);
        beam(bronze,side*.81,1.58,.43,.15,2.61,.17);
        beam(ivory,side*.18,1.47,.49,.033,.51,.055);
      }
      windowBay(X(0,.38),y+1.55,Z(0,.38),1.48,2.48,yaw,true);
      const front=Math.min(5.42,w-.35);
      beam(tint,0,3.84,.21,w+.16,1.53,.44);panel(id,X(0,.46),y+3.86,Z(0,.46),front,1.45,yaw,1);
      for(let i=0;i<13;i++){
        const u=(i-6)*w/13;
        beam(i%2?ivory:tint,u,2.91,1.15,w/13+.002,.10,1.66,.25);
        beam(i%2?ivory:tint,u,2.63,1.94,w/13+.003,.22,.08);
      }
      for(const side of [-1,1]){
        const u=side*(w/2-.3);
        rod(iron,.038,X(u,.5),y+1.86,Z(u,.5),X(u,1.84),y+2.59,Z(u,1.84));
      }
      panel('bulb',X(0,.51),y+2.55,Z(0,.51),w*.70,.047,yaw,1.5);
      litPool.push([X(0,2.25),y+.018,Z(0,2.25),w*1.65,8.1,yaw]);
      lights.push([X(0,1.98),y+2.53,Z(0,1.98),w*1.92,4.5,yaw]);
    }
    const fronts=['tea','market','hotel','store','bakery','cafe','bike','lodge'];
    function residence(b,k){
      const {x,z,w,d,h,base:y}=b,tint=['#d2b381','#8e6250','#d8d0b5','#a39e7d','#ba895f','#739493'][k%6];
      const step=Math.ceil(h/3.38),gable=k%3!==0,south=z>-725;
      box('#796f64',x,y-3,z,w+.27,7.5,d+.24);
      const facade=[lime,brick,lime,larch,brick,lime][k%6];
      box(facade===brick?'#fff5e7':facade===larch?'#ffe5d0':tint,x,y+h/2,z,w,h,d,0,0,0,facade);
      // Sills, corner pilasters and gutters are geometric, so they occlude glass.
      for(const side of [-1,1]){
        for(const end of [-1,1]){
          const edge=x+side*(w*.5-.26),depth=z+end*(d*.5+.09);
          box(iron,edge,y+h*.50,depth,.102,h,.14);
          for(let n=0;n<step;n++)box('#807864',edge,y+(n+.27)*h/step,depth,.142,.071,.19);
        }
        box('#463e32',x,y+h-.13,z+side*(d/2+.33),w+.91,.16,.22);
      }
      for(let i=1;i<=step;i++)box(i===step?iron:'#b8aa90',x,y+i*h/step-.20,z,w+.36,i===step?.4:.15,d+.36);
      for(const side of [-1,1]){
        const face=side===1?0:pi,cutback=x< -50||z< -900&&x<100;
        for(let i=1;i<step;i++){
          const yy=y+(i+.46)*h/step;
          const bays=Math.max(2,Math.round(w/4.35));
          for(let j=0;j<bays;j++){
            const xx=x+((j+.5)/bays-.5)*w,zz=z+side*(d*.5+.051);
            const frameWidth=w/bays*.68;
            windowBay(xx,yy,zz,frameWidth,1.77,face);
            box('#a29882',xx,yy-.93,zz+side*.08,frameWidth+.21,.129,.38);
            box(iron,xx,yy+.93,zz+side*.04,frameWidth+.12,.094,.25);
            for(const edge of [-1,1])box(iron,xx+edge*frameWidth/2,yy,zz,.089,1.82,.16);
            if((j+k)%3===0&&!cutback){
              box(iron,xx,yy-.99,zz+side*.36,w/bays*.86,.19,.9);
              box(iron,xx,yy-.21,zz+side*.73,w/bays*.85,.07,.09);
              for(let l=-2;l<=2;l++)box(iron,xx+l*w/bays*.20,yy-.58,zz+side*.73,.055,.76,.06);
            }
          }
          for(let j=0;j<3;j++)windowBay(x+side*(w*.5+.042),yy,z+(j-1)*d*.30,d*.21,1.74,side*pi/2);
        }
        if(gable){
          const angle=.34;
          box(k%2?'#c0d2c7':'#f2c6ac',x,y+h+d*.25*Math.tan(angle),z+side*d*.25,w+1.42,.29,d*.5/Math.cos(angle)+1.06,0,side*angle,0,slate);
          for(let l=0;l<5;l++){
            const run=(l+1.04)*d*.1;
            box(tint,x,y+h+(d*.5-run)*Math.tan(angle)*.5-.14,z+side*run,w-.15,(d*.5-run)*Math.tan(angle)+.2,d*.1005);
          }
        }
      }
      if(!gable){
        box('#4d5b57',x,y+h+.10,z,w+.92,.27,d+.92);
        box('#897f72',x+w*.24,y+h+1.11,z,w*.32,2.18,d*.61);
      }
      const stack=y+h+(gable?d*.16:0);
      box('#996b54',x-w*.26,stack+.25,z-1,1.16,3.6,1.28);
      box(iron,x-w*.26,stack+2.09,z-1,1.4,.19,1.43);
      if(x< -50||z< -900&&x<100)return;
      const face=south?pi:0,zz=z+(south?-1:1)*d*.5;
      const which=k===5?'market':fronts[k%fronts.length];
      shop(which,x,y,zz,Math.min(10,w-1),face,k%2?'#30504e':'#914637');
      for(const side of [-1,1])if(w>=16){
        const xx=x+side*(w*.25+2.53);
        panel('shutter',xx,y+1.45,zz+(south?-.04:.04),w*.5-5.68,2.9,face);
      }
    }
    terrain.park.townLots.forEach(residence);
    // Reuse the old sawmill footprints. The offset clock, loading arcade and
    // canopy are visible directly from the starting line of the skate course.
    const depot=oldFloor(-878),clockX=24;
    box('#fff7e7',clockX,depot+10,-873,7.8,21.4,7.9,0,0,0,brick);
    for(const side of [-1,1]){
      const x=clockX+side*3.6;
      box('#cdb691',x,depot+10.4,-869.1,.51,20.8,.56);
      for(let j=0;j<4;j++)windowBay(x-side*1.30,depot+5.84+j*2.20,-868.91,1.83,1.52,0,j%2===1);
      panel('clock',clockX+side*3.97,depot+17.5,-873,4.16,4.16,side*pi*.5,.87);
    }
    for(const h of [3.7,14.75,20.25])box(ivory,clockX,depot+h,-873,8.45,.33,8.62);
    for(const side of [-1,1])panel('clock',clockX,depot+17.5,-873+side*4.09,4.31,4.31,side===1?0:pi,.93);
    // Steep hipped copper cap with a zinc lantern and finial.
    const roof=new T.CylinderGeometry(1.3,6.88,5,4);roof.rotateY(pi*.25);
    const cap=new T.Mesh(roof,atmosphere.applyMaterial(new T.MeshStandardMaterial({color:0x45605a,metalness:.29,roughness:.61})));
    cap.position.set(clockX,depot+23.16,-873);cap.castShadow=cap.receiveShadow=true;district.add(cap);
    box(iron,clockX,depot+26.2,-873,1.5,1.38,1.5);panel('bulb',clockX,depot+26.2,-872.233,1.15,.93,0,1.27);
    box(iron,clockX,depot+26.96,-873,2.3,.25,2.3);rod(iron,.071,clockX,depot+26.9,-873,clockX,depot+30.1,-873);
    box(iron,clockX,depot+3.63,-868.37,8.35,1.92,.4);panel('station',clockX,depot+3.64,-868.11,8.2,1.79,0,1.2);
    for(let i=0;i<7;i++){
      const x=-4.5+i*4;
      windowBay(x,depot+2.02,-869.79,3.68,3.62,0,true);
      if(i<6)box(iron,x,depot+2.1,-866.44,.17,4.3,.2);
      box('#cda879',x-1.91,depot+2.32,-869.7,.22,4.47,.35);
    }
    for(let i=0;i<10;i++)windowBay(-5.5+i*2.62,depot+6.06,-869.74,2.43,2.04,0,i%3===0);
    for(let i=0;i<9;i++){
      const x=-5+i*3.09,rise=5.13-Math.abs(x-13)*.26;
      box(iron,x,depot+10.5+.5*rise,-869.83,.18,rise,.24);
      rod(iron,.051,x,depot+10.41,-869.68,x+1.54,depot+10.37+rise,-869.68);
    }
    box(iron,6.6,depot+9.1,-869.64,16.8,3.6,.39);
    panel('terminal',6.6,depot+9.1,-869.4,16.54,3.37,0,.89);
    for(const side of [-1,1])windowBay(clockX+side*1.41,depot+1.33,-868.69,2.63,2.57,0,true);
    box('#4a635d',6,depot+4.62,-867.97,26,.25,4.82,0,.052);
    box('#d6b188',6,depot+4.37,-865.55,26,.24,.16);
    panel('bulb',6,depot+4.27,-865.46,25.74,.062,0,1.42);
    for(const [x,y,z,w,name,paint,yaw] of [
      [-30,oldFloor(-748),-757,9,'mill','#88462b',pi*.5],
      [-30,oldFloor(-748),-739,9,'store','#415853',pi*.5],
      [-31,oldFloor(-796),-785,11,'bike','#315250',pi*.5],
      [-31,oldFloor(-796),-807,10,'bakery','#a54a30',pi*.5],
      [61,oldFloor(-869),-861,13,'cafe','#994430',0],
      [77.5,oldFloor(-869),-861,12,'tea','#2f5549',0],
      [110,oldFloor(-759),-749,8,'hotel','#61382c',-pi*.5]
    ])shop(name,x,y,z,w,yaw,paint);
    panel('poster',35.98,oldFloor(-729)+1.27,-729,3.02,1.52,-pi/2,.21);
    for(let i=0;i<10;i++)windowBay(54.5+3.63*i,oldFloor(-869)+5.86,-860.91,3.06,1.59,0,i%4===0);
    // Hanging street signs and planted pavement tables at the roasters.
    for(const x of [56,68,80,85]){
      const y=surface(x,-859.92);
      rod(iron,.05,x,y,-859.44,x,y+.74,-859.44);
      rod(bronze,.45,x,y+.74,-859.44,x,y+.8,-859.44);
      for(const side of [-1,1]){
        const chair=x+side*.73;
        box('#875738',chair,y+.45,-859.48,.42,.064,.46);
        box('#875738',chair+side*.20,y+.71,-859.48,.053,.53,.42);
        for(const offset of [-.16,.16])rod(iron,.024,chair,y,-859.48+offset,chair,y+.46,-859.48+offset);
      }
    }
    panel('poster',-28.7,oldFloor(-748)+1.47,-748,4.1,1.99,pi/2,.21);
    box(iron,-28.8,oldFloor(-748)+1.47,-748,.12,2.18,4.28);
    panel('poster',109.91,oldFloor(-759)+1.51,-769,5.2,2.3,-pi/2,.22);
    // Road grooves, crossings, painted lane edges and kerbstones. Tilt the
    // pavement by the same 0.8% as the old station approach.
    const roadZ=-854;
    function road(x,z,w,d,count){
      const y=surface(x,z);
      box(asphalt,x,y+.002,z,w,.041,d,0,-.008);
      for(const side of [-1,1]){
        const zz=z+side*(d/2-.46);
        box('#ddd4ab',x,y+.033+.008*(zz-z),zz,w-.7,.015,.12);
        if(z===roadZ&&side===-1)box('#a9a699',x,y+.066+.008*(zz-z),zz-.56,w,.21,.36);
      }
      for(let xx=x-w/2+4;xx<x+w/2-2;xx+=5)box('#dec275',xx,y+.04,z,2.64,.012,.094);
      for(let j=0;j<count;j++)for(let k=0;k<8;k++){
        const zz=z+1.13*(k-3.5);
        box('#e8d7b1',x-w*.24+j*w*.49,y+.052+.008*(zz-z),zz,3.7,.014,.65);
      }
    }
    road(40,roadZ,116,10.7,2);
    // The east promenade lies on a separate flat terrace.
    const eastY=surface(233,-897);
    box(asphalt,230,eastY,-897,161,.043,9,0,-.008);
    for(let i=0;i<31;i++)box('#d2b579',154+i*5,eastY+.04,-897,2,.012,.12);
    for(const side of [-1,1])box(ivory,230,eastY+.036+.031*side,-897+side*4,158,.011,.13);
    for(let i=0;i<8;i++)box(ivory,210,eastY+.048+.008*(i-3.5),-897+i-3.5,5,.01,.59);
    // Slim cable runs connect salvaged timber poles and pendant lamps, with
    // the streetlights' pools rising as the sun sets rather than extra lights.
    function line(ax,az,bx,bz,n,height){
      for(let i=0;i<=n;i++){
        const x=ax+(bx-ax)*i/n,z=az+(bz-az)*i/n,y=surface(x,z),top=y+height;
        rod('#665042',.118,x,y,z,x,top,z);box(iron,x,top-.45,z,.15,.13,2.6);
        const sign=i%2===0?1:-1;
        rod(iron,.061,x,top-2.56,z,x+sign*1.5,top-1.82,z);
        box(iron,x+sign*1.55,top-1.85,z,1.19,.18,.56);
        panel('bulb',x+sign*1.55,top-1.93,z+.29,.92,.094,0,2.4);
        litPool.push([x+sign*1.55,y+.03,z,11,9,0]);
        lights.push([x+sign*1.55,top-2.02,z+.36,3.9,3.9,0]);
        if(i===n)continue;
        const dx=(bx-ax)/n,dz=(bz-az)/n,dy=surface(x+dx,z+dz)-y;
        for(const v of [-1,1]){
          const Y=t=>top+dy*t-.32-(v===1?3.56:4.82)*t*(1-t);
          for(let j=0;j<8;j++){
            const a=j/8,b=a+.125;
            rod('#282e32',.018,x+dx*a,Y(a),z+dz*a+v,x+dx*b,Y(b),z+dz*b+v);
          }
        }
      }
    }
    line(-16,-862,92,-862,5,8.4);line(143,-903,306,-903,7,7.86);
    line(-19,-766,-19,-822,3,7.5);
    // Boarding shelters, with painted route headers and cast-iron benches.
    function shelter(x,z){
      const y=surface(x,z);
      for(const side of [-1,1])box(iron,x+side*3.26,y+1.53,z,.14,3.06,.14);
      box('#34605d',x,y+3.11,z+.38,7.45,.23,2.53,0,-.14);
      box(bronze,x,y+.45,z+.29,6.39,.17,.51);
      box(iron,x,y+2.68,z+.31,5.9,.68,.11);
      panel('tram',x,y+2.66,z+.385,5.79,.74,0,1.13);
      panel('poster',x+2.26,y+1.44,z+.32,1.61,1.26,0,.31);
    }
    shelter(42,-862);shelter(185,-903);
    // A line of slender poplars in raised corten tree beds breaks up the apron.
    const crowns=[];
    function poplar(x,z){
      const y=surface(x,z),h=5+rand()*3.38;
      box('#95705a',x,y+.17,z,2.21,.43,2.12);box('#4b493a',x,y+.39,z,2.02,.045,1.94);
      rod('#644838',.112,x,y,z,x,y+h*.85,z);
      const amber=rand()<.55;
      for(let j=0;j<11;j++){
        const t=j/11,a=2.4*j,r=(.35+rand()*.53)*(1-t*.66);
        const xx=x+Math.sin(a)*r,zz=z+Math.cos(a)*r;
        const ny=y+h*(.5+.51*t);
        rod('#604739',.041,x,ny-1.27,z,xx,ny,zz);
        o.position.set(xx,ny,zz);o.rotation.set(.23*rand(),a,.13*rand());
        o.scale.set(.54+rand()*.42,1.09+rand()*.69,.53+rand()*.53);o.updateMatrix();
        crowns.push([o.matrix.clone(),new T.Color().setHSL(amber?.065+rand()*.046:.193+rand()*.08,.58,.41+rand()*.17+t*.12)]);
      }
    }
    for(const p of [[-18,-758],[-16,-780],[-20,-811],[-10,-842],[24,-822],[37,-794],[87,-836],[95,-849],[95,-744],[82,-726],[104,-716],
      [29,-862],[49,-862],[89,-862],[153,-888],[190,-887],[246,-888],[265,-888],[298,-885],[241,-788],[266,-747],[139,-762],[137,-776],[134,-783]])poplar(...p);
    // Small, irregular leaf clusters face in several directions around the
    // branch tips. Cutout silhouettes are batched even at street level.
    const leaves=document.createElement('canvas');leaves.width=leaves.height=192;
    const brush=leaves.getContext('2d');
    for(let k=0;k<690;k++){
      const a=rand()*tau,r=Math.sqrt(rand())*(67+11*Math.cos(a*7));
      const x=96+Math.cos(a)*r,y=93+Math.sin(a)*r;
      const value=Math.round(103+rand()*100+31*(1-y/175)+14*Math.sin(x/14));
      brush.fillStyle='rgb('+value+','+value+','+value+')';
      brush.beginPath();brush.ellipse(x,y,4+rand()*7,2.2+rand()*2.6,a+1.8*rand(),0,tau);brush.fill();
    }
    const leafMap=new T.CanvasTexture(leaves);leafMap.colorSpace=T.SRGBColorSpace;
    const leafMaterial=new T.MeshStandardMaterial({map:leafMap,alphaTest:.48,side:T.DoubleSide,roughness:1});
    leafMaterial.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\n normal*=faceDirection;');
    };
    leafMaterial.customProgramCacheKey=()=>'mill-larches';atmosphere.applyMaterial(leafMaterial);
    const trees=new T.InstancedMesh(new T.PlaneGeometry(1,1),leafMaterial,crowns.length*5);
    crowns.forEach(([matrix,tint],i)=>{
      matrix.decompose(o.position,o.quaternion,o.scale);o.scale.multiplyScalar(2.09);
      for(let j=0;j<5;j++){
        o.rotation.set(-.23-rand(),i*.45+j*tau/5,rand()-.5,'YXZ');o.updateMatrix();
        trees.setMatrixAt(i*5+j,o.matrix);trees.setColorAt(i*5+j,tint);
      }
    });
    trees.castShadow=trees.receiveShadow=true;trees.computeBoundingSphere();district.add(trees);
    street.finish();
    // On the perimeter slopes use crossed, tapered silhouettes from the shared
    // conifer atlas. The groves skirt the lofts rather than poking through roofs.
    const cp=[],uv=[],normals=[],indices=[];
    function pine(x,z){
      if(x< -128||x>398||z>-651||z< -998)return;
      if(terrain.park.townLots.some(b=>Math.abs(x-b.x)<b.w*.5+2.8&&Math.abs(z-b.z)<b.d*.5+2.8))return;
      const y=surface(x,z)-.54,h=5+rand()*11,w=h*(.21+rand()*.10),a=rand()*tau;
      const index=Math.floor(rand()*4),tx=index%2,ty=Math.floor(index/2);
      for(let k=0;k<2;k++){
        const u=Math.sin(a+pi*k*.5),v=Math.cos(a+pi*k*.5),n=cp.length/3;
        for(const [f,r] of [[0,.55],[.20,1],[.54,.83],[1,.16]])for(const side of [-1,1]){
          cp.push(x+side*w*r*u,y+f*h,z+side*w*r*v);
          normals.push(.51*side*u,.86,.51*side*v);uv.push((tx+.5+side*.489*r)*.5,(ty+f*.989+.006)*.5);
        }
        for(let i=n;i<n+6;i+=2)indices.push(i,i+1,i+3,i,i+3,i+2);
      }
    }
    for(let k=0;k<163;k++){
      const x=rand()*510-127,z=(x>128?-943:-910)-rand()*85;
      for(let j=0;j<14;j++)pine(x+rand()*29-15,z+rand()*20-11);
    }
    for(let i=0;i<422;i++)pine(i%2?338+rand()*60:-127+rand()*53,-734-rand()*209);
    const forest=new T.BufferGeometry();
    forest.setAttribute('position',new T.Float32BufferAttribute(cp,3));forest.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    forest.setAttribute('uv',new T.Float32BufferAttribute(uv,2));forest.setIndex(indices);
    const cMat=new T.MeshStandardMaterial({map:ValleyForestAtlas.texture(T),alphaTest:.38,side:T.DoubleSide,roughness:.98});
    cMat.onBeforeCompile=p=>{
      p.fragmentShader=p.fragmentShader.replace('#include <map_fragment>',
        '#include <map_fragment>\n diffuseColor.rgb=vec3(.017,.040,.029)*(.24+min(1.,diffuseColor.g)*1.15);')
        .replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal*=faceDirection;');
    };
    cMat.customProgramCacheKey=()=>'station-pines';atmosphere.applyMaterial(cMat);
    district.add(new T.Mesh(forest,cMat));
    // Passenger shuttle on a continuous, rounded turnaround, slowing to a
    // full stop at the two shelters. Travel time is owned by the scene clock.
    function shuttle(paint,centre,z,radius){
      const van=new T.Group(),{box,rod,panel,finish}=batch(van);
      van.name='雪谷站环行接驳车';district.add(van);
      box('#262d31',0,.58,0,6.9,.51,2.07);
      box(paint,0,1.01,0,7.18,.91,2.29);
      box('#ede2c5',-.08,1.97,0,7.02,1.47,2.25);
      box('#2a4143',-.10,2.08,0,7.01,1.11,2.27);
      box('#efe5c9',-.13,2.76,0,7.19,.21,2.33);
      box('#919b95',-.91,2.96,0,2.61,.24,1.75);
      box('#3b5056',3.429,2.03,0,.091,1.26,2.28,0,0,.145);
      box('#343d3d',3.61,.66,0,.24,.22,2.32);
      box('#785038',3.59,.96,0,.06,.17,.71);
      box(iron,3.60,1.19,0,.07,.27,1.01);
      for(const side of [-1,1]){
        panel('window5',-.12,2.09,side*1.143,6.67,.94,side===1?0:pi,.82);
        for(let i=0;i<7;i++)box('#354141',-3.49+i*1.14,2.07,side*1.159,.07,1.13,.057);
        box(ivory,0,1.24,side*1.16,7.14,.082,.04);
        box('#e2b666',0,1.14,side*1.15,7.14,.062,.04);
        box('#262d30',2.44,1.69,side*1.176,1.19,2.16,.045);
        for(let j=0;j<2;j++)box('#3e595e',2.17+j*.54,1.76,side*1.21,.443,1.83,.05);
        panel('tram',-.24,1.32,side*1.216,2.73,.55,side===1?0:pi,.59);
        rod(iron,.031,3.17,2.58,side*1.15,3.27,2.55,side*1.42);
        box(iron,3.31,2.39,side*1.43,.16,.34,.15);
        panel('bulb',3.608,1.07,side*.83,.47,.19,pi*.5,2.3);
        panel('taillight',-3.625,1.02,side*.95,.19,.48,-pi*.5,1.45);
        for(const x of [-2.38,1.73]){
          rod('#212427',.445,x,.458,side*.90,x,.458,side*1.19);
          rod('#989d97',.261,x,.458,side*1.18,x,.458,side*1.211);
          rod(iron,.14,x,.458,side*1.20,x,.458,side*1.23);
        }
      }
      box(iron,3.47,2.56,0,.19,.36,1.85);panel('tram',3.574,2.56,0,1.75,.31,pi*.5,.73);
      panel('window5',-3.62,2.04,0,1.83,.93,-pi*.5,.41);
      finish();
      // A closed stadium curve and smooth acceleration avoid endpoint pops.
      const arc=2.68,half=2*radius+pi*arc,leg=half/5.15;
      function drive(t){
        const lap=(t+1.0)%(2*leg+8),d=(lap<4?0:(lap-4)/(leg*2));
        const f=Math.min(1,d),s=2*half*(f*f*(3-2*f));
        const u=(s+radius)%(2*half),other=u>=half,run=other?u-half:u,sign=other?-1:1;
        const turn=Math.max(0,run-2*radius)/arc;
        const x=centre+sign*(-radius+Math.min(run,2*radius)+arc*Math.sin(turn)),zz=z-sign*arc*Math.cos(turn);
        van.position.set(x,surface(x,zz)+.027,zz);van.rotation.y=-(other?pi+turn:turn);
      }
      return drive;
    }
    const westBus=shuttle('#287574',40,roadZ,48),eastBus=shuttle('#ad4e2b',200,-897,42);

    // Articulated commuters use a single instanced skin, including hats, shoes
    // and a messenger bag. Every path stays on the pavement clear of ride lines.
    const people=[
      [-25,-759,-25,-736],[-26,-804,-26,-781],[-24,-739,-24,-751],[-14,-778,-14,-793],
      [102,-783,102,-767],[102,-740,102,-752],[37,-863,54,-863],[48,-860.4,40,-860.4],
      [4,-864,24,-864],[28,-864.5,12,-864.5],[54,-845,76,-845],[66,-846,55,-846],
      [175,-904,195,-904],[189,-902.6,176,-902.6],[204,-887,233,-887],[269,-887,298,-887],
      [-3,-718,-3,-742],[-4,-744,-4,-727],[19,-746,19,-764],[20,-768,20,-741],
      [283,-885,277,-885],[197,-801,215,-801],[146,-804,162,-804],[252,-803,252,-825]
    ].map(([x,z,u,v],i)=>({x,z,dx:u-x,dz:v-z,length:Math.hypot(x-u,z-v),
      start:rand()*100,speed:1+rand()*.41,shirt:['#b05631','#305660','#354441','#c89037','#813949','#8c8979'][i%6],
      height:.87+rand()*.22,cap:rand()>.42?'#ba633b':'#21333a'}));
    const limb=new T.SphereGeometry(1,8,6);
    const figures=new T.InstancedMesh(limb,surfaces,people.length*20);
    figures.name='站前往来旅客';figures.castShadow=figures.receiveShadow=true;
    figures.boundingSphere=new T.Sphere(new T.Vector3(130,23,-818),230);
    figures.instanceMatrix.setUsage(T.DynamicDrawUsage);district.add(figures);
    let painting=true;
    function walkers(time){
      let index=0;
      for(const p of people){
        const len=p.length,a=(time*p.speed+p.start)%(2*len+4),back=a>=len+2;
        const dist=a%(len+2),t=Math.min(len,dist)/len,progress=back?1-t:t;
        const yaw=Math.atan2(p.dx,p.dz)+(back?pi:0)+pi*Math.min(1,Math.max(0,(dist-len-.67)/1.33));
        const c=Math.cos(yaw),s=Math.sin(yaw),k=p.height;
        const x=p.x+p.dx*progress,z=p.z+p.dz*progress,y=surface(x,z)+.021;
        const pace=2*pi*Math.min(len,dist)/1.44;
        const swing=Math.sin(pace)*Math.min(1,Math.max(0,(len-dist)*4),dist*4);
        const bob=.029*Math.abs(swing);
        function piece(tint,u,dy,f,w,h,d,tilt=0){
          o.position.set(x+(u*c+f*s)*k,y+dy*k,z+(f*c-u*s)*k);
          o.rotation.set(tilt,yaw,0,'YXZ');o.scale.set(k*w,k*h,k*d);o.updateMatrix();
          figures.setMatrixAt(index,o.matrix);if(painting)figures.setColorAt(index,color.set(tint));index++;
        }
        piece('#22313a',0,.91+bob,0,.175,.17,.137);
        piece(p.shirt,0,1.2+bob,.015,.209,.382,.165,.05);
        piece('#68513e',0,1.19+bob,-.151,.174,.271,.105);
        piece('#b88965',0,1.64+bob,.028,.111,.145,.115);
        piece(p.cap,0,1.727+bob,.025,.13,.105,.146);
        piece('#252b28',0,1.48+bob,.012,.124,.088,.132);
        for(const side of [-1,1]){
          const step=swing*side,raise=Math.max(0,Math.cos(pace)*side)*Math.abs(swing)*.15;
          piece('#262e35',side*.082,.694+bob,.105*step,.09,.263,.095,-.47*step);
          piece('#28343b',side*.082,.309+raise,.259*step-.064,.063,.243,.076,-.30*step+.19);
          piece('#332d2b',side*.082,.083+raise,.335*step-.038,.086,.071,.147);
          piece(p.shirt,side*.206,1.30+bob,-.063*step,.078,.208,.084,.43*step);
          piece(p.shirt,side*.218,1.015+bob,.051-.201*step,.061,.155,.068,.46*step-.35);
          piece('#473e37',side*.218,.878+bob,.116-.27*step,.05,.083,.063);
        }
      }
      figures.count=index;figures.instanceMatrix.needsUpdate=true;painting=false;
    }
    walkers(0);
    // Soft pools are projected onto the two shallow street grades. They cost
    // one transparent batch and don't increase the real-time light count.
    const lightCanvas=document.createElement('canvas');lightCanvas.width=lightCanvas.height=128;
    const lc=lightCanvas.getContext('2d'),g=lc.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'#fff3be');g.addColorStop(.31,'#ffc18788');g.addColorStop(1,'#eea16a00');
    lc.fillStyle=g;lc.fillRect(0,0,128,128);
    const lightTex=new T.CanvasTexture(lightCanvas);lightTex.colorSpace=T.SRGBColorSpace;
    const lm=new T.MeshBasicMaterial({map:lightTex,transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity:0});
    const pools=new T.InstancedMesh(new T.PlaneGeometry(),lm,litPool.length+lights.length);
    litPool.forEach(([x,y,z,width,depth,yaw],i)=>{
      o.position.set(x,surface(x,z)+.062,z);o.rotation.set(-pi*.5-.008,0,yaw,'XYZ');
      o.scale.set(width,depth,1);o.updateMatrix();pools.setMatrixAt(i,o.matrix);
    });
    lights.forEach(([x,y,z,width,depth,yaw],i)=>{
      o.position.set(x,y,z);o.rotation.set(0,yaw,0,'YXZ');
      o.scale.set(width,depth,1);o.updateMatrix();pools.setMatrixAt(i+litPool.length,o.matrix);
    });
    pools.computeBoundingSphere();district.add(pools);
    let time=0;
    function update(s,dt){
      time+=dt;night.value=atmosphere.info.night+atmosphere.info.warmth*.26;
      lm.opacity=night.value*.37;
      const nearby=s.position.z<15&&Math.abs(s.position.x-145)<850;
      pools.visible=nearby&&lm.opacity>.001;
      figures.visible=nearby;
      if(nearby)walkers(time);
      westBus(time);eastBus(time);
    }
    return {update};
  }
  globalThis.ValleyTown={create};
})();
