/* Articulated alpine ski rig. Local Y is up; the ski tips point down local -Z. */
(function (scope) {
  'use strict';

  const finishLibrary=scope.ValleyWardrobeMaterials||(typeof require==='function'&&(require('./wardrobe-materials.js'),scope.ValleyWardrobeMaterials));
  const smooth=(lo,hi,x)=>{
    const t=Math.max(0,Math.min(1,(x-lo)/(hi-lo)));
    return t*t*(3-2*t);
  };
  const damp=(from,to,rate,dt)=>from+(to-from)*(1-Math.exp(-rate*dt));

  // Solve limb chains in rider space. Each segment is a rigid length. The two
  // segments use the same hinge axis, avoiding the twist discontinuity of a
  // shortest-arc rotation from +Y when a limb points almost straight down.
  function rig(T,gear) {
    const V=()=>new T.Vector3(),axis=V(),bend=V(),lateral=V(),tangent=V(),normal=V(),delta=V();
    const basis=new T.Matrix4(),rest=new T.Quaternion().setFromAxisAngle(V().set(1,0,0),Math.PI);
    const hinges=new Map(),frame=new T.Quaternion(),swing=new T.Quaternion(),wanted=V();
    const hands=new Map(),knuckleTurn=new T.Quaternion(),knuckleAxis=V().set(1,0,0);
    function fingers(arm,bone){hands.set(arm,bone)}
    function register(upper,fold,cap){hinges.set(upper,{fold,cap})}
    function place(bone,start,end){
      tangent.subVectors(end,start).normalize();
      normal.crossVectors(lateral,tangent);
      bone.quaternion.setFromRotationMatrix(basis.makeBasis(lateral,tangent,normal));
      bone.position.copy(start);
    }
    const hingeCenter=V(),spine=V(),avoid=V();
    function clearTorso(body,mid,radius){
      // The knee lies on a circle perpendicular to the hip–ankle chord.
      // Intersect that circle with a capsule around the spine. Moving on the
      // circle keeps the femur and tibia lengths and the binding contact exact.
      if(radius<.004)return;
      spine.set(0,1,0).applyQuaternion(body.quaternion);
      for(let i=0;i<2;i++){
        const height=Math.max(.081,Math.min(.398,delta.subVectors(mid,body.position).dot(spine)));
        avoid.copy(body.position).addScaledVector(spine,height);
        const width=.217+.032*smooth(.12,.36,height);
        if(mid.distanceToSquared(avoid)>=width*width-.00001)return;
        const full=delta.subVectors(hingeCenter,avoid).lengthSq();
        const along=delta.dot(axis);
        const projected=delta.addScaledVector(axis,-along).length();
        if(projected<.0001)return;
        delta.multiplyScalar(1/projected);
        const dot=bend.dot(delta);
        const target=Math.max(-1,Math.min(1,(width*width-full-radius*radius)/(2*radius*projected)));
        tangent.copy(bend).addScaledVector(delta,-dot);
        if(tangent.lengthSq()<.00001)tangent.crossVectors(delta,axis);
        bend.copy(delta).multiplyScalar(target).addScaledVector(tangent.normalize(),Math.sqrt(Math.max(0,1-target*target)));
        mid.copy(hingeCenter).addScaledVector(bend,radius);
      }
    }
    function solve(first,last,origin,target,pole,mid,torso,isLeg,grip=0){
      const u=isLeg?.427:.284,v=isLeg?.436:.264;
      const distance=axis.subVectors(target,origin).length();
      if(distance<1e-6)axis.set(0,-1,0);
      else axis.multiplyScalar(1/distance);
      // Keep a few degrees of flexion at full reach. Opposing cuffs can touch
      // in a deep tuck, but the shin cannot fold flat against the thigh.
      const d=isLeg?Math.max(.248,Math.min(.861,distance)):Math.max(.145,Math.min(.546,distance));
      if(d!==distance)target.copy(origin).addScaledVector(axis,d);
      bend.copy(pole).addScaledVector(axis,-pole.dot(axis));
      if(bend.lengthSq()<1e-8){
        if(Math.abs(axis.y)<.9)bend.set(0,isLeg?1:-1,0);
        else bend.set(0,0,isLeg?-1:1);
        bend.addScaledVector(axis,-bend.dot(axis));
      }
      bend.normalize();
      const run=(u*u-v*v+d*d)/(2*d);
      const radius=Math.sqrt(Math.max(0,u*u-run*run));
      hingeCenter.copy(origin).addScaledVector(axis,run);
      mid.copy(hingeCenter).addScaledVector(bend,radius);
      if(isLeg)clearTorso(torso,mid,radius);
      lateral.crossVectors(axis,bend).multiplyScalar(isLeg?1:-1);
      place(first,origin,mid);place(last,mid,target);
      const {fold,cap}=hinges.get(first);
      fold.position.copy(mid);
      fold.quaternion.slerpQuaternions(first.quaternion,last.quaternion,.5);
      if(cap){
        // The upper seam rides on the clavicle. Swing it with the humerus
        // without transferring forearm pronation to the top of the coat.
        frame.copy(torso.quaternion).multiply(rest);
        wanted.set(0,1,0).applyQuaternion(frame);
        tangent.subVectors(mid,origin).normalize();
        swing.setFromUnitVectors(tangent,wanted);
        cap.position.copy(origin);
        cap.quaternion.identity().slerp(swing,.68).multiply(first.quaternion);
        const hand=hands.get(last);
        if(hand){
          const hold=gear==='ski'||gear==='horse'||gear==='climb'?1:grip;
          const curl=(gear==='surf'?-.39:-.21)+1.09*hold;
          hand.position.set(0,.266,-.02).applyQuaternion(last.quaternion).add(last.position);
          hand.quaternion.copy(last.quaternion).multiply(knuckleTurn.setFromAxisAngle(knuckleAxis,curl));
        }
      }
    }
    // Adjust the trunk, never the snowboard binding or pedal, when the
    // requested stance compresses the knee too far or overreaches the bar.
    function fit(body,local,target,near,far,strength=1){
      const span=delta.copy(local).applyQuaternion(body.quaternion).add(body.position).sub(target).length();
      if(span<1e-6||span>=near&&span<=far)return 0;
      const correction=(span<near?near:far)-span;
      body.position.addScaledVector(delta,correction*strength/span);
      return Math.abs(correction);
    }
    function reach(body,local,target,strength){
      // Angle of the shoulder line necessary for a fixed-length arm to
      // reach the grip. Rotate only the missing angle, then shift the hips.
      const radius=delta.copy(local).applyQuaternion(body.quaternion).length();
      const distance=wanted.subVectors(target,body.position).length();
      if(distance<.01)return;
      const max=.538;
      const angle=delta.angleTo(wanted);
      const cos=(radius*radius+distance*distance-max*max)/(2*radius*distance);
      const turn=angle-Math.acos(Math.max(-1,Math.min(1,cos)));
      if(turn>0){
        axis.crossVectors(delta,wanted);
        if(axis.lengthSq()>1e-7)body.quaternion.premultiply(swing.setFromAxisAngle(axis.normalize(),turn*strength));
      }
      fit(body,local,target,.146,.542,strength);
    }
    return {register,solve,fit,reach,fingers};
  }

  // Keep the last airborne pose briefly while contact settles. Bindings and
  // wheels follow the ground immediately; the hips follow a few frames later.
  function landingPose(T) {
    const pelvis=new T.Vector3(),turn=new T.Quaternion();
    let airborne=false,elapsed=1;
    return {
      reset(){airborne=false;elapsed=1},
      capture(body){if(airborne){pelvis.copy(body.position);turn.copy(body.quaternion)}},
      apply(body,state,dt){
        if(!state.grounded&&!state.grinding){
          airborne=true;
          pelvis.copy(body.position);turn.copy(body.quaternion);
          return;
        }
        if(airborne){
          elapsed=0;
          airborne=false;
        }
        if(elapsed>=.14)return;
        if(state.stumble>.6||state.grinding){elapsed=1;return}
        elapsed+=dt;
        const residual=1-smooth(0,.14,elapsed);
        body.position.lerp(pelvis,residual);
        body.quaternion.slerp(turn,residual);
      }
    };
  }

  // Rotate the visual rig about a low contact point. Its simulated position and
  // direction remain those of the athlete, even when the shoulder takes the load.
  function fallPose(T) {
    const localUp=new T.Vector3(),offset=new T.Vector3(),inverse=new T.Quaternion();
    let elapsed=-1,previousStumble=0,side=1;
    return {
      reset(){elapsed=-1;previousStumble=0;side=1},
      apply(root,s,dt) {
        let phase=s.wipeout;
        const stumble=s.stumble||0;
        if(!Number.isFinite(phase)){
          // Older ghost recordings store the physical stumble, but no event clock.
          if(stumble>.76&&previousStumble<=.76){
            elapsed=0;side=Math.sign(s.lean||s.spinRate||1);
          }
          phase=elapsed<0?-1:elapsed/.75;
          if(elapsed>=0){elapsed+=dt;if(elapsed>=.75)elapsed=-1}
        }else side=s.wipeSide<0?-1:1;
        previousStumble=stumble;
        if(!(phase>=0&&phase<1))return 0;
        const fall=smooth(0,.36,phase)*(1-smooth(.51,1,phase));
        const catchEdge=Math.sin(Math.PI*smooth(0,.52,phase));
        const power=Math.max(0,Math.min(1,s.wipePower??.70));
        const roll=side*fall*(1.38+.16*power);
        root.translateY((s.gear==='bike'?.33:.24)*Math.sin(Math.abs(roll)));
        root.translateX(-side*.13*fall);
        root.rotateY(side*.26*catchEdge);
        root.rotateZ(roll);
        root.rotateX(-(.16+.20*power)*catchEdge);
        return fall;
      },
      ground(root,s,normal,contacts){
        // Support the slide on the nearest pad, elbow or helmet. On a sidehill
        // the support plane follows the existing contact normal as the body rolls.
        localUp.copy(normal).applyQuaternion(inverse.copy(root.quaternion).invert());
        const height=offset.subVectors(root.position,s.position).dot(normal);
        let lift=0;
        for(const [joint,radius] of contacts)
          lift=Math.max(lift,radius-height-localUp.dot(joint.position));
        root.position.addScaledVector(normal,lift);
      }
    };
  }

  function create(T, gear='ski') {
    const root = new T.Group();
    root.name = 'Skier · ski-base origin';
    const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
    const X = V(1, 0, 0), Y = V(0, 1, 0);
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const palette = {
      coat: 0x996044, shoulder: 0x345052, cuff: 0x273737, trousers: 0x303d43,
      knee: 0x415053, glove: 0x333b3b, shell: 0xccd0c6, lens: 0x647b85,
      strap: 0x404947, ski: 0x274e52, edge: 0x909d9e, trim: 0xd5ad72, pole: 0x9aa6a6
    };
    const winter=gear==='ski',surf=gear==='surf',street=['skate','horse','surf','climb'].includes(gear);
    const slots=new Map(Object.entries(palette).map(([role,hex])=>[hex,role]));
    const pieces=[];
    let tag='';
    function treatment(role,build){tag=role;build();tag=''}

    // The kit and flexible garments share one vertex buffer and one material.
    const bones = [], pos = [], nor = [], rgb = [], joints = [], weights = [], indices = [[], []];
    const local = V(), vertexNormal = V(), shade = new T.Color();
    const basis = new T.Matrix4(), normalMatrix = new T.Matrix3(), rotation = new T.Quaternion();
    function bone(name) {
      const b = new T.Bone();
      b.name = name;
      b.userData.index = bones.length;
      bones.push(b);
      return b;
    }
    function bake(b, geometry, color, at, scale, turn, material = 0) {
      const start = pos.length / 3;
      const points = geometry.attributes.position, normals = geometry.attributes.normal;
      const colors = geometry.attributes.color;
      rotation.setFromEuler(new T.Euler(...(turn || [0, 0, 0])));
      basis.compose(V(...at), rotation, V(...scale));
      normalMatrix.getNormalMatrix(basis);
      shade.setHex(color);
      for (let i = 0; i < points.count; i++) {
        local.fromBufferAttribute(points, i).applyMatrix4(basis);
        vertexNormal.fromBufferAttribute(normals, i).applyNormalMatrix(normalMatrix);
        pos.push(local.x, local.y+(b.userData.offset||0), local.z);
        nor.push(vertexNormal.x, vertexNormal.y, vertexNormal.z);
        rgb.push(colors ? colors.getX(i) : shade.r, colors ? colors.getY(i) : shade.g, colors ? colors.getZ(i) : shade.b);
        joints.push(b.userData.index, 0, 0, 0);
        weights.push(1, 0, 0, 0);
      }
      let role=tag||slots.get(color)||'fixed';
      if(!tag&&role==='coat')role=b.name==='pelvis / jacket'&&geometry!==sphere?'jacket':'sleeve';
      if(!tag&&role==='shoulder'&&b.name==='pelvis / jacket')role='jacket';
      pieces.push({start,end:pos.length/3,role,metal:!!material});
      const ix = geometry.index;
      for (let i = 0; i < (ix ? ix.count : points.count); i++) indices[material].push(start + (ix ? ix.getX(i) : i));
    }
    const sphere = new T.SphereGeometry(1, 16, 10);
    const oval = (b, color, at, size, turn, mat = 0) => bake(b, sphere, color, at, size, turn, mat);
    // [height, half-width, half-depth, optional fore/aft centre]. Ring normals stay continuous around the seam.
    function loft(b, rows, color, at = [0, 0, 0], mat = 0, deform=null, count=18) {
      const p = [], ix = [];
      for (const [y, w, d, z = 0] of rows) {
        for (let j = 0; j < count; j++) {
          const a = j * Math.PI * 2 / count;
          const x=w*Math.cos(a),depth=z+d*Math.sin(a);
          if(deform)p.push(...deform(x,y,depth,a,Math.floor(p.length/(3*count))));
          else p.push(x,y,depth);
        }
      }
      for (let i = 0; i < rows.length - 1; i++) {
        for (let j = 0; j < count; j++) {
          const a = i * count + j, b = i * count + (j + 1) % count;
          ix.push(a, a + count, b, b, a + count, b + count);
        }
      }
      for (const i of [0, rows.length - 1]) {
        const center = p.length / 3;
        p.push(0, rows[i][0], rows[i][3] || 0);
        for (let j = 0; j < count; j++) {
          const a = i * count + j, b = i * count + (j + 1) % count;
          if (i === 0) ix.push(center, a, b); else ix.push(center, b, a);
        }
      }
      const geometry = new T.BufferGeometry();
      geometry.setAttribute('position', new T.Float32BufferAttribute(p, 3));
      geometry.setIndex(ix);
      geometry.computeVertexNormals();
      bake(b, geometry, color, at, [1, 1, 1], null, mat);
      geometry.dispose();
    }

    function ski(b) {
      // Nose rocker, sidecut, cambered waist and rounded tail in metres.
      const rings = [[-.92, .007, .127], [-.90, .035, .120], [-.84, .056, .087],
        [-.72, .064, .040], [-.56, .060, .020], [-.35, .051, .015],
        [0, .044, .021], [.30, .049, .016], [.55, .057, .019],
        [.68, .058, .030], [.74, .050, .045], [.77, .026, .052], [.773, .007, .052]];
      const p = [], c = [], ix = [], count = 12;
      for (const [z, w, y] of rings) {
        for (let j = 0; j < count; j++) {
          const a = j * 2 * Math.PI / count, top = Math.sin(a);
          p.push(w * Math.cos(a), y + .011 * Math.sign(top) * Math.pow(Math.abs(top), .42), z);
          const band = top > .78 && ((z < -.72) || (z > .48 && z < .73));
          shade.setHex(band ? palette.trim : top < .3 ? palette.edge : palette.ski);
          c.push(shade.r, shade.g, shade.b);
        }
      }
      for (let i = 0; i < rings.length - 1; i++) {
        for (let j = 0; j < count; j++) {
          const a = i * count + j, b = i * count + (j + 1) % count;
          ix.push(a, b, a + count, b, b + count, a + count);
        }
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(p, 3));
      geo.setAttribute('color', new T.Float32BufferAttribute(c, 3));
      geo.setIndex(ix);
      geo.computeVertexNormals();
      treatment('ski',()=>bake(b, geo, 0xffffff, [0, 0, 0], [1, 1, 1], null, 1));
      geo.dispose();
      oval(b, palette.shoulder, [0, .056, -.11], [.059, .037, .079]);
      oval(b, palette.shoulder, [0, .061, .146], [.058, .048, .055]);
      loft(b, [[.050,.049,.147,-.013],[.072,.057,.157,-.020],[.108,.057,.135,-.018],
        [.153,.055,.088,.012],[.232,.061,.069,.026],[.247,.058,.070,.025]], palette.cuff);
      for(const y of [.133,.165,.199]){
        loft(b,[[y,.060,.088,.014],[y+.013,.061,.086,.015]],palette.strap);
        block(b,steel,[.039,y+.008,-.052],[.039,.010,.011],[0,-.52,0],1);
      }
      block(b,rubber,[0,.078,.171],[.07,.057,.047]);
      block(b,palette.trim,[0,.092,.198],[.05,.012,.012],null,1);
    }

    // All garment pieces, including the stitching, share the skeleton and print sheet.
    const buttonShape=new T.SphereGeometry(1,10,6),blockShape=new T.BoxGeometry(1,1,1);
    function detail(b,color,at,size,turn,mat=0){bake(b,buttonShape,color,at,size,turn,mat)}
    function block(b,color,at,size,turn,mat=0){bake(b,blockShape,color,at,size,turn,mat)}
    function seam(b,color,points,radius,metal=0){
      const curve=new T.CatmullRomCurve3(points.map(p=>V(...p)));
      const strip=new T.TubeGeometry(curve,points.length*2,radius,5);
      bake(b,strip,color,[0,0,0],[1,1,1],null,metal);strip.dispose();
    }
    // Cloth creases vary both across and down the limb. Larger folds only occur
    // where fabric actually gathers, above the hem, elbow, knee and boot.
    function panel(b,rows,col,phase=0){
      loft(b,rows,col,[0,0,0],0,(x,y,z,a,i)=>{
        const k=rows[i][4]||0, u=a+phase;
        const ripple=.65*Math.sin(5*u+y*15)+.30*Math.sin(8*u-y*26)+.25*Math.cos(3*u+y*9);
        const slope=.71*Math.sin(u*2-y*7)+.39*Math.sin(u*3+phase+y*11);
        return [x+k*Math.cos(a)*ripple,y+k*slope,z+k*Math.sin(a)*ripple];
      },20);
    }
    // A single tubular topology spans both links. Weights run through a
    // bisector at each crease, preserving volume through bent elbows/knees.
    // Axial distances are in metres along the straightened rest limb.
    const ik=rig(T,gear);
    function sew(first,last,side,leg,rows) {
      const len=leg?.427:.284;
      const fold=bone(first.name+' / crease'),cap=leg?null:bone(first.name+' / yoke');
      ik.register(first,fold,cap);
      last.userData.offset=fold.userData.offset=len;
      const start=pos.length/3;
      const color=surf?(leg?0x1b242d:0x23333e):leg?palette.trousers:palette.coat;
      const phase=side*.76+(leg?.29:0);
      const outer=surf?.0009:.0025;
      const count=20;
      treatment(surf?'neoprene':leg?'trousers':'sleeve',()=>loft(first,rows,color,[0,0,0],0,(x,y,z,a,i)=>{
        const k=rows[i][4]||outer, u=a+phase;
        const ripple=.60*Math.cos(4*u-y*26)+.36*Math.sin(7*u+y*21)+.28*Math.cos(3*u+y*19);
        const wedge=.8*Math.sin(2*u-y*22)+.36*Math.cos(u*4+y*15);
        // Diagonal folds break up the circular rings at the boot and cuff.
        return [x+k*Math.cos(a)*ripple,y+k*wedge,z+k*Math.sin(a)*ripple];
      },count));
      const end=pos.length/3;
      for(let i=start;i<end;i++){
        const y=pos[i*3+1],along=y-len,j=i*4;
        const link=along<0?first:last;
        const yoke=cap&&y<.12,guide=yoke?cap:fold;
        const amount=yoke?1-smooth(-.029,.12,y):1-smooth(.002,leg?.116:.092,Math.abs(along));
        joints[j]=link.userData.index;joints[j+1]=guide.userData.index;
        weights[j]=1-amount;weights[j+1]=amount;
      }
      if(!leg&&!surf){
        // A colour break in the actual cloth follows the yoke with no
        // disconnected sleeve rings when the shoulder moves.
        const piece=pieces[pieces.length-1],stripe=start+count*rows.findIndex(row=>row[0]>=.123);
        const yoke=start+count*rows.findIndex(row=>row[0]>=.033);
        piece.end=yoke;piece.role='armBand';
        pieces.push({start:yoke,end:stripe,role:'sleeve',metal:false});
        pieces.push({start:stripe,end:stripe+count*2,role:'armBand',metal:false});
        pieces.push({start:stripe+count*2,end:end-2,role:'sleeve',metal:false});
        // Loft appends the two cap centres after the rings, shoulder first.
        pieces.push({start:end-2,end:end-1,role:'armBand',metal:false});
        pieces.push({start:end-1,end,role:'sleeve',metal:false});
      }
      if(leg&&!surf){
        // The lower trouser panel gets its own weave without splitting the seam.
        const piece=pieces[pieces.length-1],split=start+count*rows.findIndex(row=>row[0]>.44);
        piece.end=split;
        pieces.push({start:split,end,role:'knee',metal:false});
      }
    }
    const torso = bone('pelvis / jacket'), head = bone('helmet'), sides = [];
    const waist = bone('waist / support');
    const skin=0xc48d70,hair=0x2e2523,rubber=0x1a2323,steel=0xb9c2bc;
    // The head's rings specify jaw, chin, sockets, cheekbones, brow and forehead.
    // A continuous bridge rises out of this surface rather than a separate nose.
    const skull=[
      [-.135,.015,.024,-.070],[-.131,.033,.041,-.056],[-.124,.043,.060,-.040],
      [-.113,.051,.075,-.024],[-.103,.061,.080,-.016],[-.094,.068,.085,-.013],
      [-.088,.070,.089,-.012],[-.084,.071,.090,-.010],[-.081,.072,.091,-.011],
      [-.076,.074,.090,-.009],[-.070,.075,.091,-.006],[-.065,.076,.093,-.004],
      [-.062,.076,.093,-.003],
      [-.058,.077,.093,-.002],[-.053,.077,.094,-.002],[-.044,.079,.095,.000],
      [-.032,.080,.096,.001],[-.020,.078,.096,.003],[-.012,.078,.096,.003],
      [-.002,.079,.099,.001],[.007,.080,.100,.001],[.032,.081,.099,.003],
      [.059,.075,.090,.004],[.083,.065,.072,.008],[.098,.034,.035,.008]
    ];
    const bell=n=>Math.exp(-n*n);
    treatment('skin',()=>loft(head,skull,skin,[0,0,0],0,(x,y,z,a)=>{
      const u=Math.abs(x),front=smooth(.04,.75,-Math.sin(a));
      const bridge=.024*bell(x/.012)*(1-smooth(-.054,.010,y))*smooth(-.066,-.054,y);
      const ala=.0085*bell((u-.012)/.005)*bell((y+.057)/.006);
      const profile=.003*bell((u-.031)/.009)*bell((y+.075)/.020);
      const lips=.0022*bell(x/.015)*bell((y+.083)/.010);
      const socket=.005*bell((u-.034)/.017)*bell((y+.017)/.012);
      const cheek=.006*bell((u-.045)/.026)*bell((y+.042)/.023);
      const brow=.003*bell((u-.034)/.026)*bell((y-.001)/.009);
      return [x,y,z+front*(socket-bridge-ala-cheek-brow+profile-lips)];
    },96));
    if(!surf){
      for(const s of [-1,1]){
        detail(head,0xba7c5c,[s*.079,-.034,.002],[.011,.030,.018],[.06,.06,s*.1]);
        detail(head,0x935641,[s*.088,-.034,.002],[.003,.018,.010]);
      }
      // Taper individual locks into the nape. Use the same strand swatch on
      // the underlayer so a turning head never exposes a hard scalp edge.
      treatment('hair',()=>{
        loft(head,[[-.084,.066,.067,.021],[-.067,.078,.087,.011],[-.025,.084,.097,.005],
          [.014,.085,.101,.004],[.059,.080,.098,.007]],hair,[0,0,0],0,(x,y,z,a,i)=>{
          const line=smooth(-.15,.91,-Math.sin(a));
          return [x,y+line*[.126,.112,.078,.051,.016][i]+.005*Math.sin(a*11+i),z];
        },36);
        for(let i=0;i<34;i++){
          const a=(i/33)*4.04-.45,s=Math.sin(a),d=Math.cos(a);
          const reach=.087+.013*Math.sin(2.39*i)-.067*smooth(-.08,.45,-s);
          const side=.009*Math.cos(i*2.16),color=[0x392820,0x291f1b,0x48352c,0x32251e][i%4];
          loft(head,[[-reach,.0004,.001],[-reach*.78,.006,.007],[-reach*.43,.009,.009],[.013,.007,.008]],
            color,[d*.079,0,.009+s*.091],0,(x,y,z)=>{
              const t=Math.max(0,-y/reach);
              return [x+.012*d*(.55-t*t)+side*t,y,z+.009*s*(.54-t*t)+.007*t];
            },6);
        }
      });
    }
    // Eye whites are narrow curved slits, partially overlapped by lids. A blink
    // scales the eye rig about its own centre, independently of head movement.
    const eyes=bone('eyelids');
    for(const s of [-1,1]){
      const at=[0,-s*.34,0];
      detail(eyes,0xc6ad9d,[s*.033,0,-.0828],[.015,.0049,.0058],at);
      detail(eyes,0x44312a,[s*.032,.0006,-.0883],[.0058,.0047,.0017],at);
      detail(eyes,0x261f1c,[s*.032,0,-.0895],[.003,.0032,.0011],at);
      detail(eyes,0xf9e8cb,[s*.032+.001,.0017,-.0905],[.0011,.001,.0007]);
      seam(eyes,0x5e3933,[[s*.019,-.001,-.092],[s*.025,.0032,-.091],[s*.035,.0045,-.089],[s*.047,.001,-.080]],.0011);
      detail(head,0x482f26,[s*.028,-.002,-.097],[.016,.0034,.002],[0,-s*.24,s*.13]);
    }
    if(surf){
      // A cold-water hood closes under the chin. The recessed front edge
      // exposes the same face and blinking eyes used in the other sports.
      treatment('neoprene',()=>loft(head,[[-.159,.065,.072,-.021],[-.146,.073,.091,-.022],
        [-.129,.079,.093,-.022],[-.106,.083,.093,-.012],[-.075,.086,.096,.001],[-.021,.09,.107,.002],
        [.004,.09,.108,.003],[.024,.09,.108,.003],[.063,.084,.101,.005],[.092,.064,.079,.006],
        [.109,.041,.043,.007],[.115,.013,.017,.007]],0x1b252b,[0,0,0],0,(x,y,z,a,i)=>{
          const opening=[0,0,0,.024,.061,.074,.057,0,0,0,0,0][i];
          return [x,y,z+opening*smooth(.06,.84,-Math.sin(a))];
        },40));
      treatment('surfTrim',()=>{
        for(const d of [-1,1])seam(head,steel,[[d*.081,-.028,.044],[d*.059,-.042,.081],[0,-.061,.103]],.003);
        seam(head,steel,[[-.02,.031,.102],[0,.055,.108],[.021,.031,.102]],.003);
      });
    }else{
      const shellWarp=(x,y,z,a,i)=>[x,y+Math.max(0,1-i*.18)*(.046*smooth(-.14,.91,-Math.sin(a))-.014*Math.max(0,Math.sin(a))),z];
      // Flared brim, EPS liner, ventilation slots and a low-profile headlamp.
      treatment('helmVent',()=>loft(head,[[-.020,.096,.102,.004],[-.015,.105,.116,.001],[-.004,.107,.118,.001]],rubber,[0,0,0],0,shellWarp,32));
      loft(head,[[-.012,.106,.120,.001],[-.005,.109,.121,.001],[.021,.109,.122,.002],
        [.055,.106,.117,.004],[.083,.097,.108,.007],[.101,.078,.089,.008],
        [.114,.048,.060,.010],[.119,.025,.032,.009],[.120,.012,.016,.009]],
        palette.shell,[0,0,0],0,shellWarp,32);
      treatment('streetRib',()=>loft(head,[[.006,.095,.109,.001],[.009,.111,.124,.002],[.050,.112,.126,.002],[.058,.109,.124,.001]],palette.shell,[0,0,0],0,null,36));
      treatment('streetPatch',()=>{
        block(head,palette.trim,[.042,.031,-.114],[.036,.024,.006],[0,-.44,0]);
        seam(head,hair,[[.031,.026,-.123],[.039,.037,-.119],[.044,.031,-.117],[.049,.035,-.115],[.055,.026,-.112]],.0015);
      });
      for(const s of [-1,1]){
        treatment('helmVent',()=>{
          for(const [x,y,z,roll] of [[.034,.117,.007,.18],[.071,.104,.019,.49]]){
            detail(head,rubber,[s*x,y,z],[.007,.003,.035],[.015,0,-s*roll]);
            detail(head,rubber,[s*x*.88,y-.022,.075],[.006,.003,.022],[-.67,0,-s*roll]);
          }
          // V-shaped chin straps run behind the temple, then below the jaw.
          seam(head,rubber,[[s*.102,.009,-.032],[s*.084,-.050,-.021],[s*.062,-.095,-.023],[s*.033,-.123,-.035]],.0055);
          seam(head,rubber,[[s*.094,-.010,.049],[s*.084,-.061,.022],[s*.070,-.088,-.017]],.0048);
          detail(head,rubber,[s*.073,-.080,-.013],[.007,.015,.014]);
        });
        treatment('clubEar',()=>oval(head,palette.shell,[s*.097,-.032,.004],[.028,.054,.051],[.15,0,0]));
        treatment('clubPin',()=>detail(head,palette.trim,[s*.124,-.026,.005],[.006,.020,.019],null,1));
      }
    }
    // Soft fluted tube scarf. Its rolled edge tucks inside the sports lenses.
    // The rest-space weave runs continuously around the sides when looking back.
    const wrap=(x,y,z,a,i)=>{
      const front=smooth(.10,.94,-Math.sin(a)),fold=.0018*Math.sin(a*4.1+i*.50)+.0007*Math.cos(a*9.-i*.72);
      const top=smooth(-.105,-.055,y),nose=Math.exp(-x*x/.0008);
      const hem=front*(top*(.012+.011*nose)-.003);
      const drape=1.+.036*Math.cos(y*124.+x*28.+.9*Math.sin(a*5.))+.013*Math.sin(y*219.-x*53.);
      return [x*drape+fold*Math.cos(a),y+hem+.008*Math.sin(3*a+.64*i)*(1-top),z*drape+fold*Math.sin(a)-front*top*(.004+.009*nose)-front*nose*.009*Math.exp(-(((y+.073)/.018)**2))];
    };
    treatment('snood',()=>loft(head,[
      [-.192,.081,.083,.002],[-.169,.094,.094,.004],[-.158,.096,.097,.002],
      [-.150,.091,.092,-.001],[-.142,.096,.099,-.006],[-.137,.093,.098,-.007],
      [-.122,.073,.090,-.016],[-.106,.073,.094,-.014],[-.086,.079,.099,-.012],
      [-.066,.084,.104,-.009],[-.052,.084,.103,-.008],[-.050,.085,.104,-.008],
      [-.046,.085,.103,-.007],[-.045,.082,.101,-.006]
    ],0x44575b,[0,0,0],0,wrap,48));
    for(const side of [-1,1]){
      if(!surf){
        seam(head,0x293c3b,[[side*.062,-.055,-.081],[side*.042,-.086,-.105],[side*.037,-.119,-.098],[side*.052,-.144,-.093]],.0014);
      }
      const light=street?'sportOptic':'streetOptic';
      const frame=street?'sportFrame':'streetFrame';
      const arc=(w,h,d,role,paint)=>{
        const points=[],triangles=[],cols=21,rows=8;
        for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
          const u=2*i/(cols-1)-1,v=2*j/(rows-1)-1;
          const x=.044+w*u*(1-.133*u**4*v**4);
          const y=-.015+h*v*(1-.21*Math.abs(u)**3)+.005*u+.0025*u*u-.010*smooth(-.1,1,v);
          // Keep the lower rim outside the folded gaiter. Leave the arms at the ears.
          const clearance=.013*Math.max(0,1-(x/.081)**2)**2;
          points.push(side*x,y,-d+.068*(x/.093)**2+.003*v*v-clearance);
          if(i&&j){
            const a=j*cols+i;
            if(side>0)triangles.push(a-cols-1,a-1,a-cols,a-cols,a-1,a);
            else triangles.push(a-cols-1,a-cols,a-1,a-cols,a,a-1);
          }
        }
        const g=new T.BufferGeometry();
        g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setIndex(triangles);
        g.computeVertexNormals();treatment(role,()=>bake(head,g,paint,[0,0,0],[1,1,1]));g.dispose();
      };
      arc(.040,.031,.122,frame,rubber);arc(.037,.0275,.125,light,0x526666);
      treatment(frame,()=>{
        seam(head,rubber,[[side*.080,-.002,-.073],[side*.089,.001,-.044],[side*.090,-.005,.012],[side*.084,-.030,.032]],.005);
        detail(head,steel,[side*.088,.001,-.054],[.003,.002,.008]);
        if(side===1){
          block(head,rubber,[0,-.015,-.129],[.020,.032,.009]);
          block(head,rubber,[0,-.005,-.132],[.024,.006,.007]);
        }
      });
    }
    if(!street){
      treatment('winterStrap',()=>{
        loft(head,[[-.006,.109,.123,.003],[.001,.111,.124,.003],[.028,.111,.125,.003],[.032,.109,.124,.003]],palette.strap);
        for(const s of [-1,1])detail(head,rubber,[s*.097,-.034,.001],[.018,.045,.042]);
        block(head,rubber,[0,.013,.128],[.049,.045,.006]);
      });
      // Wraparound cylindrical visor. The lower edge clears the nose bridge.
      function visor(role,w,h,d,paint){
        const cols=47,rows=13,points=[],ix=[];
        for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
          const u=2*i/(cols-1)-1,v=2*j/(rows-1)-1,corner=u**6*v**6;
          const x=w*u*(1-.088*corner);
          const y=-.009+h*v*(1-.07*corner)+.012*u*u+.018*bell(u/.19)*(1-v)*.5;
          const z=-d+.083*(x/.105)**2+.006*v*v;
          points.push(x,y,z);
          if(i&&j){const a=j*cols+i;ix.push(a-cols-1,a-1,a-cols,a-cols,a-1,a)}
        }
        const lens=new T.BufferGeometry();lens.setAttribute('position',new T.Float32BufferAttribute(points,3));
        lens.setIndex(ix);lens.computeVertexNormals();
        treatment(role,()=>bake(head,lens,paint,[0,0,0],[1,1,1],null,1));lens.dispose();
      }
      visor('glasses',.108,.042,.135,rubber);
      visor('lens',.103,.036,.139,palette.lens);
      treatment('glasses',()=>{for(const s of [-1,1]){
        detail(head,rubber,[s*.099,-.001,-.053],[.014,.036,.032],[.02,-s*.32,.04]);
        block(head,palette.trim,[s*.111,.008,-.042],[.007,.022,.015],[0,-s*.24,0]);
      }});
      if(gear==='bike')treatment('helmetGuard',()=>{
        oval(head,palette.shoulder,[0,.047,-.106],[.119,.009,.080],[-.10,0,0]);
        for(const s of [-1,1])seam(head,palette.shoulder,[[s*.099,.002,-.046],[s*.092,-.074,-.063],[s*.067,-.113,-.128]],.015);
        oval(head,palette.shoulder,[0,-.106,-.127],[.083,.023,.024]);
      });
    }
    if(!street)treatment('lampPart',()=>{
      block(head,rubber,[0,.060,-.115],[.052,.022,.015],[-.35,0,0]);
      block(head,steel,[0,.061,-.123],[.032,.009,.002],[-.35,0,0],1);
      for(const s of [-1,1])detail(head,0x617a85,[s*.009,.061,-.124],[.004,.004,.002],[-.35,0,0],1);
    });

    if(surf){
      // Contoured neoprene panels replace the snow skirt, storm collar and
      // folded hood. Back zip and seal tape remain visible from the chase view.
      const shell=[[-.066,.115,.095,.017],[-.031,.155,.112,.015],[.028,.172,.121,.009],
        [.106,.147,.103,.007],[.164,.138,.098],[.248,.159,.108,-.002],[.315,.181,.121,-.008],
        [.379,.197,.115,-.009],[.413,.198,.106,-.008],[.439,.176,.099,-.004],[.461,.122,.084],
        [.48,.082,.078],[.525,.073,.073],[.588,.071,.068]];
      treatment('neoprene',()=>{
        loft(torso,shell,0x172331);
        seam(torso,0x0b1017,shell.slice(3,12).map(([y,,d,z=0])=>[0,y,z+d]),.008);
        block(torso,steel,[0,.411,.103],[.009,.026,.007],null,1);
      });
      treatment('surfTrim',()=>{
        for(const d of [-1,1]){
          seam(torso,steel,[[d*.159,.411,.058],[d*.121,.352,.081],[d*.043,.311,.112],[d*.017,.312,.113]],.004);
          seam(torso,steel,[[d*.157,.335,-.071],[d*.128,.292,-.088],[d*.069,.272,-.107]],.004);
          seam(torso,steel,[[d*.151,.237,.029],[d*.138,.16,.016],[d*.156,.086,.025]],.004);
        }
        seam(torso,steel,[[-.041,.35,-.129],[0,.386,-.121],[.018,.366,-.126],[.031,.375,-.122],[.054,.352,-.125]],.005);
        seam(torso,steel,[[-.036,.446,.097],[-.012,.425,.098],[.002,.414,.106],[.027,.376,.106]],.004);
      });
    }else{
      // A raglan shell with an elastic snow skirt and a folded hood. The coat
      // overlaps the upper thighs so the waistband stays closed during grabs.
      loft(torso,[[-.066,.128,.116,.020],[-.026,.169,.136,.012],[.048,.170,.134,.011],[.117,.146,.117,.009]],palette.trousers);
      const shell=[
        [-.003,.185,.152,.012,.004],[.006,.192,.161,.010,.005],[.012,.186,.155,.009,.007],
        [.028,.192,.161,.009,.011],[.057,.193,.154,.006,.014],[.079,.170,.134,.005,.010],
        [.102,.177,.143,.002,.013],[.132,.168,.132,.003,.011],[.185,.162,.130,-.001,.006],
        [.253,.174,.136,-.008,.007],[.318,.193,.145,-.011,.008],[.380,.207,.133,-.009,.004],
        [.417,.214,.121,-.008,.004],[.445,.195,.113,-.003,.003],[.477,.127,.094,.000,.001],
        [.489,.092,.082,.000,.001]];
      panel(torso,shell,palette.coat,.31);
      // Tall storm collar protects the jaw, with a lower neckline on streetwear.
      treatment('collar',()=>loft(torso,[[.443,.103,.100],[.475,.109,.096],[street?.491:.518,.102,.091],[street?.500:.527,.087,.078]],palette.shoulder));
      loft(torso,[[.474,.067,.075],[.570,.064,.069]],palette.cuff);
      treatment('hood',()=>panel(torso,[[.313,.047,.021,.137],[.339,.096,.038,.130,.004],[.370,.136,.049,.117,.007],
        [.398,.151,.044,.115,.005],[.414,.141,.036,.113,.004],[.435,.144,.045,.114,.003],
        [.463,.126,.052,.082,.003],[.490,.096,.042,.073]],palette.shoulder,.1));
      seam(torso,palette.cuff,[[-.114,.451,.112],[-.060,.424,.153],[0,.422,.156],[.060,.424,.153],[.114,.451,.112]],.004);
      treatment('zip',()=>{
        seam(torso,rubber,shell.slice(0,-1).map(([y,,d,z])=>[0,y,z-d-.004]),.005);
        seam(torso,rubber,[[0,.445,-.116],[0,.476,-.100],[0,street?.491:.515,-.094]],.005);
        block(torso,steel,[.003,.381,-.146],[.012,.013,.008],null,1);
        block(torso,rubber,[.009,.363,-.151],[.008,.030,.005],[.12,0,.17]);
        block(torso,0xd6b071,[.011,.350,-.155],[.009,.006,.007],null,1);
      });
      for(const side of [-1,1]){
        treatment('vestPocket',()=>block(torso,palette.coat,[side*.095,.185,-.123],[.116,.114,.026],[.08,side*-.41,0]));
        treatment('vestFlap',()=>block(torso,palette.coat,[side*.095,.235,-.134],[.119,.035,.013],[.08,side*-.41,0]));
        treatment('piping',()=>seam(torso,palette.trim,[[side*.136,.355,-.108],[side*.123,.303,-.123],[side*.098,.287,-.130]],.0025));
      }
    }
    for (const s of [-1, 1]) {
      const prefix = s < 0 ? 'left ' : 'right ';
      const board = bone(prefix+'ski and boot'), thigh = bone(prefix+'thigh'), shin = bone(prefix+'shin');
      const arm = bone(prefix+'upper arm'), forearm = bone(prefix+'forearm'), pole = bone(prefix+'pole');
      if(winter)ski(board);
      if(surf){
        sew(thigh,shin,s,true,[
          [-.057,.045,.061],[-.005,.084,.093],[.074,.088,.102],[.16,.083,.095],
          [.246,.076,.081],[.331,.066,.069],[.389,.061,.065],[.414,.059,.062],
          [.427,.059,.066],[.444,.060,.063],[.481,.055,.061],[.512,.054,.06],
          [.559,.062,.07],[.61,.058,.066],[.67,.050,.055],[.748,.041,.048],[.818,.036,.039],[.871,.038,.04]]);
        sew(arm,forearm,s,false,[
          [-.052,.025,.036],[-.035,.049,.056],[-.007,.065,.074],[.048,.066,.073],
          [.117,.054,.065],[.164,.053,.059],[.204,.046,.053],[.247,.042,.045],
          [.274,.041,.044],[.284,.042,.044],[.303,.043,.046],[.337,.049,.052],
          [.394,.042,.045],[.441,.035,.04],[.491,.034,.035],[.518,.032,.034]]);
        treatment('surfTrim',()=>{
          loft(arm,[[.091,.064,.072],[.101,.062,.071]],steel);
          loft(arm,[[.111,.059,.069],[.115,.059,.069]],steel);
          loft(forearm,[[.191,.037,.04],[.202,.037,.04]],steel);
          loft(shin,[[.114,.064,.071],[.12,.065,.072]],steel);
          seam(thigh,steel,[[s*.081,.086,.041],[s*.083,.162,.018],[s*.076,.247,-.005],[s*.066,.325,-.016]],.004);
        });
      }else{
        sew(thigh,shin,s,true,[
          [-.065,.041,.061],[-.035,.078,.085],[.016,.092,.098],[.076,.095,.105,0,.004],
          [.144,.09,.1,0,.007],[.201,.089,.099,0,.005],[.267,.086,.092,0,.009],
          [.315,.08,.085,0,.006],[.337,.077,.083,0,.012],[.359,.084,.085,0,.011],
          [.391,.077,.081,0,.006],[.415,.078,.085,0,.003],[.427,.08,.085,0,.003],
          [.445,.078,.082,0,.004],[.466,.074,.079,0,.008],[.485,.079,.082,0,.010],
          [.517,.071,.075,0,.012],[.544,.076,.079,0,.007],[.601,.073,.082,0,.004],
          [.647,.07,.076,0,.004],[.712,.063,.071,0,.005],[.741,.061,.068,0,.01],
          [.76,.07,.074,0,.011],[.784,.064,.069,0,.009],[.809,.074,.075,0,.007],[.854,.072,.072]]);
        treatment('cuff',()=>loft(shin,[[.409,.076,.075],[.427,.076,.075],[.432,.072,.072]],palette.cuff));
        // Reinforced outseam and angled zipper at the thigh.
        seam(thigh,palette.knee,[[s*.089,.106,.034],[s*.09,.146,.023],[s*.089,.218,.018],[s*.083,.277,.012]],.003);
        seam(thigh,rubber,[[s*.085,.106,.051],[s*.095,.12,.011],[s*.09,.144,-.019],[s*.077,.173,-.055]],.0035);
        block(thigh,steel,[s*.085,.117,.046],[.011,.021,.006],[.12,s*1.13,.18],1);
        sew(arm,forearm,s,false,[
          [-.058,.025,.039],[-.046,.048,.064],[-.028,.061,.077],[-.004,.071,.084],
          [.033,.075,.082,0,.003],[.071,.074,.080,0,.004],[.107,.069,.075,0,.005],
          [.123,.067,.074,0,.004],[.126,.067,.074,0,.004],[.13,.067,.073,0,.004],[.134,.066,.073,0,.004],[.168,.064,.068,0,.007],[.192,.057,.061,0,.01],
          [.214,.062,.068,0,.008],[.24,.058,.061,0,.006],[.261,.061,.064,0,.005],
          [.283,.060,.065,0,.003],[.299,.059,.063,0,.004],[.321,.062,.066,0,.005],
          [.346,.066,.067,0,.007],[.369,.059,.061,0,.009],[.398,.062,.065,0,.009],
          [.429,.054,.06,0,.006],[.457,.056,.059,0,.006],[.487,.049,.052,0,.003],[.501,.043,.047]]);
        loft(forearm,[[.192,.050,.054],[.202,.056,.057],[.217,.053,.054],[.225,.045,.046]],palette.cuff);
      }
      // Articulated finger fan. Its hinge sits at the knuckles. Contact
      // objects use the centre of the palm, never the moving fingertip.
      const glove=surf?0x1f2729:street?skin:palette.glove;
      const fingers=bone(prefix+'fingers');
      ik.fingers(forearm,fingers);
      loft(forearm,[[.215,.031,.032],[.238,.038,.032],[.257,.041,.031],[.274,.038,.026],[.281,.030,.022]],glove);
      for(let j=0;j<4;j++){
        const x=(j-1.5)*.018*s,len=[.051,.058,.053,.043][j];
        const flex=.87*len;
        seam(fingers,glove,[[x,-.01,0],[x,.005,-.002],[x*1.04,flex*.48,.001],
          [x*1.06,flex*.77,.011],[x*1.08,flex*.85,.027],[x*1.1,flex*.8,.038]],j===3?.008:.0093);
        detail(fingers,glove,[x*1.1,flex*.8,.038],[.008,.009,.009]);
        if(!street)detail(forearm,rubber,[x,.256,-.026],[.008,.014,.006],[-.15,0,.04*(j-1)]);
      }
      detail(forearm,glove,[-s*.034,.256,.017],[.014,.032,.016],[.61,0,-s*.30]);
      if(!street){
        loft(forearm,[[.223,.043,.044],[.238,.044,.045]],rubber);
        block(forearm,0x748483,[0,.23,-.043],[.02,.007,.004]);
      }
      if(winter){
        loft(pole,[[-.042,.012,.012],[-.035,.017,.017],[.052,.015,.015],[.075,.012,.012]],rubber);
        loft(pole,[[.072,.013,.013],[.088,.008,.008],[.124,.006,.006],[.990,.004,.004],
          [1.012,.020,.020],[1.020,.026,.026],[1.027,.004,.004],[1.077,.002,.002]],palette.pole);
        seam(pole,palette.cuff,[[-s*.011,-.031,0],[-s*.053,.006,-.014],[-s*.049,.028,.013],[-s*.012,.049,.003]],.0035);
      }
      sides.push({s, board, thigh, shin, arm, forearm, pole});
    }
    // Let the waist follow the stance while the ribcage twists toward a
    // grab. Keep closures, welt pockets and hem on the same skinning field.
    for(let i=0;i<pos.length/3;i++)if(joints[i*4]===torso.userData.index){
      const amount=1-smooth(.012,.25,pos[i*3+1]);
      joints[i*4+1]=waist.userData.index;
      weights[i*4]=1-amount;weights[i*4+1]=amount;
    }
    sphere.dispose();buttonShape.dispose();blockShape.dispose();
    const geom = new T.BufferGeometry();
    geom.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geom.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    geom.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
    geom.setAttribute('skinIndex', new T.Uint16BufferAttribute(joints, 4));
    geom.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4));
    geom.setIndex(indices[0].concat(indices[1]));
    const finish=finishLibrary.bind(T,geom,pieces,'Sueshin / outerwear and skis');
    const mesh = new T.SkinnedMesh(geom,finish.material);
    mesh.name = 'Skier / clothing and equipment';
    for (const b of bones) mesh.add(b);
    mesh.bind(new T.Skeleton(bones));
    // Limb meshes use a straight rest axis; props retain their own local pivots.
    for(const b of bones)if(b.userData.offset)
      mesh.skeleton.boneInverses[b.userData.index].makeTranslation(0,-b.userData.offset,0);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    root.add(mesh);
    const lampMount=new T.Object3D(),mouthAnchor=new T.Object3D();
    lampMount.position.set(0,.066,-.142);mouthAnchor.position.set(0,-.083,-.110);
    // A standing athlete shifts weight and scans the valley. Neither movement
    // changes the rider transform, poles, ground contact or camera target.
    let blinkClock=0;
    function breathe(s,dt){
      blinkClock+=dt;
      const standing=s.grounded&&!s.stumble&&!s.held&&!s.grinding&&gear!=='wingsuit';
      if(!standing)return;
      const idle=1-smooth(.1,1.9,s.speed||0);
      const pulse=Math.sin(1.85*blinkClock)+.22*Math.sin(3.7*blinkClock);
      torso.position.y+=.0045*pulse*idle;
      torso.rotation.x+=.011*pulse*idle;
      torso.rotation.z+=.012*Math.sin(.87*blinkClock)*idle;
    }
    function blinkEyes(s){
      const idle=s.grounded&&!s.stumble&&!s.held&&gear!=='wingsuit'?1-smooth(.1,1.9,s.speed||0):0;
      const phase=blinkClock%11.3;
      head.rotation.y+=idle*(.14*bell((phase-4.1)/.96)-.21*bell((phase-8.3)/1.25));
      head.rotation.x-=idle*.031*bell((phase-5.8)/.68);
      eyes.position.set(0,-.018,0).applyQuaternion(head.quaternion).add(head.position);
      eyes.quaternion.copy(head.quaternion);
      eyes.scale.y=1-.97*bell((blinkClock%4.21-3.47)/.051);
    }
    head.add(lampMount,mouthAnchor);

    const up = V(0,1,0), normal = V(), forward = V(), right = V(), back = V();
    const hip = V(), ankle = V(), knee = V(), shoulder = V(), hand = V(), elbow = V(), grip = V();
    const axis = V(), tmp = V(), hint = V(), poleAim=V();
    const tumble=fallPose(T),settle=landingPose(T);
    const contacts=[[torso,.13],[head,.13]];
    for(const leg of sides)contacts.push([leg.shin,.07],[leg.forearm,.061],[leg.pole,.045]);
    let lastX=NaN,lastZ=NaN,previousVy=0,wasGrounded=true,shock=0,shockRate=0;
    let poling=0,tuck=0,check=0,twist=0,cycle=0,clock=0;
    let lastEdge=0,armedEdge=0,plantSide=0,plantAge=1,lastHeading=0;
    function update(state, terrain, dt = 1/60) {
      const p = state.position, h = state.heading, grounded = state.grounded;
      const n = state.normal || terrain.getNormal(p.x,p.z,normal);
      normal.set(n.x,n.y,n.z).normalize();
      const reset = !Number.isFinite(lastX) || Math.hypot(p.x-lastX,p.z-lastZ)>8;
      // The legs absorb changes in vertical travel. This spring only moves the skeleton.
      const step=clamp(dt,0,1/24),vy=state.velocity.y;
      if(reset){
        shock=shockRate=poling=tuck=check=twist=cycle=clock=0;
        previousVy=vy;wasGrounded=grounded;tumble.reset();settle.reset();
        lastEdge=state.edge||0;armedEdge=0;plantSide=0;plantAge=1;lastHeading=h;
      }
      let target=0;
      if(grounded&&step>.0001){
        const verticalAcceleration=(vy-previousVy)/step;
        target=clamp(verticalAcceleration*.007,-.10,.22);
        if(!wasGrounded)shockRate+=Math.min(4.2,(state.lastNormalImpact||Math.abs(previousVy-vy))*.47);
      }
      const spring=grounded?16:11,decay=Math.exp(-spring*step),rel=shock-target;
      const impulse=shockRate+spring*rel;
      shock=target+(rel+impulse*step)*decay;shockRate=(shockRate-spring*impulse*step)*decay;
      previousVy=vy;wasGrounded=grounded;
      lastX=p.x; lastZ=p.z;
      root.position.set(p.x,p.y,p.z);
      forward.set(Math.sin(h),0,-Math.cos(h));
      if (grounded) {
        up.lerp(normal, reset ? 1 : 1-Math.exp(-Math.max(dt,0)*35)).normalize();
        forward.y = -(forward.x*up.x+forward.z*up.z)/Math.max(up.y,.13);
        forward.normalize();
        right.crossVectors(forward,up).normalize();
      } else {
        const pitch = clamp(state.pitch || 0,-1.1,1.1);
        right.set(Math.cos(h),0,Math.sin(h));
        forward.multiplyScalar(Math.cos(pitch)).y = Math.sin(pitch);
        up.crossVectors(right,forward).normalize();
      }
      back.copy(forward).negate();
      root.quaternion.setFromRotationMatrix(basis.makeBasis(right,up,back));
      if(state.airFlip)ValleyTricks.orient(root,state,axis);
      const down=tumble.apply(root,state,dt);
      const lean = clamp(state.lean || 0,-1.2,1.2), fore = clamp(state.fore || 0,-1,1);
      // A short tap still needs a distinct contact pose before the landing release.
      const grab = grounded || state.grinding ? 0 : smooth(0,.84,state.grab || 0);
      const style=state.trickId||1,nose=style===2,tail=style===3,mute=style===4,method=style===5;
      const grabLeg=tail||method?1:-1,grabArm=mute?-grabLeg:grabLeg;
      const reverseLook=grounded&&state.switchStance?1:0;
      const speed=state.speed??Math.hypot(state.velocity.x,state.velocity.y,state.velocity.z);
      const kmh=speed*3.6,edge=state.edge??lean;
      const push=state.pushHeld??(fore>.45);
      const braking=state.brakeHeld??((state.speedCheck||0)>.3);
      const active=grounded&&!braking&&push&&down<.02;
      poling=damp(poling,active&&kmh<28?1:0,9,dt);
      tuck=damp(tuck,active&&kmh>55?1:0,7,dt);
      check=damp(check,grounded&&braking?smooth(0,.83,state.speedCheck||0):0,13,dt);
      // Archived traces contain headings rather than angular velocity.
      const turn=state.spinRate??(Math.atan2(Math.sin(h-lastHeading),Math.cos(h-lastHeading))/Math.max(.001,dt));
      lastHeading=h;
      twist=damp(twist,grounded?0:.39*clamp(turn/3.1,-1,1),10,dt);
      cycle=(cycle+dt*(.93+.32*clamp(kmh/28,0,1))*poling)%1;
      clock=(clock+dt)%4096;
      const returning=cycle>=.57,stroke=returning?1-smooth(.57,1,cycle):smooth(0,.57,cycle);
      const swing=returning?Math.sin(Math.PI*(cycle-.57)/.43):0;
      const pushDown=poling*Math.sin(Math.PI*stroke)*(returning?.15:1);
      // Arm the old edge before looking for a fast zero crossing. A single turn
      // from neutral, or a slow traverse, should not produce a planting loop.
      if(grounded&&Math.abs(edge)>.19&&!armedEdge)armedEdge=Math.sign(edge);
      if(grounded&&armedEdge&&edge*armedEdge<=0&&lastEdge*armedEdge>0){
        if(Math.abs(edge-lastEdge)>dt*1.1&&speed>3&&!braking){
          plantSide=-armedEdge;plantAge=0;
        }
        armedEdge=0;
      }
      if(!grounded)armedEdge=0;
      lastEdge=edge;plantAge+=dt;
      const plant=smooth(0,.07,plantAge)*(1-smooth(.14,.34,plantAge))*(grounded?1:0);
      const chatter=grounded?smooth(50,96,kmh)*(1-down):0;
      const tremor=chatter*Math.sin(clock*61)*.006;
      const comp = Math.max(clamp((state.compression||0)+shock,0,1),.9*grab);
      const fall = Math.min(.26,state.stumble||0)*(1-down);
      const fallSide = Math.sign(lean || state.spinRate || 1), leanFrac = Math.sin(lean);
      const brakeSide=state.brakeSide||1;
      const downhillAcross=n.x*Math.cos(h)+n.z*Math.sin(h);
      const uphill=Math.abs(downhillAcross)>.03?-Math.sign(downhillAcross):brakeSide;
      const hipBank=grounded?lean*.24:lean*.11;
      const pelvisY = .911-.220*comp-.175*grab-.269*fall-.071*leanFrac*leanFrac
        -.226*tuck-.060*pushDown-.093*check-.18*down+tremor;
      torso.position.set(.25*leanFrac+fallSide*.245*fall-.052*grab+.14*uphill*check,
        pelvisY,.023+.090*comp-.085*fore+.095*grab+.085*fall+.17*tuck+.065*down);
      torso.rotation.set(-.18-.25*comp-.16*fore-.32*grab-.84*tuck-.25*pushDown-.26*down,
        .08*leanFrac-.58*twist+.46*brakeSide*check,-.39*lean-.70*fall*fallSide+.25*grab-.32*uphill*check,'YXZ');
      torso.rotateY(.29*reverseLook+(mute?.54:method?-.43:tail?-.34:.11)*grab);
      torso.rotateX((nose?-.25:tail?.49:method?.37:0)*grab);
      // Pose both skis before solving either sleeve. Mute reaches across to the
      // opposite ski, so the target must include the current spin and edge angles.
      for (const {s,board} of sides) {
        const grabbedSki = !grounded && s===grabLeg;
        board.position.set(s*(.139+.024*comp+.051*fall+.07*check),.007+.057*Math.abs(Math.sin(.84*lean))+(grabbedSki ? .18*grab : 0),
          s*.046*leanFrac+.025*fall*s+.052*s*check);
        board.rotation.set(grabbedSki ? -.13*grab : 0,.42*twist-.16*brakeSide*check+s*(.014+.21*fall+.11*down),
          -.84*lean-.37*uphill*check,'YXZ');
        if(grab>0&&!grounded){
          if(grabbedSki){
            board.rotation.x+=(nose?.73:tail?-.62:method?-1.04:0)*grab;
            board.position.z+=(nose?-.102:tail?.15:method?.36:.025)*grab;
            board.rotation.y+=(mute?-.32:method?.35:nose?.16:tail?-.13:.21)*grab;
            board.rotation.z+=(method?.84:mute?.42:-.19)*grab;
            board.position.y+=(nose?.045:method?.12:0)*grab;
            if(tail||method)board.position.x+=.115*grab;
            if(mute)board.position.x+=.105*grab;
            // Grip the actual edge clear of the boot and the toe binding.
            grip.set(mute?.046:s*.052,.029,nose?-.61:tail?.57:method?.235:-.218)
              .applyQuaternion(board.quaternion).add(board.position);
          }else if(method){board.rotation.x-=.61*grab;board.position.y+=.18*grab}
          else if(style===1){board.rotation.x-=.28*grab;board.position.z+=.17*grab}
        }
      }

      settle.apply(torso,state,dt);breathe(state,step);
      // A full grab closes three contact chains. Correct the hip position
      // before calculating the endpoints, preserving stance and ski rotation.
      for(let pass=0;pass<6;pass++){
        let correction=0;
        for(const {s,board} of sides){
          ankle.set(0,.185,.028).applyQuaternion(board.quaternion).add(board.position);
          hip.set(s*.093*Math.cos(hipBank),-s*(.021*leanFrac+.093*Math.sin(hipBank)),-s*.093*Math.sin(.42*twist)).add(torso.position);
          tmp.subVectors(hip,ankle);
          const d=tmp.length();
          if(d<.259||d>.86){
            const delta=clamp(d,.259,.86)-d;
            if(delta>0)torso.position.y+=Math.sqrt(tmp.y*tmp.y+.259**2-d*d)-tmp.y;
            else torso.position.addScaledVector(tmp,delta/Math.max(.001,d));
            correction+=Math.abs(delta);
          }
        }
        if(grab&&pass===0)ik.reach(torso,shoulder.set(grabArm*.184,.401,-.011),grip,grab);
        if(pass>0&&correction<.0001)break;
      }
      settle.capture(torso);
      waist.position.copy(torso.position);
      waist.rotation.set(-.045-.10*comp,.42*twist,-hipBank,'YXZ');
      head.position.set(0,.623,-.010).applyQuaternion(torso.quaternion).add(torso.position);
      head.quaternion.copy(torso.quaternion).multiply(rotation.setFromAxisAngle(X,.12+.13*comp+.07*fore+.14*grab+.75*tuck+.12*pushDown));
      head.rotateY(-.08*twist+.71*reverseLook-.22*grabArm*grab);
      blinkEyes(state);
      for (const {s,board,thigh,shin,arm,forearm,pole} of sides) {
        const outer = -s*leanFrac;
        ankle.set(0,.185,.028).applyQuaternion(board.quaternion).add(board.position);
        hip.copy(torso.position);hip.x+=s*.093*Math.cos(hipBank);hip.y+=.021*outer-s*.093*Math.sin(hipBank);
        hip.z-=s*.093*Math.sin(.42*twist);
        hint.set(s*.12+.13*leanFrac+s*.034*chatter*Math.sin(clock*77+s),0,-1);
        if(grab)hint.lerp(tmp.set(s*(s===grabLeg&&!tail&&!method?1.13:.29),.57,-1).applyQuaternion(board.quaternion),grab);
        ik.solve(thigh,shin,hip,ankle,hint,knee,torso,true);
        shoulder.set(s*.184,.401,-.011).applyQuaternion(torso.quaternion).add(torso.position);
        hand.set(s*(.338+.070*Math.abs(leanFrac)+.108*fall+.17*check)+leanFrac*.16,torso.position.y+.013+.052*outer-.050*comp+.13*check,
          -.259-.11*comp-.053*fore+.08*outer);
        const poleZ=-.24+.98*stroke+.16*swing;
        const poleY=-Math.sqrt(Math.max(0,1-.09*.09-poleZ*poleZ));
        hand.lerp(tmp.set(s*.29,-poleY*1.077+.014+.18*swing,-.395+.58*stroke),poling);
        hand.lerp(tmp.set(s*.171,pelvisY+.083,-.467),tuck);
        const tap=plantSide===s?plant:0;
        hand.lerp(tmp.set(s*.32,1.004,-.439),tap);
        hand.y+=tremor+chatter*.004*Math.sin(clock*83+s);
        if(grab){
          if(s===grabArm)hand.lerp(grip,grab);
          else hand.lerp(tmp.set(s*.64,shoulder.y+(method?.25:.13),tail||method?-.47:.16),grab);
        }
        hand.lerp(tmp.set(s*.24,pelvisY+.16,-.22),down*.68);
        hint.set(s*(.72-.53*tuck),-.25-.72*tuck,.78-.39*tuck);
        ik.solve(arm,forearm,shoulder,hand,hint,elbow,torso,false);
        pole.position.copy(hand);
        axis.set(s*(.14+.16*fall),-.80+.18*comp+.38*grab,.32+.30*Math.min(1,speed/20)+.22*grab).normalize();
        axis.lerp(poleAim.set(s*.09,poleY,poleZ),poling);
        axis.lerp(poleAim.set(s*.232,-.045,1).normalize(),tuck);
        axis.lerp(poleAim.set(s*.08,-.93,-.36).normalize(),tap);
        axis.lerp(poleAim.set(s*.48,s===grabArm?.23:-.07,.85).normalize(),grab);
        axis.lerp(poleAim.set(s*.15,-.23,.96).normalize(),down*.8).normalize();
        // Let the tip trail along the snow as the inside hand drops into a turn.
        const lowest = clamp((.012-hand.y)/1.077,-1,0);
        if (grounded && axis.y < lowest) {
          const length = Math.sqrt((1-lowest*lowest)/Math.max(.001,axis.x*axis.x+axis.z*axis.z));
          axis.set(axis.x*length,lowest,axis.z*length);
        }
        pole.quaternion.setFromUnitVectors(Y,axis);
      }
      if(down>0)tumble.ground(root,state,normal,contacts);
    }
    return {root,update,ik,waist,headAnchor:head,lampMount,mouthAnchor,breathe,blinkEyes,reset(){lastX=NaN;blinkClock=0},
      applyAppearance:finish.apply,setAtmosphere:finish.setAtmosphere,setFittingLighting:finish.setFittingLighting,
      setGhost(opacity,atmosphere){mesh.castShadow=mesh.receiveShadow=false;finish.setGhost(opacity,atmosphere)},
      focusAnchor(category,target){
        target.set(0,category==='ski'?.12:.91,category==='ski'?-.18:0);
        return root.localToWorld(target);
      }};
  }
  scope.ValleySkier = {create,fallPose,landingPose};
})(globalThis);
