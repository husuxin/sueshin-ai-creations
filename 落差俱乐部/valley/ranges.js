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
      const cross=x/6100;
      const midDEM=survey(.51+cross+.033*Math.sin(d*.0014),.24+d/1920);
      const saddle=Math.exp(-(((x+400)/475)**2));
      const middle=(midDEM-2510)*.33+20-115*saddle;
      const rearDEM=survey(.52-cross*.92-.044*Math.sin(d*.0018),.264+Math.max(0,d-575)/2260+cross*.18);
      // The saddle under the westward evening sun opens between separate, surveyed summits.
      const rear=(rearDEM-2380)*.395+214-227*saddle;
      return lerp(middle,rear,fade(760,1270,d))-530*fade(1750,2380,d);
    }
    function eastWest(z,d,sign){
      // Centre the DEM on the extended north-south valley. The old sampling
      // window ran off the edge of the survey and extruded its final column.
      const u=.49+sign*(z-940)/6620+.052*Math.sin(d*.0017);
      const v=(sign>0?.145:.206)+d/(sign>0?2740:2560);
      const h=survey(u,v);
      return (h-2470)*(sign>0?.335:.390)+151+234*fade(-400,1840,z)-410*fade(1810,2330,d);
    }
    function north(x,d){
      const h=survey(.49+x/6330,.28+d/2440);
      return (h-2530)*.37+489-260*fade(1050,1740,d);
    }
    function height(x,z){
      const dx=Math.max(0,Math.abs(x)-1000),ds=Math.max(0,-z-1000),dn=Math.max(0,z-northEdge);
      const outside=Math.max(dx,ds,dn);
      const seam=terrain.getHeight(clamp(x,-1000,1000),clamp(z,-1000,northEdge));
      if(!outside)return seam-.16-.58*Math.min(31,1000-Math.abs(x),z+1000,northEdge-z);
      const wx=dx*dx,ws=ds*ds,wn=dn*dn;
      const h=(wx*eastWest(z,dx,Math.sign(x))+ws*south(x,ds)+wn*north(x,dn))/(wx+ws+wn);
      // Recover narrow ribs below the broad divisional scale by sampling
      // the Laplacian of another reach of the survey. Fade it at the seam.
      const u=.51+.39*Math.sin(.00067*x+.0003*z),v=.49+.43*Math.sin(.00086*z-.0003*x);
      const detail=survey(u,v)-.25*(survey(u-.012,v)+survey(u+.012,v)+survey(u,v-.018)+survey(u,v+.018));
      const rib=clamp(.38*detail,-32,27)*fade(130,480,h);
      return lerp(seam-.16,Math.max(-90,h+rib),fade(0,238,outside));
    }
    // Bias the mesh density towards visible ridge crests, keeping all
    // exterior and transition vertices addressable by 16-bit indices.
    const xs=coordinates([[-3340],[-1600,40],[-1000,20],[-969,1],[969,90],[1000,1],[1600,20],[3340,40]]);
    const zs=coordinates([[-3370],[-1660,57],[-1000,31],[-969,1],[northEdge-31,145],[northEdge,1],[northEdge+1870,42]]);
    const nx=xs.length,count=nx*zs.length,positions=new Float32Array(count*3),normals=new Float32Array(count*3),concavity=new Float32Array(count);
    const cells=[];
    for(let j=0;j<zs.length;j++)for(let i=0;i<nx;i++){
      const n=j*nx+i,x=xs[i],z=zs[j],p=n*3;
      positions[p]=x;positions[p+2]=z;
      if(Math.abs(x)<968&&z> -968&&z<northEdge-32)continue;
      positions[p+1]=height(x,z);
    }
    // Derive each normal from the same samples used by the displayed surface.
    // The outer ring has variable spacing, especially at the transition apron.
    for(let j=0;j<zs.length;j++)for(let i=0;i<nx;i++){
      const x=xs[i],z=zs[j],n=j*nx+i,p=n*3;
      if(Math.abs(x)<1000&&z> -1000&&z<northEdge){normals[p+1]=1;continue}
      const ix0=Math.max(0,i-1),ix1=Math.min(nx-1,i+1);
      const iz0=Math.max(0,j-1),iz1=Math.min(zs.length-1,j+1);
      const y=positions[p+1];
      const l=positions[(j*nx+ix0)*3+1],r=positions[(j*nx+ix1)*3+1];
      const f=positions[(iz0*nx+i)*3+1],b=positions[(iz1*nx+i)*3+1];
      const spanX=xs[ix1]-xs[ix0],spanZ=zs[iz1]-zs[iz0];
      const dx=(r-l)/spanX,dz=(b-f)/spanZ,inv=1/Math.hypot(dx,1,dz);
      normals[p]=-dx*inv;normals[p+1]=inv;normals[p+2]=-dz*inv;
      concavity[n]=clamp((l+r-2*y)/spanX+(f+b-2*y)/spanZ,-1,1);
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
    const diffuse=ParkScans.texture(T,'rock-diff'),relief=ParkScans.texture(T,'rock-nor');
    material.customProgramCacheKey=()=>'usgs-folded-divides-4';
    material.onBeforeCompile=shader=>{
      shader.uniforms.rangeStone={value:diffuse};shader.uniforms.rangeRelief={value:relief};
      shader.vertexShader='attribute float gully;varying float drainage;varying vec3 mountainPos,mountainNormal;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        drainage=gully;mountainPos=position;mountainNormal=normal;`);
      shader.fragmentShader=`varying float drainage;varying vec3 mountainPos,mountainNormal;
        uniform sampler2D skyNoise,rangeStone,rangeRelief;
        `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
          vec3 n=normalize(mountainNormal);
          // Shape the ribs along the fall line. Snow collects on shelves and in
          // gullies. Break their margins with the same mipmapped noise as the sky.
          vec3 p=mountainPos;
          vec2 wall=vec2(dot(p.xz,vec2(.83,.61)),p.y+.17*p.x-.13*p.z);
          vec3 relief=texture2D(skyNoise,wall*vec2(.00074,.00049)).rgb;
          vec2 uv=wall*vec2(.0047,.00365)+.13*relief.gb;
          vec3 spur=texture2D(skyNoise,uv).rgb;
          vec3 shale=texture2D(skyNoise,mat2(.78,.62,-.62,.78)*uv*3.1+.21*spur.rg).rgb;
          // Two oblique projections avoid stretching a single texture across
          // vertical buttresses. Fold the strike and bedding planes separately.
          vec2 fault=vec2(.61*p.x-.83*p.z,p.y-.24*wall.x);
          vec2 a=wall*vec2(.0027,.0048)+.18*relief.gb+.035*spur.rg;
          vec2 b=fault*vec2(.0075,.0115)+.072*spur.bg+.011*shale.rr;
          vec3 large=texture2D(rangeStone,a).rgb,small=texture2D(rangeStone,b).rgb;
          vec2 folds=texture2D(rangeRelief,a).rg*2.-1.;
          vec2 splits=texture2D(rangeRelief,b).rg*2.-1.;
          // Let cross-strike erosion take over where the broad projection
          // would otherwise be viewed edge-on and smear along a steep face.
          float facing=smoothstep(.06,.38,abs(dot(n,vec3(-.61,.21,.83))));
          float beds=texture2D(skyNoise,vec2(fault.x*.009+wall.x*.006,wall.y*.015)+.41*relief.bg+.22*spur.gb).b;
          vec3 crossCut=vec3(.34+.31*beds,.40+.20*beds,.5)+vec3(splits*.28,0.);
          spur=mix(crossCut,spur,facing);
          shale=mix(crossCut.bgr,shale,facing);
          folds*=facing;
          vec2 cracks=folds+.72*splits;
          float seam=dot(mix(small,large,.54*facing),vec3(.21,.72,.07));
          float ledge=relief.g*.39+spur.g*.31+shale.g*.18+.12*beds;
          float drifts=.31*drainage+.55*(ledge-.5)+.14*(spur.b-.5)+.24*(shale.g-.5);
          float scoured=clamp(2.1*(seam-.13)+.19*cracks.y,-.25,.25);
          float deposit=n.y+drifts+.053*n.z+.035*n.x+.061*smoothstep(320.,900.,p.y);
          deposit+=scoured*.45+.128*(beds-.5);
          float snow=smoothstep(.68,.794,deposit);
          float mineral=clamp(.41*relief.r+.28*spur.g+.18*shale.b+.13*beds,0.,1.);
          vec3 stone=mix(vec3(.037,.048,.065),vec3(.266,.253,.235),smoothstep(.22,.75,mineral));
          stone*=clamp(.35+seam*4.5,.48,1.6)*(.72+.47*beds);
          vec3 ice=mix(vec3(.46,.62,.78),vec3(.96,.97,.99),.18+.79*ledge);
          float cavity=1.-.36*smoothstep(.04,.81,drainage);
          // Continue the mill town's thawed apron beyond the survey seam. The
          // treeline and the snowline climb together on the southern ridge.
          float thaw=1.-smoothstep(215.,397.,abs(mountainPos.x-8.)+73.*(spur.g-.5));
          thaw*=1.-smoothstep(94.,229.,mountainPos.y+85.*(relief.r-.5));
          thaw*=smoothstep(895.,1000.,-mountainPos.z);
          vec3 meadow=mix(vec3(.038,.055,.032),vec3(.129,.098,.060),mineral);
          diffuseColor.rgb*=mix(mix(stone,ice,snow),meadow,thaw)*cavity;`).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
          vec2 fracture=(spur.rg-.5)*1.35+(shale.gb-.5)*1.08+.87*folds;
          vec3 ridges=vec3(.83*fracture.x,fracture.y,.61*fracture.x)
            +vec3(.61*splits.x,splits.y,-.83*splits.x)*.69;
          normal=normalize(normal-mat3(viewMatrix)*(ridges-n*dot(n,ridges))*(1.-.65*snow));`);
    };
    atmosphere.applyMaterial(material,true);
    const mesh=new T.Mesh(geometry,material);mesh.name='圣胡安外山 · 双重分水岭';mesh.receiveShadow=false;mesh.castShadow=false;scene.add(mesh);
    return mesh;
  }
  globalThis.ValleyRanges={create};
})();
