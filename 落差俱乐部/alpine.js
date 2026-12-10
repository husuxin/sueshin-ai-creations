/* Winter terrain and individually built conifer boughs for Fallline Club. */
(function () {
  'use strict';
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
  const random=(i,j)=>{const n=Math.sin(i*127.13+j*307.19)*43758.5453;return n-Math.floor(n);};
  const tau=2*Math.PI;

  function massif(T,material) {
    const relief=window.RidgeRelief;
    if(!relief)return null;
    // Look north down the central drainage. Trail and ski village occupy an
    // original foreground. The large ridges on both sides are sampled in 2D.
    const altitude=(x,forward)=>{
      const u=clamp(.401+x/1120,0,1);
      const v=clamp(.726-forward/1080,0,1);
      const survey=(relief.height(u,v)-3190)*.112;
      const radius=Math.abs(x-9*Math.sin(forward*.019));
      const fore=-.152*forward-8+Math.max(0,radius-30)*.39;
      const fill=Math.max(smooth(65,180,radius),smooth(142,250,forward));
      let terrain=fore+(survey-fore)*fill;
      // Beyond the survey's low northern basin, a compressed second reach of
      // the same measured crest makes the distant skyline visible through the pass.
      if(forward>400){
        const farV=clamp(.26+(forward-400)/520,0,.98);
        const far=(relief.height(clamp(.41+x/1770,0,1),farV)-3190)*.062-25;
        terrain=Math.max(terrain,far*smooth(400,480,forward)-70*(1-smooth(400,480,forward)));
      }
      const near=Math.hypot(x,forward);
      if(near<112)terrain=Math.min(terrain,-.15*forward-5+(Math.max(0,near-57)*.11));
      return terrain;
    };
    // An indexed grid shares slope, snow retention, and haze across every facet.
    const nx=254,nz=177,dx=5.6,dz=5.5,originX=-nx*dx/2,originD=-235;
    const coordinates=new Float32Array((nx+1)*(nz+1)*3),slopes=new Float32Array(coordinates.length),normals=new Float32Array(coordinates.length),colors=new Float32Array(coordinates.length);
    const index=new Uint16Array(nx*nz*6),normal=new T.Vector3(),sun=new T.Vector3(-.58,.66,.35).normalize();
    const rock=new T.Color('#647581'),snow=new T.Color('#eff6f7'),mixed=new T.Color();
    const slot=(i,j)=>(j*(nx+1)+i)*3;
    for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
      const n=slot(i,j),x=originX+i*dx+(random(i,j)-.5)*1.5,forward=originD+j*dz+(random(j,i+17)-.5)*1.1;
      coordinates[n]=x;coordinates[n+1]=altitude(x,forward);coordinates[n+2]=-forward;
    }
    for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
      const n=slot(i,j),x=coordinates[n],y=coordinates[n+1],z=coordinates[n+2];
      const l=coordinates[slot(Math.max(0,i-1),j)+1],r=coordinates[slot(Math.min(nx,i+1),j)+1];
      const down=coordinates[slot(i,Math.max(0,j-1))+1],up=coordinates[slot(i,Math.min(nz,j+1))+1];
      normal.set(-(r-l)/(2*dx),1,(up-down)/(2*dz)).normalize();
      const concave=clamp(((l+r+down+up)/4-y)*.20,-.25,.25);
      const cover=clamp(.49+(normal.y-.68)*1.56+normal.x*.12+concave+smooth(0,112,y)*.12,0,1);
      const lit=clamp(.12+normal.dot(sun)*.91,.04,1);
      const haze=clamp(.09+smooth(130,700,Math.hypot(x,z))*.40+.035*smooth(45,-38,y),.075,.58);
      slopes[n]=cover;slopes[n+1]=lit;slopes[n+2]=haze;normals[n]=normal.x;normals[n+1]=normal.y;normals[n+2]=normal.z;
      mixed.copy(rock).lerp(snow,cover);
      colors[n]=mixed.r;colors[n+1]=mixed.g;colors[n+2]=mixed.b;
      if(i<nx&&j<nz){
        const a=j*(nx+1)+i,b=a+1,c=a+nx+2,d=c-1,slot=(j*nx+i)*6,odd=(i+j)%2;
        index[slot]=a;index[slot+1]=b;index[slot+2]=odd?d:c;index[slot+3]=odd?b:a;index[slot+4]=c;index[slot+5]=d;
      }
    }
    const mesh=new T.BufferGeometry();
    mesh.setAttribute('position',new T.BufferAttribute(coordinates,3));mesh.setAttribute('color',new T.BufferAttribute(colors,3));
    mesh.setAttribute('normal',new T.BufferAttribute(normals,3));mesh.setAttribute('ridgeSurface',new T.BufferAttribute(slopes,3));mesh.setIndex(new T.BufferAttribute(index,1));
    const range=new T.Mesh(mesh,material);range.frustumCulled=false;return range;
  }

  // Each tile is one branch, with a visible stem, secondary forks and individual
  // snowy needle clusters. Curved cards radiate in real 3D around every trunk.
  function branchAtlas(T){
    if(window.RidgeAlpineMaps)return RidgeAlpineMaps.texture(T,'branch');
    const c=document.createElement('canvas');c.width=c.height=512;const ctx=c.getContext('2d');
    ctx.lineCap='round';ctx.lineJoin='round';
    for(let variant=0;variant<4;variant++){
      ctx.save();ctx.translate((variant%2)*256,Math.floor(variant/2)*256);
      let rng=103+variant*97;
      const rand=()=>{rng=(Math.imul(1664525,rng)+1013904223)>>>0;return rng/4294967296;};
      const knots=[],lines=[];
      const xAt=t=>128+Math.sin(t*5+variant)*5*Math.sin(t*Math.PI);
      const yAt=t=>245-226*t;
      const stroke=(a,b,w,col)=>{ctx.strokeStyle=col;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();};
      for(let i=0;i<31;i++){
        const t=.035+i/33;
        for(const side of [-1,1]){
          const tt=clamp(t+rand()*.028,0,1);
          const span=(14+86*Math.pow(Math.sin(tt*Math.PI),.63))*(1-tt*.43)*(.70+rand()*.37);
          const base=[xAt(tt),yAt(tt)],tip=[base[0]+side*span,base[1]-10-36*rand()];
          const bend=[base[0]+side*span*.47,base[1]-2-10*rand()];
          stroke(base,bend,4.0,'#354842');stroke(bend,tip,2.1,'#3c544b');
          for(let j=1;j<=11;j++){
            const u=j/12, start=[(1-u)*(1-u)*base[0]+2*u*(1-u)*bend[0]+u*u*tip[0],(1-u)*(1-u)*base[1]+2*u*(1-u)*bend[1]+u*u*tip[1]];
            const len=(7+rand()*11)*(1-u*.58),end=[start[0]+side*(5+len*.39),start[1]-len];
            lines.push([start,end,side,j%3]);
            if(j>2&&j<9&&rand()>.15)knots.push([start[0],start[1],4+rand()*5.8,1.4+rand()*2.5,side]);
          }
        }
      }
      const green=['#284a40','#3a5b4c','#48675b'];
      // Dense inner sprays carry the branch volume even after its finest needles mip out.
      for(const [a,b,side,k] of lines){
        const spread=2.4+rand()*3.6,xx=(a[0]+b[0])*.5,yy=(a[1]+b[1])*.5;
        ctx.fillStyle=green[k];ctx.beginPath();ctx.moveTo(a[0]-spread*.35,a[1]+1);
        ctx.lineTo(xx-side*spread,yy+spread*.40);ctx.lineTo(b[0],b[1]-2);
        ctx.lineTo(xx+side*spread*.8,yy-spread*.24);ctx.lineTo(a[0]+spread*.38,a[1]+1);ctx.fill();
      }
      for(const [a,b,side,k] of lines){
        stroke(a,b,2.2,green[k]);
        for(let j=0;j<3;j++){
          const t=.24*j,xx=a[0]+(b[0]-a[0])*t,yy=a[1]+(b[1]-a[1])*t;
          stroke([xx,yy],[xx+side*(3+rand()*4),yy-3-rand()*5],.95,'#506f62');
        }
      }
      for(const [x,y,w,h,side] of knots){
        if(rand()<.15+variant*.04)continue;
        ctx.fillStyle=rand()<.5?'#a9c6d2':'#c4d6dd';
        ctx.beginPath();ctx.ellipse(x,y,w,h,side*-.39,0,tau);ctx.fill();
        ctx.fillStyle=rand()<.7?'#e1ebea':'#f3f2e7';ctx.beginPath();ctx.ellipse(x-.3,y-.74,w*.77,h*.67,side*-.37,0,tau);ctx.fill();
      }
      ctx.restore();
    }
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex;
  }
  function conifer(bark,leaves,p,h,seed){
    const [x,y,z]=p,tiltX=(random(seed,6)-.5)*h*.085,tiltZ=(random(seed,59)-.5)*h*.09;
    bark.rod([x,y-.16,z],[x+tiltX,y+h,z+tiltZ],h*.022,'#716958',5,h*.006);
    const phase=random(seed,31)*tau,slender=.78+random(seed,24)*.39,levels=h>6.8?8:6;
    function leaf(a,b,c,uvA,uvB,uvC,k) {
      leaves.xyz.push(...a,...b,...c);leaves.uv.push(...uvA,...uvB,...uvC);
      for(let i=0;i<3;i++)leaves.rgb.push(k,k,k);
    }
    for(let level=0;level<levels;level++){
      const u=level/(levels-1),rh=.14+.79*u;
      const boughs=level<levels-2?8:6;
      for(let j=0;j<boughs;j++){
        const theta=phase+level*1.93+tau*j/boughs+(random(seed+j,level)-.5)*.35;
        const radius=h*(.275*Math.pow(1-u*.88,.74))*(.77+.36*random(seed+level,j))*slender;
        const ht=y+h*(rh+.052*(random(seed+j,level+67)-.5)),bx=x+tiltX*rh,bz=z+tiltZ*rh;
        const dx=Math.cos(theta),dz=Math.sin(theta),sideX=-dz,sideZ=dx;
        const drop=h*(.056+.075*(1-u))* (.66+.58*random(seed+level*9,j+2));
        const tilt=(random(seed+level,j+3)-.5)*.30,wide=radius*(.48+.16*random(seed+j,level+8));
        const corners=(out,height,ww)=>[-1,1].map(sign=>[bx+dx*radius*out+sign*sideX*ww,ht+height+sign*ww*tilt,bz+dz*radius*out+sign*sideZ*ww]);
        const base=corners(.0,.03*h,wide*.68),middle=corners(.57,.018*h,wide),tip=corners(1,-drop,wide*.83);
        const tile=(seed+j+level*3)%4,tx=tile%2,ty=1-Math.floor(tile/2);
        const uv=(s,t)=>[(tx+.01+s*.98)*.5,(ty+.01+t*.98)*.5];
        const illuminated=clamp(.80+.24*(-dx*.6-dz*.5)+u*.11,.66,1.1);
        leaf(base[0],base[1],middle[1],uv(0,0),uv(1,0),uv(1,.55),illuminated);leaf(base[0],middle[1],middle[0],uv(0,0),uv(1,.55),uv(0,.55),illuminated);
        leaf(middle[0],middle[1],tip[1],uv(0,.55),uv(1,.55),uv(1,1),illuminated);leaf(middle[0],tip[1],tip[0],uv(0,.55),uv(1,1),uv(0,1),illuminated);
      }
    }
  }
  function snowTexture(T,wild) {
    if(window.RidgeAlpineMaps)return RidgeAlpineMaps.texture(T,wild?'powder':'piste');
    const cv=document.createElement('canvas');cv.width=512;cv.height=768;
    const ctx=cv.getContext('2d'),pic=ctx.createImageData(cv.width,cv.height),buf=pic.data;
    const lattice=new Float32Array(64*64);
    for(let a=0;a<64;a++)for(let b=0;b<64;b++)lattice[a+b*64]=random(a+101,b+49);
    const field=(x,y,nx,ny)=>{
      const x0=Math.floor(x),y0=Math.floor(y),u=x-x0,v=y-y0,ux=u*u*(3-2*u),vy=v*v*(3-2*v);
      const at=(xx,yy)=>lattice[((xx%nx+nx)%nx)+((yy%ny+ny)%ny)*64];
      return (at(x0,y0)*(1-ux)+at(x0+1,y0)*ux)*(1-vy)+(at(x0,y0+1)*(1-ux)+at(x0+1,y0+1)*ux)*vy;
    };
    let k=0,grain=72117;
    for(let y=0;y<cv.height;y++)for(let x=0;x<cv.width;x++){
      const u=x/512,v=y/768,edge=wild?1:smooth(.42,.99,Math.abs(u*2-1));
      const drift=field(u*5,v*7,5,7),grainfield=field(u*25,v*43,25,43), small=field(u*37,v*59,37,59);
      grain=(Math.imul(grain,1664525)+1013904223)>>>0;
      const micro=grain/4294967296,sastrugi=.5+.5*Math.sin(tau*(u*7+v*10+drift*.65+grainfield*.19));
      const cord=(1-edge)*smooth(.38,.75,drift)*(.5+.5*Math.sin(tau*u*137+drift*1.3));
      const trough=(1-drift)*4.8+Math.pow(sastrugi,5)*(.31+edge*.69)*(6+small*13)+(1-grainfield)*3.3+cord*2.5;
      const c=253-trough+(micro-.52)*3.4;
      buf[k++]=Math.round(c-trough*.17);buf[k++]=Math.round(c);buf[k++]=Math.round(Math.min(255,c+trough*.18));buf[k++]=255;
    }
    ctx.putImageData(pic,0,0);ctx.lineCap='round';
    for(let i=0;i<(wild?880:420);i++){
      const u=random(i,44),v=random(i,25),weight=wild?1:smooth(.39,1,Math.abs(u*2-1));
      if(random(i,92)>weight*.71+.24)continue;
      const xx=u*512,yy=v*768,len=3+random(i,45)*18,dy=len*(.18+.25*random(i,34));
      ctx.strokeStyle='rgba(119,154,171,'+(.05+weight*.11)+')';ctx.lineWidth=.6+weight*.6;
      ctx.beginPath();ctx.moveTo(xx,yy);ctx.quadraticCurveTo(xx+len*.50,yy-dy*.3,xx+len,yy-dy);ctx.stroke();
      ctx.strokeStyle='rgba(255,255,255,.79)';ctx.beginPath();ctx.moveTo(xx,yy+1.2);ctx.lineTo(xx+len*.8,yy-dy*.7+1.2);ctx.stroke();
    }
    const tex=new T.CanvasTexture(cv);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex;
  }
  function snowSurface(T,sunDirection){
    // A periodic packed relief field describes wind ripples, granular normals
    // and isolated facets. Hardware mipmaps integrate the subpixel crystals.
    const size=128,heights=new Float32Array(size*size),packed=new Uint8Array(size*size*4);
    const grain=new Float32Array(size*size);
    let seed=483215;
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const i=y*size+x,u=x*tau/size,v=y*tau/size;
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;grain[i]=seed/4294967296;
      const warp=.78*Math.sin(u+2*v)+.63*Math.sin(2*u-v)+.25*Math.cos(3*u+2*v);
      const curl=Math.sin(3*u+7*v+warp*1.9);
      heights[i]=.30*Math.sin(u+v*2)+.24*Math.cos(2*u-v*3)+.34*Math.pow(.5+.5*curl,4)+.13*Math.sin(8*u+13*v+3*warp);
    }
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const i=y*size+x,k=i*4,near=(xx,yy)=>((yy+size)%size)*size+(xx+size)%size;
      const dx=heights[near(x+1,y)]-heights[near(x-1,y)],dy=heights[near(x,y+1)]-heights[near(x,y-1)];
      packed[k]=clamp(128+dx*236,0,255);packed[k+1]=clamp(128+dy*218,0,255);
      const fleck=grain[i]>.968?1:grain[near(x-1,y)]>.979?.47:grain[i]*.27;
      packed[k+2]=Math.round(fleck*255);packed[k+3]=clamp(125+heights[i]*106,0,255);
    }
    const map=new T.DataTexture(packed,size,size,T.RGBAFormat);
    map.wrapS=map.wrapT=T.RepeatWrapping;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;map.anisotropy=4;map.needsUpdate=true;
    const weatherLight={value:1},tone={value:new T.Color(1,.96,.87)};
    function bind(material,wild){
      const earlier=material.onBeforeCompile,priorKey=material.customProgramCacheKey();
      material.extensions={...material.extensions,derivatives:true};
      material.customProgramCacheKey=()=>priorKey+'|alpine-optics-1/'+Number(wild);
      material.onBeforeCompile=function(shader,renderer){
        earlier.call(this,shader,renderer);
        Object.assign(shader.uniforms,{snowRelief:{value:map},snowSun:{value:sunDirection},snowDirect:weatherLight,snowGlintColor:tone});
        shader.vertexShader='varying vec2 snowMetres;varying vec3 snowPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\nsnowMetres=vec2((uv.x-.5)*16.,uv.y*23.);snowPos=(modelMatrix*vec4(transformed,1.)).xyz;');
        shader.fragmentShader=`varying vec2 snowMetres;varying vec3 snowPos;
          uniform sampler2D snowRelief;uniform vec3 snowSun;uniform float snowDirect;uniform vec3 snowGlintColor;
          `+shader.fragmentShader.replace('#include <alphamap_fragment>',`
          #include <alphamap_fragment>
          vec3 snowView=normalize(cameraPosition-snowPos);
          float distanceSnow=length(cameraPosition-snowPos);
          float nearBand=1.-smoothstep(12.,48.,distanceSnow);
          if(nearBand>.002){
            float shoulder=${wild?'1.':'smoothstep(4.1,8.4,abs(snowMetres.x)+.40*sin(snowMetres.y*.41))'};
            vec2 snowCoord=vec2(snowMetres.x+.24*snowMetres.y,snowMetres.y-.12*snowMetres.x);
            vec4 broad=texture2D(snowRelief,snowCoord*vec2(.19,.145));
            vec4 fineSnow=texture2D(snowRelief,snowCoord*vec2(.51,.73)+vec2(.13,.27));
            vec3 topNormal=normalize(cross(dFdx(snowPos),dFdy(snowPos)));
            if(topNormal.y<0.)topNormal=-topNormal;
            float pixelWidth=max(fwidth(snowMetres.x),fwidth(snowMetres.y));
            float groomPhase=snowMetres.x*104.72+.65*broad.a+.22*sin(snowMetres.y*.83);
            float groom=sin(groomPhase)*(1.-smoothstep(.014,.050,pixelWidth))*(1.-shoulder)*(.11+.86*smoothstep(.24,.78,broad.a));
            vec2 tilt=(broad.rg-.5)*(.38+.47*shoulder)+(fineSnow.rg-.5)*(.13+.17*shoulder);
            tilt.x+=groom*.12;
            vec3 normal=normalize(topNormal+vec3(-tilt.x,0.,tilt.y));
            float relief=dot(normal,snowSun)-dot(topNormal,snowSun);
            float drift=(broad.a-.51)*(.025+.086*shoulder);
            float hollow=max(0.,-relief)*nearBand*snowDirect;
            diffuseColor.rgb*=1.+nearBand*(drift+relief*(.55+.18*shoulder)*snowDirect);
            diffuseColor.rgb+=vec3(-.028,.005,.028)*hollow;
            vec3 halfRay=normalize(snowSun+snowView);
            vec3 crystal=normalize(normal+vec3(fineSnow.r-.5,0.,.5-fineSnow.g)*1.94);
            float facing=pow(max(0.,dot(crystal,halfRay)),24.);
            float fleck=smoothstep(.33,.81,fineSnow.b)*(1.-smoothstep(.015,.065,pixelWidth));
            float granule=fleck*nearBand*snowDirect*(.030+.66*facing);
            float sheen=pow(max(0.,dot(normal,halfRay)),21.)*(.032+.13*(1.-shoulder))*(.34+.74*broad.a);
            float incidence=clamp(dot(diffuseColor.rgb,vec3(.25,.58,.17)),0.,1.);
            diffuseColor.rgb+=snowGlintColor*incidence*(granule+nearBand*snowDirect*sheen);
          }`);
      };
      material.needsUpdate=true;
    }
    function update(v){
      const weather=v.weather==='snowfall'?.22:v.weather==='flurry'?.57:v.weather==='inversion'?.63:1;
      weatherLight.value=weather*(v.light==='night'?.38:v.light==='bluehour'?.63:1);
      tone.value.set(v.light==='sunset'?'#ffd5a1':v.light==='night'?'#b6d9ff':v.light==='bluehour'?'#c4d8fa':'#fff5dd');
    }
    return {bind,update,dispose:()=>map.dispose()};
  }
  window.RidgeAlpine={massif,branchAtlas,conifer,snowTexture,snowSurface};
})();
