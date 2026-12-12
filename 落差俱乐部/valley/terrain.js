/* One metric height field for the landscape, contacts and surface queries. */
(() => {
  'use strict';

  if(typeof require==='function'&&!globalThis.ValleyParkland)require('./parkland.js');
  if(typeof require==='function'){require('./ranch.js');require('./surf.js');require('./crag.js')}
  const parkland=globalThis.ValleyParkland;
  const min = -1000, max = 1000, minZ = -1000, maxZ = 3000, spacing = 4, segments = 500, segmentsZ = 1000;
  const stride = segments + 1, samples = stride * (segmentsZ+1);
  const surfaceNames = ['groomed', 'powder', 'rock', 'dirt', 'concrete'];
  const spawn = Object.freeze({ x: 0, z: 820, heading: 0 });
  const cirqueSpawn = Object.freeze({ x: 208, z: 504, heading: 0 });
  const peaks=Object.freeze([
    {id:'crown',name:'雪冠主峰',x:0,z:2776,heading:0},
    {id:'needle',name:'冰针峰',x:350,z:2540,heading:-.16},
    {id:'west',name:'西岚峰',x:-668,z:2640,heading:0}
  ].map(Object.freeze));
  let mesh;

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const mix = (a, b, t) => a + (b - a) * t;
  function smooth(a, b, v) {
    const t = clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function bell(x) { return Math.exp(-x * x); }

  // Tables store position, height and first derivative. In particular, a lip is
  // a change in curvature, not a vertical step or an invisible launch trigger.
  function hermite(table, value) {
    if (value <= table[0][0]) return table[0][1];
    for (let i = 1; i < table.length; i++) {
      const a = table[i - 1], b = table[i];
      if (value > b[0]) continue;
      const len = b[0] - a[0], t = (value - a[0]) / len;
      const t2 = t * t, t3 = t2 * t;
      return (2*t3 - 3*t2 + 1)*a[1] + (t3 - 2*t2 + t)*len*a[2]
        + (-2*t3 + 3*t2)*b[1] + (t3 - t2)*len*b[2];
    }
    return table[table.length - 1][1];
  }

  const thalweg = [
    [-1000, 31, -.20], [-882, 19, -.006], [-770, 22, .058],
    [-630, 36, .15], [-480, 65, .22], [-300, 108, .26],
    [-80, 172, .32], [160, 242, .28], [380, 311, .34],
    [520, 359, .34], [640, 402, .36], [740, 436, .35],
    [820, 459, .22], [920, 487, .32], [1000, 513, .29],
    [1250, 574, .26], [1510, 654, .32], [1740, 728, .29], [2000, 801, .29],
    [2260, 865, .25], [2500, 926, .29], [2700, 987, .29], [2835, 1029, .13],
    [2870, 1031, -.11], [3000, 955, -.56],
  ];
  const lipProfile = [
    [-48, 0, 0], [-22, 3.2, .25], [-10, 6.0, .55], [-4, 10.15, .76], [0, 13.7, .82],
    [4, 14.5, .12], [16, 16.1, .12], [24, 16.2, -.15],
    [48, 10.0, -.23], [84, 5.7, -.18], [136, 0, 0],
  ];
  function mainX(z) {
    if(z>850){
      const t=clamp((z-850)/1820,0,1);
      return 74*Math.sin(2*Math.PI*t)*Math.sin(Math.PI*t)**2;
    }
    return smooth(0, 360, 585 - z) *
      (63 * Math.sin((z + 10) / 225) + 30 * Math.sin((z + 135) / 99));
  }
  function forkX(z) {
    const t = clamp((455 - z) / 850, 0, 1);
    return mainX(z) - 210 * Math.sin(Math.PI * t) ** 2;
  }
  // Both spurs converge at the high col and at the old park. The descending
  // crests leave wide shoulders at the crossing, so riders can change valleys.
  function branchX(z,side){
    const t=clamp((z-815)/1760,0,1), lobe=Math.sin(Math.PI*t)**2;
    const col=1-.95*bell((z-1680)/96);
    return mainX(z)+side*lobe*col*(side>0?286:238);
  }
  function parkX(z){
    const facilities=66+44*(1-smooth(1092,1150,z));
    const groomedAccess=smooth(880,1025,z)*(1-smooth(1240,1510,z));
    return mix(branchX(z,1),facilities,groomedAccess);
  }
  // A hanging valley in the western massif. The floor and the wall profiles
  // join the old terrain before the common run-in to the first tabletop.
  const westAxis=[
    [848,0,0],[960,-48,-.61],[1150,-181,-.57],[1370,-272,-.46],
    [1530,-391,-.59],[1720,-443,-.03],[1910,-532,-.72],[2110,-645,-.12],
    [2260,-621,0],[2440,-667,-.10],[2520,-668,0],[2640,-668,0],[2860,-703,0]
  ];
  const westGrade=[
    [848,466,.23],[950,498,.30],[1150,570,.38],[1410,656,.35],[1650,729,.30],
    [1880,812,.37],[2070,869,.23],[2270,919,.30],[2480,1003,.46],
    [2640,1084,.44],[2690,1095,0],[2880,937,-1]
  ];
  const westX=z=>hermite(westAxis,z);
  const traces=[
    {id:'boulevard',name:'雪冠大道',color:'#76bac7',from:peaks[0],centre:mainX,end:430},
    {id:'cirques',name:'裂冰斗 · 云杉猫跳',color:'#c5aaa3',from:peaks[1],centre:z=>z>830?branchX(z,-1):forkX(z),end:-162},
    {id:'freestyle',name:'刃线雪地公园',color:'#e1ad5e',from:peaks[0],centre:parkX,end:666},
    {id:'gorge',name:'风切峡',color:'#c9755d',from:peaks[2],centre:westX,end:848}
  ];
  const trails=traces.map(({id,name,color,from,centre,end})=>{
    const points=[];
    for(let z=from.z;z>end;z-=12){
      const join=id==='gorge'?1:smooth(0,from.id==='needle'?785:335,from.z-z);
      points.push({x:mix(from.x,centre(z),join),z});
    }
    points.push({x:centre(end),z:end});return {id,name,color,points};
  });
  const halfpipe=Object.freeze({x:110,z:1100,length:136,halfWidth:19,depth:5.8});
  const lips = [
    { name: '雪脊桌台', x: 0, z: 664, heading: 0, length: 1, height: 1, halfWidth: 18 },
    { name: '分水刃', x: mainX(248), z: 248, heading: -.12, length: .86, height: .91, halfWidth: 15 },
    { name: '支谷风唇', x: forkX(-60), z: -60, heading: .08, length: .73, height: .80, halfWidth: 13 },
  ].map(Object.freeze);
  const lipsInternal = lips.map(lip => ({ ...lip, sin: Math.sin(lip.heading), cos: Math.cos(lip.heading) }));

  // A deterministic two-dimensional lattice avoids per-vertex RNG or external data.
  const latticeSize = 256, lattice = new Float32Array(latticeSize * latticeSize);
  let seed = 0x68ab328d;
  for (let i = 0; i < lattice.length; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    lattice[i] = seed / 2147483648 - 1;
  }
  function noise(x, z) {
    const ix = Math.floor(x), iz = Math.floor(z);
    const fx = x - ix, fz = z - iz;
    const tx = fx * fx * (3 - 2 * fx), tz = fz * fz * (3 - 2 * fz);
    const a = ((iz & 255) << 8), b = (((iz + 1) & 255) << 8);
    const left = ix & 255, right = (ix + 1) & 255;
    return mix(mix(lattice[a + left], lattice[a + right], tx),
               mix(lattice[b + left], lattice[b + right], tx), tz);
  }
  function fbm(x, z) {
    return .58 * noise(x, z) + .28 * noise(2.08*x + .66*z+32, 2.08*z - .66*x+41)
      + .14 * noise(4.79*x - 1.1*z+86, 4.79*z + 1.1*x-17);
  }

  function rowAt(z) {
    return {
      gorge:westX(z),altitude:hermite(westGrade,z),width:25+8*bell((z-2170)/124)+7*Math.cos(z/84),
      apron:smooth(870,1030,z)*(1-smooth(2670,2860,z)),bank:(westX(z-18)-westX(z+18))/36,
      z, floor: hermite(thalweg,z),center:mainX(z),fork:forkX(z),west:branchX(z,-1),east:parkX(z),
      alpine:smooth(870,1220,z),summit:smooth(2020,2660,z),
      mainWidth: 34 + 8*Math.sin((z+200) / 240) + 5*smooth(-240, 480, z),
      forkOpen: smooth(-426, -342, z) * (1 - smooth(430, 495, z)),
      eastSpine: 724 + 71*Math.sin(z/184) + 34*Math.sin(z/81 + .8),
      westSpine: -698 + 91*Math.sin(z/228 + 1.8) + 45*Math.sin(z/96),
      eastHeight: 200 + 166*bell((z-622)/238) + 143*bell((z+288)/206) + 130*bell((z+845)/174),
      westHeight: 171 + 235*bell((z-266)/263) + 192*bell((z+608)/226),
      bowlAxis: 312 + 38*Math.sin((z-150)/230),
      plazaDepth: Math.abs(z+800),
    };
  }

  function bake() {
    const heights = new Float32Array(samples), normals = new Float32Array(samples*3);
    const grooming = new Float32Array(samples), surfaceIds = new Uint8Array(samples);
    for (let iz = 0; iz <= segmentsZ; iz++) {
      const z = minZ + iz * spacing, row = rowAt(z), parkRow=parkland.row(z);
      parkRow.floor=row.floor;parkRow.skiFork=row.fork;parkRow.treeLine=smooth(0,32,Math.abs(parkRow.forest-row.fork));
      for (let ix = 0; ix < stride; ix++) {
        const x = min + ix * spacing, i = iz*stride + ix;
        const broad = fbm(x * .0032 + 13, z * .0032 - 21);
        const folded = noise(x * .011 + z * .004, z * .009 + 28);
        const drift = noise(x * .028 - z * .013, z * .025);
        const dx = x - row.center, side = Math.abs(dx);
        const main = 1 - smooth(row.mainWidth * .66, row.mainWidth * 1.42, side);
        const fork = row.forkOpen * (1-smooth(10, 29, Math.abs(x-row.fork)));
        const westRun=(1-smooth(12,34,Math.abs(x-row.west)))*row.alpine;
        const eastRun=(1-smooth(17,41,Math.abs(x-row.east)))*smooth(800,1000,z);
        const trail=Math.max(main,fork,eastRun);
        const rim=x-row.gorge,reach=Math.abs(rim);
        const cut=row.apron*(1-smooth(23,105,x+123))*(1-smooth(row.width+13,row.width+125,reach));
        const flanks = smooth(172, 610, side);
        const westWall = row.westHeight * bell((x-row.westSpine)/213);
        const eastWall = row.eastHeight * bell((x-row.eastSpine)/211);
        const ridge = (1-Math.abs(noise(x*.0039 + z*.0029 + broad*.5, z*.0049 - 34)));
        const spurs = flanks*(55 + 78*broad + 56*ridge*ridge + 30*folded);
        // East cirque: headwall, wrapping ribs and a down-valley outlet. The
        // western gap connects to the snowfield rather than enclosing a crater.
        const bx=(x-row.bowlAxis)/160, bz=(z-253)/208;
        const hollow = -112*Math.exp(-bx*bx - bz*bz);
        const headwall = 55*bell((x-row.bowlAxis-8)/148)*bell((z-526)/108);
        const bowlRib = 42*bell((x-row.bowlAxis-141)/65)*bell((z-258)/202);
        const corridor = 1-trail;
        const offPiste = corridor*(8*broad + 4.1*folded + 1.2*drift);
        // Leave the first run-in balanced so a stationary skier can follow the
        // fall line. Its edges and the fork are wholly traversable in both directions.
        const camber = .00030*dx*dx*bell(dx/103);
        const undulation = smooth(0, 240, 570-z)*trail*(1.4*broad + .45*folded);
        let h = row.floor+westWall+eastWall+spurs+(hollow+headwall+bowlRib)*corridor
          +offPiste+camber+undulation;
        // Angular rock ridges increase at the walls, absent from the groomed core.
        h += flanks*(11*drift + 18*(1-Math.abs(noise(x*.022+folded*.8,z*.012))));
        h += 126*smooth(884,1000,Math.abs(x));
        h += smooth(744,1000,-z)*(36 + 88*smooth(170,720,Math.abs(x-20)) + 47*broad);
        if(row.alpine>0){
          const highSpur=(1-Math.max(bell((x-8)/201),.95*bell((x-350)/165)));
          const shoulders=(118*bell((x-674)/161)+126*bell((x+662)/173))*(1-row.summit);
          const cirque=bell((x-row.west-7)/83)*bell((z-2080)/146);
          const crags=(30*broad+18*folded+7*drift)*(1-Math.max(main,eastRun))*(.25+.75*flanks);
          const high=row.floor+shoulders+crags-206*highSpur*row.summit
            +106*bell((x-350)/144)*bell((z-2588)/178)-53*cirque
            +14*bell((x-row.west+88)/36)*bell((z-2060)/188)
            -10*westRun+camber*.7;
          h=mix(h,high,row.alpine);
        }
        if(cut>0){
          const shoulder=smooth(row.width-9,row.width+38,reach);
          const rib=bell((reach-row.width-33-12*folded)/27);
          const cornice=bell((z-1850)/260)+.55*bell((z-2230)/120);
          const ice=shoulder*((28+16*broad+5*drift)*(1+cornice)+rib*cornice*(24+16*folded));
          const lip=4.6*bell((rim+9)/7)*bell((z-2065)/8)+3.5*bell((rim-11)/6)*bell((z-1614)/6);
          // Cant across the fall line so a ski follows the natural banking through a bend.
          const bank=-clamp(row.bank,-.8,.8)*.24*rim*bell(rim/37);
          const floor=row.altitude+ice+lip+bank+.0038*rim*rim*bell(rim/45)+.48*folded+.18*drift;
          h=mix(h,floor,cut);
        }
        // Staggered rounded mogul fields leave a smooth bypass on either side.
        const mogulZone=(1-smooth(12,28,Math.abs(x-row.fork)))*smooth(-22,55,z)*(1-smooth(210,284,z));
        if(mogulZone>0){
          const sx=x-row.fork;
          const across=Math.cos(sx*.53+.77*Math.sin(z*.25));
          const along=Math.cos(z*.65+.78*Math.sin(sx*.29));
          h+=1.45*mogulZone*(.5+.5*across)*(.5+.5*along);
        }
        const pipeZ=Math.abs(z-halfpipe.z),pipeX=Math.abs(x-halfpipe.x)/halfpipe.halfWidth;
        if(pipeZ<halfpipe.length/2+18&&pipeX<1.55){
          const profile=pipeX<=1?-halfpipe.depth+(halfpipe.depth+2.2)*pipeX**3.65:2.2*(1-smooth(1,1.55,pipeX));
          h+=profile*(1-smooth(halfpipe.length/2-8,halfpipe.length/2+18,pipeZ));
        }
        for (const lip of lipsInternal) {
          const lz=z-lip.z;
          if (lz > 65 || lz < -149 || Math.abs(x-lip.x)>75) continue;
          const lx=x-lip.x, along=(lx*lip.sin-lz*lip.cos)/lip.length;
          const cross=Math.abs(lx*lip.cos+lz*lip.sin);
          if (along < -48 || along > 136 || cross >= lip.halfWidth+22) continue;
          h += hermite(lipProfile,along)*lip.height*(1-smooth(lip.halfWidth,lip.halfWidth+22,cross));
        }
        // A nearly level valley apron doubles as a controlled rolling-stop site.
        const plazaEdge=Math.max((Math.abs(x-25)-59)/33,(row.plazaDepth-57)/39);
        const plaza=1-smooth(0,1,plazaEdge);
        h=mix(h,22.8+.008*(z+800),plaza);

        const melt=smooth(-335,-80,z+35*broad);
        grooming[i]=Math.max(trail,cut*(1-smooth(9,22,reach)))*melt;
        if (plaza>.74) surfaceIds[i]=4;
        else if ((z < -160+52*broad && trail>.19) || (z < -520+92*broad && side<224)) surfaceIds[i]=3;
        else surfaceIds[i]=grooming[i]>.57?0:1;
        if(z<245){
          const land=parkland.shape(x,z,h,parkRow,surfaceIds[i],broad);
          h=land.h;surfaceIds[i]=land.id;
        }
        if(z< -180&&x< -290){
          h=ValleyRanch.shape(x,z,h);
          if(ValleyRanch.weight(x,z)>.30){surfaceIds[i]=3;grooming[i]=0}
        }else if(z< -250&&x>405){
          h=ValleySurf.shape(x,z,h);
          if(ValleySurf.zone(x,z)){surfaceIds[i]=3;grooming[i]=0}
        }else if(ValleyCrag.contains(x,z)){
          h=ValleyCrag.shape(x,z,h);surfaceIds[i]=2;grooming[i]=0;
        }
        heights[i]=h;
      }
    }
    for (let iz = 0; iz <= segmentsZ; iz++) {
      const z0=Math.max(0,iz-1), z1=Math.min(segmentsZ,iz+1);
      for (let ix = 0; ix < stride; ix++) {
        const x0=Math.max(0,ix-1), x1=Math.min(segments,ix+1), i=iz*stride+ix;
        const hx=(heights[iz*stride+x1]-heights[iz*stride+x0])/((x1-x0)*spacing);
        const hz=(heights[z1*stride+ix]-heights[z0*stride+ix])/((z1-z0)*spacing);
        const inv=1/Math.sqrt(1+hx*hx+hz*hz);
        normals[i*3]=-hx*inv; normals[i*3+1]=inv; normals[i*3+2]=-hz*inv;
        const steepness=hx*hx+hz*hz;
        if(surfaceIds[i]===1 && steepness>.80 && (grooming[i]<.12 || steepness>1.5)) surfaceIds[i]=2;
      }
    }
    return {min,max,minZ,maxZ,segments,segmentsZ,spacing,heights,normals,grooming,surfaceIds};
  }
  function getMeshData() {
    if (!mesh) mesh=bake();
    return mesh;
  }
  function getHeight(x,z) {
    const {heights:h}=getMeshData();
    const gx=clamp((x-min)/spacing,0,segments), gz=clamp((z-minZ)/spacing,0,segmentsZ);
    const ix=Math.min(Math.floor(gx),segments-1),iz=Math.min(Math.floor(gz),segmentsZ-1);
    const tx=gx-ix,tz=gz-iz,i=iz*stride+ix;
    // Identical diagonal and barycentric interpolation as the visible triangles.
    if (tx>=tz) return h[i]*(1-tx)+h[i+1]*(tx-tz)+h[i+stride+1]*tz;
    return h[i]*(1-tz)+h[i+stride]*(tz-tx)+h[i+stride+1]*tx;
  }
  function getNormal(x,z,out={}) {
    const {heights:h}=getMeshData();
    const gx=clamp((x-min)/spacing,0,segments), gz=clamp((z-minZ)/spacing,0,segmentsZ);
    const ix=Math.min(Math.floor(gx),segments-1), iz=Math.min(Math.floor(gz),segmentsZ-1);
    const i=iz*stride+ix, lower=gx-ix>=gz-iz;
    const hx=lower?h[i+1]-h[i]:h[i+stride+1]-h[i+stride];
    const hz=lower?h[i+stride+1]-h[i+1]:h[i+stride]-h[i];
    const inv=1/Math.sqrt(hx*hx+spacing*spacing+hz*hz);
    out.x=-hx*inv;out.y=spacing*inv;out.z=-hz*inv;return out;
  }
  // The ski footprint spans mesh edges. Smooth the vertex normals only for
  // sustained contact and shading; an instantaneous impact uses getNormal.
  function getContactNormal(x,z,out={}) {
    const {normals:n}=getMeshData();
    const gx=clamp((x-min)/spacing,0,segments), gz=clamp((z-minZ)/spacing,0,segmentsZ);
    const ix=Math.min(Math.floor(gx),segments-1), iz=Math.min(Math.floor(gz),segmentsZ-1);
    const tx=gx-ix,tz=gz-iz,base=(iz*stride+ix)*3,third=base+(stride+1)*3;
    const middle=base+(tx>=tz?3:stride*3), w0=1-Math.max(tx,tz), wm=Math.abs(tx-tz), w2=Math.min(tx,tz);
    const nx=w0*n[base]+wm*n[middle]+w2*n[third];
    const ny=w0*n[base+1]+wm*n[middle+1]+w2*n[third+1];
    const nz=w0*n[base+2]+wm*n[middle+2]+w2*n[third+2], inv=1/Math.sqrt(nx*nx+ny*ny+nz*nz);
    out.x=nx*inv;out.y=ny*inv;out.z=nz*inv;return out;
  }
  function getSurfaceType(x,z) {
    const ix=clamp(Math.round((x-min)/spacing),0,segments), iz=clamp(Math.round((z-minZ)/spacing),0,segmentsZ);
    return surfaceNames[getMeshData().surfaceIds[iz*stride+ix]];
  }
  const terrain = { min,max,minZ,maxZ,peaks,trails,halfpipe,spawn,cirqueSpawn,lips:Object.freeze(lips),
    mainX, forkX, westX, getMeshData, getHeight, getNormal, getContactNormal, getSurfaceType };
  terrain.park=parkland.bind(terrain);
  globalThis.ValleyTerrain=Object.freeze(terrain);
})();
