/* Exterior alpine relief. Only the skirt outside the skiable valley is drawn.
   The two southern divides use separate reaches of the bundled USGS San Juan DEM. */
(() => {
  'use strict';
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function fade(a,b,x){const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
  const lerp=(a,b,t)=>a+(b-a)*t;
  function coordinates(breaks){
    const values=[breaks[0][0]];
    for(let i=1;i<breaks.length;i++){
      const [end,count]=breaks[i],start=breaks[i-1][0];
      for(let j=1;j<=count;j++)values.push(lerp(start,end,j/count));
    }
    return values;
  }
  function create(T,terrain,scene,atmosphere){
    const dem=globalThis.RidgeRelief;
    if(!dem)return;
    const northEdge=terrain.maxZ??terrain.max;
    const survey=(u,v)=>dem.height(clamp(u,.015,.985),clamp(v,.015,.985));
    function south(x,d){
      const cross=x/3600;
      const midDEM=survey(.506+cross+.037*Math.sin(d*.0014),.20+d/1120);
      const saddle=Math.exp(-(((x+400)/475)**2));
      const middle=(midDEM-2510)*.408-18-136*saddle;
      const rearDEM=survey(.51-cross*.96-.057*Math.sin(d*.0018),.217+Math.max(0,d-610)/1610+cross*.13);
      // The saddle under the westward evening sun opens between separate, surveyed summits.
      const rear=(rearDEM-2380)*.51+86-288*saddle;
      return lerp(middle,rear,fade(670,1060,d))-530*fade(1750,2380,d);
    }
    function eastWest(z,d,sign){
      const h=survey(.47+sign*z/4150+.05*Math.sin(d*.0017),(sign>0?.19:.27)+d/(sign>0?1850:1510));
      return (h-2470)*(sign>0?.44:.53)+130+115*fade(-400,960,z)-410*fade(1530,2210,d);
    }
    function north(x,d){
      const h=survey(.49+x/4300,.28+d/1720);
      return (h-2530)*.47+360-260*fade(1050,1740,d);
    }
    function height(x,z){
      const dx=Math.max(0,Math.abs(x)-1000),ds=Math.max(0,-z-1000),dn=Math.max(0,z-northEdge);
      const outside=Math.max(dx,ds,dn);
      const seam=terrain.getHeight(clamp(x,-1000,1000),clamp(z,-1000,northEdge));
      if(!outside)return seam-.16;
      const wx=dx*dx,ws=ds*ds,wn=dn*dn;
      const h=(wx*eastWest(z,dx,Math.sign(x))+ws*south(x,ds)+wn*north(x,dn))/(wx+ws+wn);
      return lerp(seam-.16,Math.max(-90,h),fade(0,238,outside));
    }
    const xs=coordinates([[-3340],[-1000,34],[-969,1],[969,90],[1000,1],[3340,34]]);
    const zs=coordinates([[-3370],[-1000,94],[-969,1],[northEdge-31,100],[northEdge,1],[northEdge+1870,23]]);
    const nx=xs.length,count=nx*zs.length,positions=new Float32Array(count*3),normals=new Float32Array(count*3),concavity=new Float32Array(count);
    const cells=[];
    for(let j=0;j<zs.length;j++)for(let i=0;i<nx;i++){
      const n=j*nx+i,x=xs[i],z=zs[j],p=n*3;
      positions[p]=x;positions[p+2]=z;
      if(Math.abs(x)<968&&z> -968&&z<northEdge-32)continue;
      const y=height(x,z),step=12,l=height(x-step,z),r=height(x+step,z),f=height(x,z-step),b=height(x,z+step);
      positions[p+1]=y;
      const dx=(r-l)/(2*step),dz=(b-f)/(2*step),inv=1/Math.hypot(dx,1,dz);
      normals[p]=-dx*inv;normals[p+1]=inv;normals[p+2]=-dz*inv;
      concavity[n]=clamp(((l+r+f+b)*.25-y)/step,-.75,.75);
    }
    for(let j=0;j<zs.length-1;j++)for(let i=0;i<nx-1;i++){
      if(xs[i]>=-969&&xs[i+1]<=969&&zs[j]>=-969&&zs[j+1]<=northEdge-31)continue;
      const a=j*nx+i,d=a+nx,b=a+1,c=d+1;
      if((i+j)&1)cells.push(a,d,b,b,d,c);else cells.push(a,c,b,a,d,c);
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.BufferAttribute(positions,3));geometry.setAttribute('normal',new T.BufferAttribute(normals,3));
    geometry.setAttribute('gully',new T.BufferAttribute(concavity,1));
    geometry.setIndex(new T.Uint16BufferAttribute(cells,1));geometry.computeBoundingSphere();
    const material=new T.MeshStandardMaterial({color:0xffffff,roughness:.89,metalness:0});
    material.customProgramCacheKey=()=>'usgs-folded-divides-2';
    material.onBeforeCompile=shader=>{
      shader.vertexShader='attribute float gully;varying float drainage;varying vec3 mountainPos,mountainNormal;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        drainage=gully;mountainPos=position;mountainNormal=normal;`);
      shader.fragmentShader=`varying float drainage;varying vec3 mountainPos,mountainNormal;
        float alpineHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+19.19);return fract((q.x+q.y)*q.z);}
        float alpineNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(alpineHash(i),alpineHash(i+vec2(1,0)),f.x),mix(alpineHash(i+vec2(0,1)),alpineHash(i+1.),f.x),f.y);}
        `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
          vec3 n=normalize(mountainNormal);
          vec2 rockUV=vec2(mountainPos.x*.71+mountainPos.z*.55,mountainPos.y);
          float coarse=alpineNoise(rockUV*.014),broken=alpineNoise(rockUV*.073+coarse*2.);
          float bed=sin(mountainPos.y*.23+rockUV.x*.031+coarse*6.+broken)*.5+.5;
          float deposit=n.y+.17*drainage+.073*n.z+.024*n.x+.087*(coarse-.50)+.044*(broken-.5);
          float snow=smoothstep(.67,.90,deposit);
          float wall=mountainPos.y*.0014;
          vec3 stone=mix(vec3(.081,.089,.106),vec3(.235,.230,.238),.62*coarse+.38*broken);
          float longFold=mountainPos.y*.24+rockUV.x*.065+5.*sin(rockUV.x*.020+mountainPos.y*.011)+4.*coarse;
          float smallFold=longFold*3.6+.85*sin(rockUV.x*.28);
          float aa1=1.-smoothstep(.45,2.9,fwidth(longFold)),aa2=1.-smoothstep(.45,2.9,fwidth(smallFold));
          float dike=rockUV.x*.094-mountainPos.y*.081+broken*2.4;
          stone*=1.-.23*smoothstep(.77,.96,bed)-.22*aa1*smoothstep(.60,1.,cos(longFold))
            -.14*aa2*smoothstep(.62,1.,cos(smallFold))-.12*smoothstep(.76,1.,cos(dike));
          vec3 ice=mix(vec3(.60,.70,.79),vec3(.83,.875,.90),.15+.56*coarse+.29*smoothstep(.12,1.,wall));
          diffuseColor.rgb*=mix(stone,ice,snow);`).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
          vec3 ridges=vec3(.19,.95,.15)*(aa1*.45*sin(longFold)+aa2*.22*sin(smallFold))
            +vec3(.47,-.65,.36)*.16*sin(dike);
          normal=normalize(normal-mat3(viewMatrix)*(ridges-n*dot(n,ridges))*(1.-snow));`);
    };
    atmosphere.applyMaterial(material,true);
    const mesh=new T.Mesh(geometry,material);mesh.name='圣胡安外山 · 双重分水岭';mesh.receiveShadow=false;mesh.castShadow=false;scene.add(mesh);
    return mesh;
  }
  globalThis.ValleyRanges={create};
})();
