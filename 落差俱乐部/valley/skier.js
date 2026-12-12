/* Articulated alpine ski rig. Local Y is up; the ski tips point down local -Z. */
(function (scope) {
  'use strict';

  const finishLibrary=scope.ValleyWardrobeMaterials||(typeof require==='function'&&(require('./wardrobe-materials.js'),scope.ValleyWardrobeMaterials));
  const smooth=(lo,hi,x)=>{
    const t=Math.max(0,Math.min(1,(x-lo)/(hi-lo)));
    return t*t*(3-2*t);
  };
  const damp=(from,to,rate,dt)=>from+(to-from)*(1-Math.exp(-rate*dt));

  // Keep the last airborne pose briefly while contact settles. Bindings and
  // wheels follow the ground immediately; the hips follow a few frames later.
  function landingPose(T) {
    const pelvis=new T.Vector3(),turn=new T.Quaternion();
    let airborne=false,elapsed=1;
    return {
      reset(){airborne=false;elapsed=1},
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
    const winter=gear==='ski',street=gear==='skate';
    const slots=new Map(Object.entries(palette).map(([role,hex])=>[hex,role]));
    const pieces=[];
    let tag='';
    function treatment(role,build){tag=role;build();tag=''}

    // Rigid regions share one skinned geometry. Each vertex belongs to exactly one bone.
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
        pos.push(local.x, local.y, local.z);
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
    function loft(b, rows, color, at = [0, 0, 0], mat = 0) {
      const p = [], ix = [], count = 18;
      for (const [y, w, d, z = 0] of rows) {
        for (let j = 0; j < count; j++) {
          const a = j * Math.PI * 2 / count;
          p.push(w * Math.cos(a), y, z + d * Math.sin(a));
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
      loft(b, [[.175,.057,.077,.019],[.186,.059,.078,.019]],palette.edge);
    }

    const torso = bone('pelvis / jacket'), head = bone('helmet'), sides = [];
    loft(torso, [[-.047,.126,.111,.025],[.035,.165,.132,.015],[.095,.161,.116,.013]], palette.trousers);
    loft(torso, [[.038,.166,.135,.014],[.068,.175,.136,.009],[.19,.162,.124,-.005],
      [.31,.185,.135,-.010],[.409,.203,.127,-.006],[.46,.184,.108],[.488,.102,.091]],palette.coat);
    loft(torso, [[.36,.197,.133,-.006],[.416,.207,.128,-.005],[.466,.165,.107],[.484,.105,.094]],palette.shoulder);
    if(street){
      loft(torso, [[.019,.168,.133,.017],[.047,.170,.136,.014]],palette.cuff);
      loft(torso, [[.47,.093,.088],[.492,.086,.083]],palette.cuff);
      loft(torso, [[.481,.073,.075],[.549,.067,.066]],palette.glove);
    }else{
      loft(torso, [[.469,.089,.086],[.519,.088,.084],[.549,.070,.067]],palette.cuff);
      oval(torso,palette.coat,[0,.404,.085],[.147,.120,.069],[-.12,0,0]);
    }
    // Sewn relief and optional trim share the body batch and its bone transforms.
    for(const side of [-1,1]){
      treatment('vestPocket',()=>oval(torso,palette.coat,[side*.108,.203,-.116],[.062,.064,.020],[.04,side*.35,side*.04]));
      treatment('vestFlap',()=>oval(torso,palette.coat,[side*.108,.247,-.124],[.065,.016,.020],[.04,side*.36,side*.04]));
      treatment('piping',()=>oval(torso,palette.trim,[side*.148,.325,-.094],[.003,.059,.005],[.03,0,side*.49]));
    }
    if(winter){
      treatment('face',()=>{
        oval(head,palette.glove,[0,-.031,-.001],[.100,.115,.098]);
        oval(head,palette.glove,[0,-.049,-.099],[.023,.029,.025]);
      });
      treatment('eye',()=>{for(const side of [-1,1])oval(head,palette.cuff,[side*.041,-.007,-.091],[.015,.006,.009])});
      loft(head, [[-.018,.112,.108],[.016,.119,.120],[.077,.121,.131,.005],
        [.124,.106,.115,.011],[.154,.073,.080,.013],[.164,.036,.042,.012]],palette.shell);
      treatment('streetRib',()=>loft(head,[[-.015,.112,.116,.002],[.00,.119,.123,.004],[.043,.120,.124,.003],[.05,.117,.121,.004]],palette.shell));
      treatment('winterStrap',()=>loft(head, [[.019,.119,.123,.005],[.046,.121,.125,.005]],palette.strap));
      treatment('glasses',()=>oval(head,palette.cuff,[0,.032,-.096],[.109,.056,.045]));
      oval(head,palette.lens,[0,.031,-.110],[.103,.047,.037],null,1);
      for(const side of [-1,1]){
        treatment('helmVent',()=>{
          oval(head,palette.strap,[side*.070,.139,.015],[.010,.008,.046],[.16,0,-side*.60]);
          oval(head,palette.strap,[side*.068,.110,.087],[.009,.009,.027],[-.60,0,-side*.53]);
        });
        treatment('clubEar',()=>oval(head,palette.shell,[side*.101,-.029,.008],[.037,.064,.054],[.15,0,0]));
        treatment('clubPin',()=>oval(head,palette.trim,[side*.135,-.026,.005],[.008,.021,.022],null,1));
      }
      treatment('lampPart',()=>{
        oval(head,palette.cuff,[0,.098,-.119],[.044,.027,.025]);
        oval(head,0xd6e4df,[0,.099,-.141],[.028,.018,.006],null,1);
      });
      treatment('streetPatch',()=>oval(head,palette.trim,[.047,.018,-.111],[.020,.012,.006],[0,-.32,0]));
    }

    for (const s of [-1, 1]) {
      const prefix = s < 0 ? 'left ' : 'right ';
      const board = bone(prefix+'ski and boot'), thigh = bone(prefix+'thigh'), shin = bone(prefix+'shin');
      const arm = bone(prefix+'upper arm'), forearm = bone(prefix+'forearm'), pole = bone(prefix+'pole');
      if(winter)ski(board);
      loft(thigh, [[-.026,.080,.080],[.044,.098,.100],[.130,.094,.096],
        [.275,.076,.082],[.392,.074,.078],[.439,.064,.065]],palette.trousers);
      loft(shin, [[-.020,.065,.072],[.044,.076,.082],[.161,.072,.075],[.300,.058,.063],
        [.404,.063,.066],[.438,.060,.059]],palette.knee);
      loft(arm, [[-.024,.068,.070],[.012,.080,.077],[.088,.078,.075],[.208,.060,.058],[.289,.054,.055]],palette.coat);
      loft(forearm, [[-.014,.054,.056],[.054,.060,.061],[.190,.047,.051],[.248,.042,.044]],palette.coat);
      if(street)loft(arm,[[.202,.067,.066],[.232,.067,.066],[.247,.064,.062]],palette.shoulder);
      if(!street){
        loft(forearm,[[.202,.047,.051],[.217,.048,.052],[.238,.046,.048]],palette.cuff);
        oval(forearm,palette.glove,[-s*.036,.257,-.021],[.021,.04,.026],[.19,0,s*.44]);
      }
      oval(forearm,palette.glove,[0,.262,0],[.048,.067,.048]);
      if(winter)loft(pole, [[0,.014,.014],[.100,.013,.013],[.125,.005,.005],[.990,.004,.004],
        [1.012,.020,.020],[1.020,.026,.026],[1.027,.004,.004],[1.077,.002,.002]],palette.pole);
      sides.push({s, board, thigh, shin, arm, forearm, pole});
    }
    sphere.dispose();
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
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    root.add(mesh);
    const lampMount=new T.Object3D(),mouthAnchor=new T.Object3D();
    lampMount.position.set(0,.100,-.154);mouthAnchor.position.set(0,-.072,-.110);
    head.add(lampMount,mouthAnchor);

    const up = V(0,1,0), normal = V(), forward = V(), right = V(), back = V();
    const hip = V(), ankle = V(), knee = V(), shoulder = V(), hand = V(), elbow = V(), grip = V();
    const chord = V(), bend = V(), axis = V(), tmp = V(), hint = V(), poleAim=V();
    const tumble=fallPose(T),settle=landingPose(T);
    const contacts=[[torso,.13],[head,.13]];
    for(const leg of sides)contacts.push([leg.shin,.07],[leg.forearm,.061],[leg.pole,.045]);
    let lastX=NaN,lastZ=NaN,previousVy=0,wasGrounded=true,shock=0,shockRate=0;
    let poling=0,tuck=0,check=0,twist=0,cycle=0,clock=0;
    let lastEdge=0,armedEdge=0,plantSide=0,plantAge=1,lastHeading=0;
    function aim(b, from, to, length) {
      axis.subVectors(to,from);
      const distance = axis.length();
      b.position.copy(from);
      b.quaternion.setFromUnitVectors(Y,axis.multiplyScalar(1 / Math.max(distance,.001)));
      b.scale.y = distance / length;
    }
    function joint(from, to, hint, l1, l2, mid) {
      chord.subVectors(to,from);
      const raw = chord.length();
      chord.multiplyScalar(1 / Math.max(raw,.001));
      const d = clamp(raw,Math.abs(l1-l2)+.001,l1+l2-.001);
      to.copy(from).addScaledVector(chord,d);
      const run = (l1*l1-l2*l2+d*d)/(2*d);
      bend.copy(hint).addScaledVector(chord,-hint.dot(chord)).normalize();
      mid.copy(from).addScaledVector(chord,run).addScaledVector(bend,Math.sqrt(Math.max(0,l1*l1-run*run)));
    }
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
      if(grab){
        shoulder.set(grabArm*.184,.401,-.011).applyQuaternion(torso.quaternion).add(torso.position);
        const reach=tmp.subVectors(grip,shoulder).length();
        if(reach>.526)torso.position.addScaledVector(tmp,(reach-.526)/reach*grab);
      }
      settle.apply(torso,state,dt);
      head.position.set(0,.623,-.010).applyQuaternion(torso.quaternion).add(torso.position);
      head.quaternion.copy(torso.quaternion).multiply(rotation.setFromAxisAngle(X,.12+.13*comp+.07*fore+.14*grab+.75*tuck+.12*pushDown));
      head.rotateY(-.08*twist+.71*reverseLook-.22*grabArm*grab);
      for (const {s,board,thigh,shin,arm,forearm,pole} of sides) {
        const outer = -s*leanFrac;
        ankle.set(0,.185,.028).applyQuaternion(board.quaternion).add(board.position);
        hip.copy(torso.position);hip.x+=s*.093*Math.cos(hipBank);hip.y+=.021*outer-s*.093*Math.sin(hipBank);
        hip.z-=s*.093*Math.sin(.42*twist);
        hint.set(s*.12+.13*leanFrac+s*.034*chatter*Math.sin(clock*77+s),0,-1);
        if(grab)hint.lerp(tmp.set(s*.25,.80,-1).applyQuaternion(board.quaternion),grab);
        joint(hip,ankle,hint,.427,.436,knee);
        aim(thigh,hip,knee,.427); aim(shin,knee,ankle,.436);
        shoulder.set(s*.184,.401,-.011).applyQuaternion(torso.quaternion).add(torso.position);
        hand.set(s*(.338+.070*Math.abs(leanFrac)+.108*fall+.17*check)+leanFrac*.16,torso.position.y+.013+.052*outer-.050*comp+.13*check,
          -.259-.11*comp-.053*fore+.08*outer);
        const poleZ=-.24+.98*stroke+.16*swing;
        const poleY=-Math.sqrt(Math.max(0,1-.09*.09-poleZ*poleZ));
        hand.lerp(tmp.set(s*.29,-poleY*1.077+.014+.18*swing,-.395+.58*stroke),poling);
        hand.lerp(tmp.set(s*.135,pelvisY+.083,-.467),tuck);
        const tap=plantSide===s?plant:0;
        hand.lerp(tmp.set(s*.32,1.004,-.439),tap);
        hand.y+=tremor+chatter*.004*Math.sin(clock*83+s);
        if(grab){
          if(s===grabArm)hand.lerp(grip,grab);
          else hand.lerp(tmp.set(s*.64,shoulder.y+(method?.25:.13),tail||method?-.47:.16),grab);
        }
        hand.lerp(tmp.set(s*.24,pelvisY+.16,-.22),down*.68);
        hint.set(s*(.72-.53*tuck),-.25-.72*tuck,.78-.39*tuck);
        joint(shoulder,hand,hint,.284,.264,elbow);
        aim(arm,shoulder,elbow,.284); aim(forearm,elbow,hand,.264);
        pole.position.copy(hand);
        axis.set(s*(.14+.16*fall),-.80+.18*comp+.38*grab,.32+.30*Math.min(1,speed/20)+.22*grab).normalize();
        axis.lerp(poleAim.set(s*.09,poleY,poleZ),poling);
        axis.lerp(poleAim.set(s*.038,-.045,1).normalize(),tuck);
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
    return {root,update,headAnchor:head,lampMount,mouthAnchor,reset(){lastX=NaN;},
      applyAppearance:finish.apply,setAtmosphere:finish.setAtmosphere,setFittingLighting:finish.setFittingLighting,
      setGhost(opacity,atmosphere){mesh.castShadow=mesh.receiveShadow=false;finish.setGhost(opacity,atmosphere)},
      focusAnchor(category,target){
        target.set(0,category==='ski'?.12:.91,category==='ski'?-.18:0);
        return root.localToWorld(target);
      }};
  }
  scope.ValleySkier = {create,fallPose,landingPose};
})(globalThis);
